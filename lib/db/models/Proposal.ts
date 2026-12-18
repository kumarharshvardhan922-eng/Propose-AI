import mongoose, { Schema, Document, Model } from 'mongoose';

export type ProposalStatus = 'draft' | 'sent' | 'viewed' | 'approved' | 'lost';
export type LostReason = 'price' | 'timing' | 'competitor' | 'ghosted' | 'scope' | 'other';

export interface SectionEngagement {
  executiveSummary: number;
  scope: number;
  timeline: number;
  pricing: number;
  terms: number;
}

export interface ProposalViewEvent {
  viewedAt: Date | string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  userAgent: string;
  durationSec: number;
  sectionsViewed: Record<string, number>;
}

export interface ProposalApproval {
  signerName: string;
  signerEmail: string;
  approvedAt: Date | string;
  ipAddress: string;
  userAgent: string;
  selectedOptionalIds: string[];
  lockedSubtotal: number;
  lockedTaxAmount: number;
  lockedTotalCost: number;
  lockedCurrency: string;
  lockedSnapshotHash: string;
}

export interface IProposal extends Document {
  userId: string;
  slug: string;
  status: ProposalStatus;
  versionHash: string;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: Record<string, any>;
  pdfUrl?: string;
  theme?: string;
  isPublished: boolean;
  publishedAt?: Date | null;
  paymentLinkUrl?: string | null;
  accessPinHash?: string | null;
  viewsCount: number;
  lastViewedAt?: Date | null;
  lastAlertSentAt?: Date | null;
  sectionEngagement: SectionEngagement;
  viewEvents: ProposalViewEvent[];
  approval?: ProposalApproval | null;
  lostReason?: LostReason | null;
  lostNotes?: string | null;
  nudgeDismissedAt?: Date | null;
  lastNudgeSentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_ENGAGEMENT: SectionEngagement = {
  executiveSummary: 0,
  scope: 0,
  timeline: 0,
  pricing: 0,
  terms: 0,
};

const proposalSchema = new Schema<IProposal>(
  {
    userId: { type: String, required: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['draft', 'sent', 'viewed', 'approved', 'lost'],
      default: 'draft',
    },
    versionHash: { type: String, required: true },
    clientName: { type: String, required: true },
    proposalTitle: { type: String, required: true },
    projectScope: { type: String },
    generatedJSON: { type: Schema.Types.Mixed, required: true },
    pdfUrl: { type: String },
    theme: { type: String, default: 'slate' },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    paymentLinkUrl: { type: String, default: null },
    accessPinHash: { type: String, default: null },
    viewsCount: { type: Number, default: 0 },
    lastViewedAt: { type: Date, default: null },
    lastAlertSentAt: { type: Date, default: null },
    sectionEngagement: {
      type: {
        executiveSummary: { type: Number, default: 0 },
        scope: { type: Number, default: 0 },
        timeline: { type: Number, default: 0 },
        pricing: { type: Number, default: 0 },
        terms: { type: Number, default: 0 },
      },
      default: () => ({ ...DEFAULT_ENGAGEMENT }),
    },
    viewEvents: {
      type: [
        {
          viewedAt: { type: Date, required: true },
          deviceType: { type: String, enum: ['mobile', 'desktop', 'tablet'], required: true },
          userAgent: { type: String, default: '' },
          durationSec: { type: Number, default: 0 },
          sectionsViewed: { type: Schema.Types.Mixed, default: {} },
        },
      ],
      default: [],
    },
    approval: {
      type: {
        signerName: { type: String, required: true },
        signerEmail: { type: String, required: true },
        approvedAt: { type: Date, required: true },
        ipAddress: { type: String, default: '' },
        userAgent: { type: String, default: '' },
        selectedOptionalIds: { type: [String], default: [] },
        lockedSubtotal: { type: Number, required: true },
        lockedTaxAmount: { type: Number, required: true },
        lockedTotalCost: { type: Number, required: true },
        lockedCurrency: { type: String, required: true },
        lockedSnapshotHash: { type: String, required: true },
      },
      default: null,
    },
    lostReason: {
      type: String,
      enum: ['price', 'timing', 'competitor', 'ghosted', 'scope', 'other'],
      default: null,
    },
    lostNotes: { type: String, default: null },
    nudgeDismissedAt: { type: Date, default: null },
    lastNudgeSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Proposal: Model<IProposal> =
  mongoose.models.Proposal || mongoose.model<IProposal>('Proposal', proposalSchema);
