import mongoose, { Schema, Document, Model } from 'mongoose';
import type { ThemeType } from '@/lib/schema/proposal';

export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface AgencyCaseStudy {
  id: string;
  clientName: string;
  industry: string;
  challenge: string;
  outcomeMetric: string;
}

export interface IAgencyProfile extends Document {
  userId: string;
  agencyName: string;
  websiteUrl?: string;
  logoUrl?: string;
  brandColor?: string;
  positioningSummary?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  defaultTheme: ThemeType;
  defaultCurrency: SupportedCurrency;
  defaultTaxRate: number;
  defaultTaxLabel: string;
  defaultPaymentLink?: string;
  caseStudies: AgencyCaseStudy[];
  defaultTerms: string[];
  defaultExclusions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const agencyProfileSchema = new Schema<IAgencyProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    agencyName: { type: String, required: true, trim: true },
    websiteUrl: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    brandColor: { type: String, default: '#1e293b' },
    positioningSummary: { type: String, default: '' },
    contactName: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    defaultTheme: {
      type: String,
      enum: ['slate', 'indigo', 'emerald', 'onyx', 'crimson'],
      default: 'slate',
    },
    defaultCurrency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP'],
      default: 'USD',
    },
    defaultTaxRate: { type: Number, default: 0 },
    defaultTaxLabel: { type: String, default: 'Tax' },
    defaultPaymentLink: { type: String, default: '' },
    caseStudies: {
      type: [
        {
          id: { type: String, required: true },
          clientName: { type: String, required: true },
          industry: { type: String, default: '' },
          challenge: { type: String, default: '' },
          outcomeMetric: { type: String, default: '' },
        },
      ],
      default: [],
    },
    defaultTerms: { type: [String], default: [] },
    defaultExclusions: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const AgencyProfile: Model<IAgencyProfile> =
  mongoose.models.AgencyProfile ||
  mongoose.model<IAgencyProfile>('AgencyProfile', agencyProfileSchema);
