import bcrypt from 'bcryptjs';
import {
  connectToDatabase,
  localUserStore,
  localAiUsageStore,
} from '@/lib/db/connect';
import { User } from '@/lib/db/models/User';
import { AiUsageLog } from '@/lib/db/models/AiUsageLog';
import {
  evaluateQuota,
  getNextMonthResetDate,
  type UserPlan,
  type QuotaCheckResult,
} from '@/lib/security/quotas';

export interface SafeUserProfile {
  id: string;
  email: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: string;
  quota: QuotaCheckResult;
}

interface InternalUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: Date | string;
}

function toSafeUserProfile(user: InternalUserRecord): SafeUserProfile {
  const quota = evaluateQuota({
    plan: user.plan,
    monthlyGenerationsUsed: user.monthlyGenerationsUsed,
    quotaResetAt: user.quotaResetAt,
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    monthlyGenerationsUsed: quota.effectiveUsed,
    quotaResetAt: quota.nextResetAt.toISOString(),
    quota,
  };
}

export class DatabaseConnectionError extends Error {
  code = 'DB_CONNECTION_ERROR';
  constructor(message = 'Database connection failed.') {
    super(message);
    this.name = 'DatabaseConnectionError';
  }
}

export async function findUserByEmail(email: string): Promise<InternalUserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const dbStatus = await connectToDatabase();

  if (dbStatus.configured && !dbStatus.isConnected) {
    throw new DatabaseConnectionError(
      `Database connection failed (${dbStatus.errorCode || 'unreachable'}).`
    );
  }

  if (dbStatus.isConnected) {
    const doc = await User.findOne({ email: normalized }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      email: doc.email,
      passwordHash: doc.passwordHash,
      name: doc.name,
      plan: doc.plan || 'free',
      monthlyGenerationsUsed: doc.monthlyGenerationsUsed || 0,
      quotaResetAt: doc.quotaResetAt || new Date(),
    };
  }

  const local = localUserStore.findByEmail(normalized);
  if (!local) return null;
  return {
    id: local._id,
    email: local.email,
    passwordHash: local.passwordHash,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  };
}

export async function findUserById(userId: string): Promise<InternalUserRecord | null> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const doc = await User.findById(userId).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      email: doc.email,
      passwordHash: doc.passwordHash,
      name: doc.name,
      plan: doc.plan || 'free',
      monthlyGenerationsUsed: doc.monthlyGenerationsUsed || 0,
      quotaResetAt: doc.quotaResetAt || new Date(),
    };
  }

  const local = localUserStore.findById(userId);
  if (!local) return null;
  return {
    id: local._id,
    email: local.email,
    passwordHash: local.passwordHash,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  };
}

export async function createUserAccount(input: {
  email: string;
  password: string;
  name: string;
}): Promise<SafeUserProfile> {
  const passwordHash = await bcrypt.hash(input.password, 10);
  const nextReset = getNextMonthResetDate();
  const dbStatus = await connectToDatabase();

  if (dbStatus.configured && !dbStatus.isConnected) {
    throw new DatabaseConnectionError(
      `Database connection failed (${dbStatus.errorCode || 'unreachable'}).`
    );
  }

  if (dbStatus.isConnected) {
    const created = await User.create({
      email: input.email.trim().toLowerCase(),
      passwordHash,
      name: input.name.trim(),
      plan: 'free',
      monthlyGenerationsUsed: 0,
      quotaResetAt: nextReset,
    });
    return toSafeUserProfile({
      id: String(created._id),
      email: created.email,
      passwordHash: created.passwordHash,
      name: created.name,
      plan: created.plan,
      monthlyGenerationsUsed: created.monthlyGenerationsUsed,
      quotaResetAt: created.quotaResetAt,
    });
  }

  const local = localUserStore.create({
    email: input.email,
    passwordHash,
    name: input.name,
    plan: 'free',
    quotaResetAt: nextReset.toISOString(),
  });

  return toSafeUserProfile({
    id: local._id,
    email: local.email,
    passwordHash: local.passwordHash,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  });
}

export async function verifyUserPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function updateUserPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  const passwordHash = await bcrypt.hash(newPassword, 10);
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    await User.findByIdAndUpdate(userId, { passwordHash });
    return;
  }

  localUserStore.updateById(userId, { passwordHash });
}

export async function getSafeUserProfileById(
  userId: string
): Promise<SafeUserProfile | null> {
  const user = await findUserById(userId);
  if (!user) return null;
  return toSafeUserProfile(user);
}

export async function incrementUserGenerationUsage(
  userId: string,
  quota: QuotaCheckResult
): Promise<void> {
  const nextUsed = quota.effectiveUsed + 1;
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    await User.findByIdAndUpdate(userId, {
      monthlyGenerationsUsed: nextUsed,
      quotaResetAt: quota.nextResetAt,
    });
    return;
  }

  localUserStore.updateById(userId, {
    monthlyGenerationsUsed: nextUsed,
    quotaResetAt: quota.nextResetAt.toISOString(),
  });
}

export async function recordAiUsageLog(entry: {
  userId: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  estimatedUsd: number;
  latencyMs: number;
  source: 'openai' | 'fallback';
}): Promise<void> {
  const dbStatus = await connectToDatabase();
  if (dbStatus.isConnected) {
    await AiUsageLog.create(entry);
    return;
  }

  localAiUsageStore.create(entry);
}
