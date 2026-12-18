import mongoose from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  LostReason,
  ProposalApproval,
  ProposalStatus,
  ProposalViewEvent,
  SectionEngagement,
} from '@/lib/db/models/Proposal';
import type { AgencyCaseStudy, SupportedCurrency } from '@/lib/db/models/AgencyProfile';
import type { ServiceBlockCategory } from '@/lib/db/models/ServiceBlock';
import type { ThemeType } from '@/lib/schema/proposal';
import type { UserPlan } from '@/lib/security/quotas';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached = global.mongooseCache;

if (!cached) {
  cached = global.mongooseCache = { conn: null, promise: null };
}

export interface DatabaseConnectionStatus {
  isConnected: boolean;
  usingFallback: boolean;
  configured: boolean;
  errorCode: string | null;
}

export async function connectToDatabase(): Promise<DatabaseConnectionStatus> {
  const rawUri = process.env.MONGODB_URI?.trim();
  if (!rawUri || rawUri.includes('your_mongodb_uri')) {
    return { isConnected: false, usingFallback: true, configured: false, errorCode: null };
  }

  if (cached!.conn && mongoose.connection.readyState === 1) {
    return { isConnected: true, usingFallback: false, configured: true, errorCode: null };
  }

  if (!cached!.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    };

    cached!.promise = mongoose.connect(rawUri, opts).then((m) => m);
  }

  try {
    cached!.conn = await cached!.promise;
    return { isConnected: true, usingFallback: false, configured: true, errorCode: null };
  } catch (e: unknown) {
    const err = e as { name?: string; code?: string | number; message?: string };
    const safeCode = err?.name || (err?.code ? String(err.code) : 'MongoConnectionError');
    console.warn('MongoDB connection error, falling back:', safeCode);
    cached!.conn = null;
    cached!.promise = null;
    return { isConnected: false, usingFallback: true, configured: true, errorCode: safeCode };
  }
}

export function generateProposalSlug(): string {
  return crypto.randomBytes(12).toString('base64url');
}

export function computeVersionHash(generatedJSON: unknown, theme = 'slate'): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ generatedJSON, theme }))
    .digest('hex');
}

// Local File Store Fallback for zero-config persistence with automatic VERCEL / EROFS /tmp fallback
const PRIMARY_DATA_DIR = path.join(process.cwd(), '.data');
const TMP_DATA_DIR = path.join(os.tmpdir(), '.data');
let activeDataDir = process.env.VERCEL ? TMP_DATA_DIR : PRIMARY_DATA_DIR;
let warnedReadOnlyFs = false;

function isReadOnlyError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM';
}

function getDataFile(filename: string): string {
  return path.join(activeDataDir, filename);
}

function ensureFile(filename: string, defaultContent = '[]'): string {
  const tryEnsure = (dir: string): string => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const filePath = path.join(dir, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, defaultContent, 'utf-8');
    }
    return filePath;
  };

  try {
    return tryEnsure(activeDataDir);
  } catch (err) {
    if (activeDataDir !== TMP_DATA_DIR && isReadOnlyError(err)) {
      activeDataDir = TMP_DATA_DIR;
      if (!warnedReadOnlyFs) {
        warnedReadOnlyFs = true;
        console.warn(
          `[Storage] Primary .data directory is read-only (${(err as NodeJS.ErrnoException).code}); falling back to ${TMP_DATA_DIR}`
        );
      }
      return tryEnsure(activeDataDir);
    }
    throw err;
  }
}

function readJsonArray<T>(filename: string): T[] {
  try {
    const filePath = ensureFile(filename);
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content || '[]') as T[];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(filename: string, data: T[]): void {
  const filePath = ensureFile(filename);
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    if (activeDataDir !== TMP_DATA_DIR && isReadOnlyError(err)) {
      activeDataDir = TMP_DATA_DIR;
      if (!warnedReadOnlyFs) {
        warnedReadOnlyFs = true;
        console.warn(
          `[Storage] Write to .data failed with ${(err as NodeJS.ErrnoException).code}; falling back to ${TMP_DATA_DIR}`
        );
      }
      const fallbackPath = ensureFile(filename);
      fs.writeFileSync(fallbackPath, JSON.stringify(data, null, 2), 'utf-8');
      return;
    }
    throw err;
  }
}

export interface StoredProposalRecord {
  _id: string;
  userId: string;
  slug: string;
  status: ProposalStatus;
  versionHash: string;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: any;
  pdfUrl?: string;
  theme?: string;
  isPublished: boolean;
  publishedAt: string | null;
  paymentLinkUrl: string | null;
  accessPinHash: string | null;
  viewsCount: number;
  lastViewedAt: string | null;
  lastAlertSentAt: string | null;
  sectionEngagement: SectionEngagement;
  viewEvents: ProposalViewEvent[];
  approval: ProposalApproval | null;
  lostReason: LostReason | null;
  lostNotes: string | null;
  nudgeDismissedAt: string | null;
  lastNudgeSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_SECTION_ENGAGEMENT: SectionEngagement = {
  executiveSummary: 0,
  scope: 0,
  timeline: 0,
  pricing: 0,
  terms: 0,
};

const PROPOSALS_FILE = 'proposals.json';

function normalizeStoredProposal(raw: Partial<StoredProposalRecord>): StoredProposalRecord {
  return {
    ...(raw as StoredProposalRecord),
    isPublished: Boolean(raw.isPublished),
    publishedAt: raw.publishedAt ?? null,
    paymentLinkUrl: raw.paymentLinkUrl ?? null,
    accessPinHash: raw.accessPinHash ?? null,
    viewsCount: typeof raw.viewsCount === 'number' ? raw.viewsCount : 0,
    lastViewedAt: raw.lastViewedAt ?? null,
    lastAlertSentAt: raw.lastAlertSentAt ?? null,
    sectionEngagement: raw.sectionEngagement || { ...DEFAULT_SECTION_ENGAGEMENT },
    viewEvents: Array.isArray(raw.viewEvents) ? raw.viewEvents.slice(0, 100) : [],
    approval: raw.approval ?? null,
    lostReason: raw.lostReason ?? null,
    lostNotes: raw.lostNotes ?? null,
    nudgeDismissedAt: raw.nudgeDismissedAt ?? null,
    lastNudgeSentAt: raw.lastNudgeSentAt ?? null,
  };
}

export const localStore = {
  getAll: (userId?: string): StoredProposalRecord[] => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE).map(normalizeStoredProposal);
    if (!userId) return all;
    return all.filter((p) => p.userId === userId);
  },

  getById: (id: string, userId?: string): StoredProposalRecord | null => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE);
    const found = all.find((p) => p._id === id);
    if (!found) return null;
    if (userId && found.userId !== userId) return null;
    return normalizeStoredProposal(found);
  },

  getBySlug: (slug: string): StoredProposalRecord | null => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE);
    const found = all.find((p) => p.slug === slug);
    return found ? normalizeStoredProposal(found) : null;
  },

  save: (
    record: Omit<
      StoredProposalRecord,
      | '_id'
      | 'slug'
      | 'status'
      | 'versionHash'
      | 'isPublished'
      | 'publishedAt'
      | 'paymentLinkUrl'
      | 'accessPinHash'
      | 'viewsCount'
      | 'lastViewedAt'
      | 'lastAlertSentAt'
      | 'sectionEngagement'
      | 'viewEvents'
      | 'approval'
      | 'lostReason'
      | 'lostNotes'
      | 'nudgeDismissedAt'
      | 'lastNudgeSentAt'
      | 'createdAt'
      | 'updatedAt'
    > & {
      _id?: string;
      slug?: string;
      status?: ProposalStatus;
      versionHash?: string;
      isPublished?: boolean;
      publishedAt?: string | null;
      paymentLinkUrl?: string | null;
      accessPinHash?: string | null;
      viewsCount?: number;
      lastViewedAt?: string | null;
      lastAlertSentAt?: string | null;
      sectionEngagement?: SectionEngagement;
      viewEvents?: ProposalViewEvent[];
      approval?: ProposalApproval | null;
      lostReason?: LostReason | null;
      lostNotes?: string | null;
      nudgeDismissedAt?: string | null;
      lastNudgeSentAt?: string | null;
    }
  ): StoredProposalRecord => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE);
    const now = new Date().toISOString();
    const id = record._id || `prop_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const existingIndex = all.findIndex((p) => p._id === id);
    const existing = existingIndex >= 0 ? normalizeStoredProposal(all[existingIndex]) : undefined;

    const newRecord: StoredProposalRecord = normalizeStoredProposal({
      ...existing,
      ...record,
      _id: id,
      slug: record.slug || existing?.slug || generateProposalSlug(),
      status: record.status || existing?.status || 'draft',
      versionHash:
        record.versionHash || computeVersionHash(record.generatedJSON, record.theme || 'slate'),
      viewEvents: (record.viewEvents ?? existing?.viewEvents ?? []).slice(0, 100),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    });

    if (existingIndex >= 0) {
      all[existingIndex] = newRecord;
    } else {
      all.unshift(newRecord);
    }

    writeJsonArray(PROPOSALS_FILE, all);
    return newRecord;
  },

  delete: (id: string, userId?: string): boolean => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE);
    const target = all.find((p) => p._id === id);
    if (!target) return false;
    if (userId && target.userId !== userId) return false;

    const filtered = all.filter((p) => p._id !== id);
    writeJsonArray(PROPOSALS_FILE, filtered);
    return true;
  },

  deleteAllByUserId: (userId: string): void => {
    const all = readJsonArray<StoredProposalRecord>(PROPOSALS_FILE);
    writeJsonArray(
      PROPOSALS_FILE,
      all.filter((p) => p.userId !== userId)
    );
  },
};

export interface StoredUserRecord {
  _id: string;
  userId: string;
  clerkId?: string;
  email: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: string;
  lemonSqueezyCustomerId?: string;
  lemonSqueezySubscriptionId?: string;
  createdAt: string;
  updatedAt: string;
}

const USERS_FILE = 'users.json';

export const localUserStore = {
  findByEmail: (email: string): StoredUserRecord | null => {
    const normalized = email.trim().toLowerCase();
    const users = readJsonArray<StoredUserRecord>(USERS_FILE);
    return users.find((u) => u.email.toLowerCase() === normalized) || null;
  },

  findById: (id: string): StoredUserRecord | null => {
    const users = readJsonArray<StoredUserRecord>(USERS_FILE);
    return (
      users.find((u) => u.userId === id || u.clerkId === id || u._id === id) || null
    );
  },

  upsertBillingUser: (input: {
    userId: string;
    email: string;
    name: string;
    plan?: UserPlan;
    quotaResetAt?: string;
  }): StoredUserRecord => {
    const users = readJsonArray<StoredUserRecord>(USERS_FILE);
    const idx = users.findIndex(
      (u) => u.userId === input.userId || u.clerkId === input.userId || u._id === input.userId
    );
    const now = new Date().toISOString();

    if (idx >= 0) {
      const existing = users[idx];
      const updated: StoredUserRecord = {
        ...existing,
        userId: input.userId,
        clerkId: input.userId,
        email: input.email ? input.email.trim().toLowerCase() : existing.email,
        name: input.name ? input.name.trim() : existing.name,
        updatedAt: now,
      };
      users[idx] = updated;
      writeJsonArray(USERS_FILE, users);
      return updated;
    }

    const record: StoredUserRecord = {
      _id: input.userId,
      userId: input.userId,
      clerkId: input.userId,
      email: input.email.trim().toLowerCase(),
      name: input.name.trim(),
      plan: input.plan || 'free',
      monthlyGenerationsUsed: 0,
      quotaResetAt: input.quotaResetAt || now,
      createdAt: now,
      updatedAt: now,
    };
    users.push(record);
    writeJsonArray(USERS_FILE, users);
    return record;
  },

  updateById: (
    id: string,
    patch: Partial<Omit<StoredUserRecord, '_id' | 'createdAt'>>
  ): StoredUserRecord | null => {
    const users = readJsonArray<StoredUserRecord>(USERS_FILE);
    const idx = users.findIndex((u) => u.userId === id || u.clerkId === id || u._id === id);
    if (idx < 0) return null;
    const updated: StoredUserRecord = {
      ...users[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    users[idx] = updated;
    writeJsonArray(USERS_FILE, users);
    return updated;
  },

  deleteByUserId: (userId: string): void => {
    const users = readJsonArray<StoredUserRecord>(USERS_FILE);
    writeJsonArray(
      USERS_FILE,
      users.filter((u) => u.userId !== userId && u.clerkId !== userId && u._id !== userId)
    );
  },
};

export interface StoredAiUsageRecord {
  _id: string;
  userId: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  estimatedUsd: number;
  latencyMs: number;
  source: 'openai' | 'fallback';
  createdAt: string;
}

const AI_USAGE_FILE = 'ai_usage_logs.json';

export const localAiUsageStore = {
  create: (
    entry: Omit<StoredAiUsageRecord, '_id' | 'createdAt'>
  ): StoredAiUsageRecord => {
    const logs = readJsonArray<StoredAiUsageRecord>(AI_USAGE_FILE);
    const record: StoredAiUsageRecord = {
      ...entry,
      _id: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    logs.unshift(record);
    writeJsonArray(AI_USAGE_FILE, logs.slice(0, 500));
    return record;
  },

  deleteAllByUserId: (userId: string): void => {
    const logs = readJsonArray<StoredAiUsageRecord>(AI_USAGE_FILE);
    writeJsonArray(
      AI_USAGE_FILE,
      logs.filter((l) => l.userId !== userId)
    );
  },
};

export interface StoredAgencyProfileRecord {
  _id: string;
  userId: string;
  agencyName: string;
  websiteUrl: string;
  logoUrl: string;
  brandColor: string;
  positioningSummary: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  defaultTheme: ThemeType;
  defaultCurrency: SupportedCurrency;
  defaultTaxRate: number;
  defaultTaxLabel: string;
  defaultPaymentLink: string;
  caseStudies: AgencyCaseStudy[];
  defaultTerms: string[];
  defaultExclusions: string[];
  createdAt: string;
  updatedAt: string;
}

const AGENCY_PROFILES_FILE = 'agency_profiles.json';

export const localAgencyProfileStore = {
  getByUserId: (userId: string): StoredAgencyProfileRecord | null => {
    const profiles = readJsonArray<StoredAgencyProfileRecord>(AGENCY_PROFILES_FILE);
    return profiles.find((p) => p.userId === userId) || null;
  },

  upsertByUserId: (
    userId: string,
    data: Omit<StoredAgencyProfileRecord, '_id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): StoredAgencyProfileRecord => {
    const profiles = readJsonArray<StoredAgencyProfileRecord>(AGENCY_PROFILES_FILE);
    const idx = profiles.findIndex((p) => p.userId === userId);
    const now = new Date().toISOString();

    const record: StoredAgencyProfileRecord = {
      ...data,
      _id: idx >= 0 ? profiles[idx]._id : `agp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      userId,
      createdAt: idx >= 0 ? profiles[idx].createdAt : now,
      updatedAt: now,
    };

    if (idx >= 0) {
      profiles[idx] = record;
    } else {
      profiles.push(record);
    }
    writeJsonArray(AGENCY_PROFILES_FILE, profiles);
    return record;
  },

  deleteByUserId: (userId: string): void => {
    const profiles = readJsonArray<StoredAgencyProfileRecord>(AGENCY_PROFILES_FILE);
    writeJsonArray(
      AGENCY_PROFILES_FILE,
      profiles.filter((p) => p.userId !== userId)
    );
  },
};

export interface StoredServiceBlockRecord {
  _id: string;
  userId: string;
  title: string;
  category: ServiceBlockCategory;
  description: string;
  defaultQuantity: number;
  unitPrice: number;
  currency: SupportedCurrency;
  optional: boolean;
  createdAt: string;
  updatedAt: string;
}

const SERVICE_BLOCKS_FILE = 'service_blocks.json';

export const localServiceBlockStore = {
  listByUserId: (userId: string): StoredServiceBlockRecord[] => {
    return readJsonArray<StoredServiceBlockRecord>(SERVICE_BLOCKS_FILE).filter(
      (b) => b.userId === userId
    );
  },

  create: (
    userId: string,
    data: Omit<StoredServiceBlockRecord, '_id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): StoredServiceBlockRecord => {
    const blocks = readJsonArray<StoredServiceBlockRecord>(SERVICE_BLOCKS_FILE);
    const now = new Date().toISOString();
    const record: StoredServiceBlockRecord = {
      ...data,
      _id: `blk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      userId,
      createdAt: now,
      updatedAt: now,
    };
    blocks.unshift(record);
    writeJsonArray(SERVICE_BLOCKS_FILE, blocks);
    return record;
  },

  updateById: (
    id: string,
    userId: string,
    patch: Partial<Omit<StoredServiceBlockRecord, '_id' | 'userId' | 'createdAt'>>
  ): StoredServiceBlockRecord | null => {
    const blocks = readJsonArray<StoredServiceBlockRecord>(SERVICE_BLOCKS_FILE);
    const idx = blocks.findIndex((b) => b._id === id && b.userId === userId);
    if (idx < 0) return null;
    const updated: StoredServiceBlockRecord = {
      ...blocks[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    blocks[idx] = updated;
    writeJsonArray(SERVICE_BLOCKS_FILE, blocks);
    return updated;
  },

  deleteById: (id: string, userId: string): boolean => {
    const blocks = readJsonArray<StoredServiceBlockRecord>(SERVICE_BLOCKS_FILE);
    const next = blocks.filter((b) => !(b._id === id && b.userId === userId));
    if (next.length === blocks.length) return false;
    writeJsonArray(SERVICE_BLOCKS_FILE, next);
    return true;
  },

  deleteAllByUserId: (userId: string): void => {
    const blocks = readJsonArray<StoredServiceBlockRecord>(SERVICE_BLOCKS_FILE);
    writeJsonArray(
      SERVICE_BLOCKS_FILE,
      blocks.filter((b) => b.userId !== userId)
    );
  },
};

export { getDataFile };
