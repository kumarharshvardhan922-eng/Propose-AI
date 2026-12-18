import { z } from 'zod';

export const MilestoneSchema = z.object({
  phase: z.string().describe('Name of the project phase, e.g. Phase 1: Discovery & Architecture'),
  duration: z.string().describe('Duration of this phase, e.g. Week 1-2'),
  deliverables: z.array(z.string()).describe('Key outputs and deliverables for this phase'),
});

export const LineItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().describe('Name of the work item or service module'),
  description: z.string().describe('Detailed technical or creative description of what is included'),
  quantity: z.number().default(1),
  unitRate: z.number().describe('Price per unit'),
  total: z.number().describe('Total price for this line item'),
  optional: z.boolean().optional().describe('Whether this line item is an optional add-on'),
  selected: z.boolean().optional().describe('Whether an optional line item is currently selected'),
});

export const PaymentScheduleSchema = z.object({
  milestone: z.string().describe('Trigger for payment, e.g. Project Kickoff / Deposit'),
  percentage: z.number().describe('Percentage of total project cost (e.g. 50)'),
  amount: z.number().describe('Calculated USD amount'),
  dueUpon: z.string().describe('When the invoice is payable'),
});

export const ProposalSchema = z.object({
  proposalTitle: z.string().describe('High-impact proposal title, e.g. E-Commerce Platform & Digital Storefront Redesign'),
  clientName: z.string().describe('Name of the client or company'),
  clientContactPerson: z.string().optional().describe('Name or title of primary point of contact'),
  clientIndustry: z.string().optional().describe('Industry vertical, e.g. Food & Beverage / Retail'),
  contractorName: z.string().default('Digital Solutions Studio').describe('Agency or Freelancer name'),
  contractorContact: z.string().default('contact@studio.dev').describe('Email or phone'),
  
  executiveSummary: z.string().describe('Persuasive 2-3 paragraph executive summary explaining the strategic context, goals, and business impact'),
  
  projectScope: z.object({
    overview: z.string().describe('Concise description of the full scope of work'),
    deliverables: z.array(z.string()).describe('List of tangible features, assets, or systems delivered'),
    exclusions: z.array(z.string()).describe('Explicit out-of-scope items to prevent scope creep'),
  }),

  timelineWeeks: z.number().describe('Total estimated timeline in weeks'),
  milestones: z.array(MilestoneSchema).describe('Step-by-step phases of the project schedule'),

  lineItems: z.array(LineItemSchema).describe('Itemized breakdown of services and components'),
  
  pricingSummary: z.object({
    subtotal: z.number().describe('Sum of all active line items before discounts/tax'),
    discount: z.number().default(0).describe('Applied discount if any'),
    tax: z.number().default(0).describe('Estimated taxes if applicable'),
    taxRatePercent: z.number().default(0).optional().describe('Tax rate percentage (e.g. 0 or 18 for GST)'),
    taxLabel: z.string().default('Tax').optional().describe('Display label for tax (e.g. GST, VAT, Tax)'),
    taxAmount: z.number().default(0).optional().describe('Calculated tax amount'),
    totalCost: z.number().describe('Final total budget'),
    currency: z.string().default('USD').describe('Currency code, default USD ($)'),
    paymentSchedule: z.array(PaymentScheduleSchema).describe('Milestone-based payment breakdown totaling 100%'),
  }),

  termsAndConditions: z.array(z.string()).describe('Essential legal and commercial terms (revisions, IP ownership, confidentiality, termination)'),
  
  roiPitch: z.string().describe('Compelling return-on-investment statement explaining why this investment will generate more value/revenue than cost'),
  
  callToAction: z.string().default('Sign below to accept this proposal and reserve project start date.').describe('Closing action prompt'),
});

export type ProposalData = z.infer<typeof ProposalSchema>;

export type ThemeType = 'slate' | 'indigo' | 'emerald' | 'onyx' | 'crimson';

export interface ThemeConfig {
  id: ThemeType;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentBg: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  fontHeading: string;
}

export const THEMES: Record<ThemeType, ThemeConfig> = {
  slate: {
    id: 'slate',
    name: 'Executive Slate',
    primaryColor: '#1e293b',
    secondaryColor: '#475569',
    accentBg: '#f8fafc',
    badgeBg: '#e2e8f0',
    badgeText: '#0f172a',
    borderColor: '#cbd5e1',
    fontHeading: 'Inter, system-ui, sans-serif',
  },
  indigo: {
    id: 'indigo',
    name: 'Modern Indigo',
    primaryColor: '#4338ca',
    secondaryColor: '#6366f1',
    accentBg: '#eef2ff',
    badgeBg: '#e0e7ff',
    badgeText: '#3730a3',
    borderColor: '#c7d2fe',
    fontHeading: 'Outfit, system-ui, sans-serif',
  },
  emerald: {
    id: 'emerald',
    name: 'Growth Emerald',
    primaryColor: '#065f46',
    secondaryColor: '#059669',
    accentBg: '#ecfdf5',
    badgeBg: '#d1fae5',
    badgeText: '#064e3b',
    borderColor: '#a7f3d0',
    fontHeading: 'Inter, system-ui, sans-serif',
  },
  onyx: {
    id: 'onyx',
    name: 'Midnight Tech',
    primaryColor: '#090d16',
    secondaryColor: '#2563eb',
    accentBg: '#f1f5f9',
    badgeBg: '#0f172a',
    badgeText: '#f8fafc',
    borderColor: '#334155',
    fontHeading: 'Outfit, system-ui, sans-serif',
  },
  crimson: {
    id: 'crimson',
    name: 'High-Stakes Crimson',
    primaryColor: '#881337',
    secondaryColor: '#e11d48',
    accentBg: '#fff1f2',
    badgeBg: '#ffe4e6',
    badgeText: '#9f1239',
    borderColor: '#fecdd3',
    fontHeading: 'Inter, system-ui, sans-serif',
  },
};

export const SAMPLE_PROMPTS = [
  {
    id: 'bakery-ecommerce',
    title: '🥐 Local Bakery E-Commerce',
    summary: 'Local artisan bakery wanting online ordering, pickup scheduling & automated invoices',
    prompt: `Building a modern online ordering and e-commerce website for "Golden Crust Artisan Bakery".
They need a menu showcase, local pickup time-slot selector, custom cake builder, Stripe payment integration, and automatic SMS order confirmation.
Timeline is 3 weeks. Budget is $2,800.
Deliverables: Responsive Next.js web app, Stripe checkout, admin dashboard for bakery staff, email & Twilio SMS receipts, SEO optimization.`,
    clientName: 'Golden Crust Artisan Bakery',
    budget: '$2,800',
    timeline: '3 Weeks'
  },
  {
    id: 'b2b-saas-mvp',
    title: '🚀 B2B SaaS MVP Development',
    summary: 'Custom analytics dashboard with multi-tenant auth & Stripe subscriptions',
    prompt: `We are developing an MVP for "PulseMetrics", a B2B analytics platform for Shopify store owners.
They need user authentication (OAuth & Magic Links), PostgreSQL + Supabase backend, Stripe recurring billing ($29/$79 tiers), and 4 core interactive metric widgets (LTV, CAC, Cohort Retention, Refund rate).
Timeline is 5 weeks. Total budget is $6,500.
Phases: Architecture & DB schema, API integrations, Dashboard UI & Charts, Payment gating & Beta launch.`,
    clientName: 'PulseMetrics Inc.',
    budget: '$6,500',
    timeline: '5 Weeks'
  },
  {
    id: 'ai-customer-agent',
    title: '🤖 Enterprise AI Support Agent',
    summary: 'RAG-powered conversational AI bot integrated with Zendesk & Notion knowledge base',
    prompt: `Implementation of an intelligent customer support chatbot for "OmniFlow Logistics".
The bot will index their Notion documentation and PDF manuals using vector embeddings (Pinecone) to answer 80% of tier-1 support queries, with automatic ticket escalation to Zendesk.
Includes 10 days of fine-tuning, analytics dashboard, and staff training.
Timeline: 4 weeks. Budget: $4,500.`,
    clientName: 'OmniFlow Logistics',
    budget: '$4,500',
    timeline: '4 Weeks'
  },
  {
    id: 'brand-identity-ui',
    title: '🎨 Brand Identity & Design System',
    summary: 'Full rebrand, logo system, typography guidelines, and Figma component kit',
    prompt: `Complete rebrand and UI design system for "Apex Financial Advisory".
Scope includes: Brand strategy workshop, new logo suite (primary, horizontal, monochrome mark), color hierarchy, typography rules, social media brand kit, and 45+ reusable Figma UI components with design tokens.
Timeline: 2.5 weeks. Budget: $3,200. Includes 3 rounds of iterative revisions.`,
    clientName: 'Apex Financial Advisory',
    budget: '$3,200',
    timeline: '2.5 Weeks'
  }
];
