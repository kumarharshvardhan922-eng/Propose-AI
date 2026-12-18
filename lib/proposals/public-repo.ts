import { cookies } from 'next/headers';
import { connectToDatabase, localStore, type StoredProposalRecord } from '@/lib/db/connect';
import {
  Proposal,
  type ProposalApproval,
  type ProposalStatus,
  type ProposalViewEvent,
  type SectionEngagement,
} from '@/lib/db/models/Proposal';
import { getPinCookieName, verifyPinUnlockToken } from '@/lib/proposals/public-helpers';

export interface PublicProposalRecord {
  _id: string;
  userId: string;
  slug: string;
  status: ProposalStatus;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: any;
  theme: string;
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
}

function fromMongoDoc(doc: any): PublicProposalRecord {
  return {
    _id: String(doc._id),
    userId: String(doc.userId),
    slug: doc.slug,
    status: doc.status || 'draft',
    clientName: doc.clientName,
    proposalTitle: doc.proposalTitle,
    projectScope: doc.projectScope,
    generatedJSON: doc.generatedJSON,
    theme: doc.theme || 'slate',
    isPublished: Boolean(doc.isPublished),
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    paymentLinkUrl: doc.paymentLinkUrl ?? null,
    accessPinHash: doc.accessPinHash ?? null,
    viewsCount: typeof doc.viewsCount === 'number' ? doc.viewsCount : 0,
    lastViewedAt: doc.lastViewedAt ? new Date(doc.lastViewedAt).toISOString() : null,
    lastAlertSentAt: doc.lastAlertSentAt ? new Date(doc.lastAlertSentAt).toISOString() : null,
    sectionEngagement: doc.sectionEngagement || {
      executiveSummary: 0,
      scope: 0,
      timeline: 0,
      pricing: 0,
      terms: 0,
    },
    viewEvents: Array.isArray(doc.viewEvents) ? doc.viewEvents : [],
    approval: doc.approval ?? null,
  };
}

function fromLocalRecord(rec: StoredProposalRecord): PublicProposalRecord {
  return {
    _id: rec._id,
    userId: rec.userId,
    slug: rec.slug,
    status: rec.status,
    clientName: rec.clientName,
    proposalTitle: rec.proposalTitle,
    projectScope: rec.projectScope,
    generatedJSON: rec.generatedJSON,
    theme: rec.theme || 'slate',
    isPublished: rec.isPublished,
    publishedAt: rec.publishedAt,
    paymentLinkUrl: rec.paymentLinkUrl,
    accessPinHash: rec.accessPinHash,
    viewsCount: rec.viewsCount,
    lastViewedAt: rec.lastViewedAt,
    lastAlertSentAt: rec.lastAlertSentAt,
    sectionEngagement: rec.sectionEngagement,
    viewEvents: rec.viewEvents,
    approval: rec.approval,
  };
}

export async function findPublishedProposalBySlug(
  slug: string
): Promise<{ record: PublicProposalRecord; isMongo: boolean } | null> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const doc = await Proposal.findOne({ slug, isPublished: true }).lean();
    if (!doc) return null;
    return { record: fromMongoDoc(doc), isMongo: true };
  }

  const local = localStore.getBySlug(slug);
  if (!local || !local.isPublished) return null;
  return { record: fromLocalRecord(local), isMongo: false };
}

export async function hasValidPinAccess(
  slug: string,
  accessPinHash?: string | null
): Promise<boolean> {
  if (!accessPinHash) return true;
  const cookieStore = await cookies();
  const token = cookieStore.get(getPinCookieName(slug))?.value;
  if (!token) return false;
  return verifyPinUnlockToken(token, slug);
}

export function stripPrivateProposalFields(record: PublicProposalRecord) {
  return {
    slug: record.slug,
    status: record.status,
    clientName: record.clientName,
    proposalTitle: record.proposalTitle,
    generatedJSON: record.generatedJSON,
    theme: record.theme,
    publishedAt: record.publishedAt,
    paymentLinkUrl: record.paymentLinkUrl,
    approval: record.approval,
  };
}
