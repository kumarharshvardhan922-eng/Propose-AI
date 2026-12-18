import {
  connectToDatabase,
  localAgencyProfileStore,
  localAiUsageStore,
  localServiceBlockStore,
  localStore,
  localUserStore,
} from '@/lib/db/connect';
import { AgencyProfile } from '@/lib/db/models/AgencyProfile';
import { AiUsageLog } from '@/lib/db/models/AiUsageLog';
import { Proposal } from '@/lib/db/models/Proposal';
import { ServiceBlock } from '@/lib/db/models/ServiceBlock';
import { User } from '@/lib/db/models/User';
import {
  evaluateQuota,
  getNextMonthResetDate,
  type QuotaCheckResult,
  type UserPlan,
} from '@/lib/security/quotas';

export interface SafeUserProfile {
  id: string;
  userId: string;
  email: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: string;
  quota: QuotaCheckResult;
}

interface InternalUserRecord {
  id: string;
  userId: string;
  email: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: Date | string;
}

export class DatabaseConnectionError extends Error {
  code = 'DB_CONNECTION_ERROR';
  constructor(message = 'Database connection failed.') {
    super(message);
    this.name = 'DatabaseConnectionError';
  }
}

function toSafeUserProfile(user: InternalUserRecord): SafeUserProfile {
  const quota = evaluateQuota({
    plan: user.plan,
    monthlyGenerationsUsed: user.monthlyGenerationsUsed,
    quotaResetAt: user.quotaResetAt,
  });

  return {
    id: user.userId,
    userId: user.userId,
    email: user.email,
    name: user.name,
    plan: user.plan,
    monthlyGenerationsUsed: quota.effectiveUsed,
    quotaResetAt: quota.nextResetAt.toISOString(),
    quota,
  };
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
    const uid = doc.userId || String(doc._id);
    return {
      id: uid,
      userId: uid,
      email: doc.email,
      name: doc.name,
      plan: doc.plan || 'free',
      monthlyGenerationsUsed: doc.monthlyGenerationsUsed || 0,
      quotaResetAt: doc.quotaResetAt || new Date(),
    };
  }

  const local = localUserStore.findByEmail(normalized);
  if (!local) return null;
  return {
    id: local.userId,
    userId: local.userId,
    email: local.email,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  };
}

export async function findUserById(userId: string): Promise<InternalUserRecord | null> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const doc = await User.findOne({
      $or: [{ userId }, { clerkId: userId }],
    }).lean();
    if (!doc) return null;
    const uid = doc.userId || String(doc._id);
    return {
      id: uid,
      userId: uid,
      email: doc.email,
      name: doc.name,
      plan: doc.plan || 'free',
      monthlyGenerationsUsed: doc.monthlyGenerationsUsed || 0,
      quotaResetAt: doc.quotaResetAt || new Date(),
    };
  }

  const local = localUserStore.findById(userId);
  if (!local) return null;
  return {
    id: local.userId,
    userId: local.userId,
    email: local.email,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  };
}

export async function getOrCreateBillingUser(
  clerkUserId: string,
  email: string,
  name: string
): Promise<SafeUserProfile> {
  const nextReset = getNextMonthResetDate();
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const existing = await User.findOne({
      $or: [{ userId: clerkUserId }, { clerkId: clerkUserId }],
    }).lean();

    if (existing) {
      if ((email && existing.email !== email.toLowerCase()) || (name && existing.name !== name)) {
        await User.updateOne(
          { _id: existing._id },
          {
            ...(email ? { email: email.toLowerCase() } : {}),
            ...(name ? { name } : {}),
          }
        );
      }
      return toSafeUserProfile({
        id: clerkUserId,
        userId: clerkUserId,
        email: email || existing.email,
        name: name || existing.name,
        plan: existing.plan || 'free',
        monthlyGenerationsUsed: existing.monthlyGenerationsUsed || 0,
        quotaResetAt: existing.quotaResetAt || nextReset,
      });
    }

    const created = await User.findOneAndUpdate(
      { userId: clerkUserId },
      {
        $setOnInsert: {
          userId: clerkUserId,
          clerkId: clerkUserId,
          email: (email || '').trim().toLowerCase(),
          name: (name || '').trim(),
          plan: 'free',
          monthlyGenerationsUsed: 0,
          quotaResetAt: nextReset,
        },
      },
      { upsert: true, new: true }
    ).lean();

    return toSafeUserProfile({
      id: clerkUserId,
      userId: clerkUserId,
      email: created.email,
      name: created.name,
      plan: created.plan || 'free',
      monthlyGenerationsUsed: created.monthlyGenerationsUsed || 0,
      quotaResetAt: created.quotaResetAt || nextReset,
    });
  }

  const local = localUserStore.upsertBillingUser({
    userId: clerkUserId,
    email,
    name,
    plan: 'free',
    quotaResetAt: nextReset.toISOString(),
  });

  return toSafeUserProfile({
    id: local.userId,
    userId: local.userId,
    email: local.email,
    name: local.name,
    plan: local.plan,
    monthlyGenerationsUsed: local.monthlyGenerationsUsed,
    quotaResetAt: local.quotaResetAt,
  });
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
    await User.findOneAndUpdate(
      { $or: [{ userId }, { clerkId: userId }] },
      {
        monthlyGenerationsUsed: nextUsed,
        quotaResetAt: quota.nextResetAt,
      }
    );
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

export async function deleteAllUserData(userId: string): Promise<void> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    await Promise.all([
      Proposal.deleteMany({ userId }),
      AgencyProfile.deleteMany({ userId }),
      ServiceBlock.deleteMany({ userId }),
      AiUsageLog.deleteMany({ userId }),
      User.deleteMany({ $or: [{ userId }, { clerkId: userId }] }),
    ]);
  }

  localStore.deleteAllByUserId(userId);
  localAgencyProfileStore.deleteByUserId(userId);
  localServiceBlockStore.deleteAllByUserId(userId);
  localAiUsageStore.deleteAllByUserId(userId);
  localUserStore.deleteByUserId(userId);
}
