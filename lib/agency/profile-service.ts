import { connectToDatabase, localAgencyProfileStore } from '@/lib/db/connect';
import {
  AgencyProfile,
  type AgencyCaseStudy,
  type SupportedCurrency,
} from '@/lib/db/models/AgencyProfile';
import type { ThemeType } from '@/lib/schema/proposal';

export interface AgencyProfileDTO {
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
  isConfigured: boolean;
}

export function getDefaultAgencyProfile(): AgencyProfileDTO {
  return {
    agencyName: 'Studio Horizon Solutions',
    websiteUrl: '',
    logoUrl: '',
    brandColor: '#1e293b',
    positioningSummary: '',
    contactName: '',
    contactEmail: 'hello@studiohorizon.dev',
    contactPhone: '',
    defaultTheme: 'slate',
    defaultCurrency: 'USD',
    defaultTaxRate: 0,
    defaultTaxLabel: 'Tax',
    defaultPaymentLink: '',
    caseStudies: [],
    defaultTerms: [],
    defaultExclusions: [],
    isConfigured: false,
  };
}

export async function getAgencyProfileForUser(userId: string): Promise<AgencyProfileDTO> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const doc = await AgencyProfile.findOne({ userId }).lean();
    if (!doc) return getDefaultAgencyProfile();
    return {
      agencyName: doc.agencyName,
      websiteUrl: doc.websiteUrl || '',
      logoUrl: doc.logoUrl || '',
      brandColor: doc.brandColor || '#1e293b',
      positioningSummary: doc.positioningSummary || '',
      contactName: doc.contactName || '',
      contactEmail: doc.contactEmail || '',
      contactPhone: doc.contactPhone || '',
      defaultTheme: doc.defaultTheme || 'slate',
      defaultCurrency: doc.defaultCurrency || 'USD',
      defaultTaxRate: typeof doc.defaultTaxRate === 'number' ? doc.defaultTaxRate : 0,
      defaultTaxLabel: doc.defaultTaxLabel || 'Tax',
      defaultPaymentLink: doc.defaultPaymentLink || '',
      caseStudies: Array.isArray(doc.caseStudies) ? doc.caseStudies : [],
      defaultTerms: Array.isArray(doc.defaultTerms) ? doc.defaultTerms : [],
      defaultExclusions: Array.isArray(doc.defaultExclusions) ? doc.defaultExclusions : [],
      isConfigured: true,
    };
  }

  const local = localAgencyProfileStore.getByUserId(userId);
  if (!local) return getDefaultAgencyProfile();

  return {
    agencyName: local.agencyName,
    websiteUrl: local.websiteUrl || '',
    logoUrl: local.logoUrl || '',
    brandColor: local.brandColor || '#1e293b',
    positioningSummary: local.positioningSummary || '',
    contactName: local.contactName || '',
    contactEmail: local.contactEmail || '',
    contactPhone: local.contactPhone || '',
    defaultTheme: local.defaultTheme || 'slate',
    defaultCurrency: local.defaultCurrency || 'USD',
    defaultTaxRate: typeof local.defaultTaxRate === 'number' ? local.defaultTaxRate : 0,
    defaultTaxLabel: local.defaultTaxLabel || 'Tax',
    defaultPaymentLink: local.defaultPaymentLink || '',
    caseStudies: Array.isArray(local.caseStudies) ? local.caseStudies : [],
    defaultTerms: Array.isArray(local.defaultTerms) ? local.defaultTerms : [],
    defaultExclusions: Array.isArray(local.defaultExclusions) ? local.defaultExclusions : [],
    isConfigured: true,
  };
}

export async function upsertAgencyProfileForUser(
  userId: string,
  input: Omit<AgencyProfileDTO, 'isConfigured'>
): Promise<AgencyProfileDTO> {
  const dbStatus = await connectToDatabase();

  if (dbStatus.isConnected) {
    const saved = await AgencyProfile.findOneAndUpdate(
      { userId },
      { ...input, userId },
      { upsert: true, new: true }
    ).lean();

    return {
      agencyName: saved.agencyName,
      websiteUrl: saved.websiteUrl || '',
      logoUrl: saved.logoUrl || '',
      brandColor: saved.brandColor || '#1e293b',
      positioningSummary: saved.positioningSummary || '',
      contactName: saved.contactName || '',
      contactEmail: saved.contactEmail || '',
      contactPhone: saved.contactPhone || '',
      defaultTheme: saved.defaultTheme || 'slate',
      defaultCurrency: saved.defaultCurrency || 'USD',
      defaultTaxRate: typeof saved.defaultTaxRate === 'number' ? saved.defaultTaxRate : 0,
      defaultTaxLabel: saved.defaultTaxLabel || 'Tax',
      defaultPaymentLink: saved.defaultPaymentLink || '',
      caseStudies: Array.isArray(saved.caseStudies) ? saved.caseStudies : [],
      defaultTerms: Array.isArray(saved.defaultTerms) ? saved.defaultTerms : [],
      defaultExclusions: Array.isArray(saved.defaultExclusions) ? saved.defaultExclusions : [],
      isConfigured: true,
    };
  }

  const local = localAgencyProfileStore.upsertByUserId(userId, input);
  return {
    ...local,
    isConfigured: true,
  };
}
