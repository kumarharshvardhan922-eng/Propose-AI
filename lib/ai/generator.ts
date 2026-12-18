import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { ProposalData, ProposalSchema } from '@/lib/schema/proposal';
import { recalculateProposalData } from '@/lib/pricing/calculate';
import { lintProposal } from '@/lib/ai/linter';

import type { AgencyProfileDTO } from '@/lib/agency/profile-service';

export interface GenerateProposalParams {
  prompt: string;
  clientName?: string;
  contractorName?: string;
  contractorContact?: string;
  tone?: 'consultative' | 'executive' | 'direct' | 'high-stakes';
  customApiKey?: string;
  agencyProfile?: AgencyProfileDTO;
}

export interface GenerationTelemetry {
  model: string;
  promptTokens: number;
  completionTokens: number;
  estimatedUsd: number;
  latencyMs: number;
  source: 'openai' | 'fallback';
}

export interface GenerateProposalResult {
  data: ProposalData;
  source: 'openai' | 'fallback';
  warnings: string[];
  telemetry: GenerationTelemetry;
}

const DEFAULT_MODEL = 'gpt-4.1-mini';
const INPUT_USD_PER_1M = 0.4;
const OUTPUT_USD_PER_1M = 1.6;

/**
 * Static, cache-friendly system prompt. Do NOT interpolate dynamic per-request
 * values here so OpenAI prompt caching remains effective across requests.
 */
export const SYSTEM_PROMPT = `You are an elite B2B proposal strategist and deal closer.
Your mission is to transform messy, unformatted client notes, email fragments, or rough scopes into an ultra-professional, compelling, and deterministic business proposal.

Guidelines:
1. Always construct a complete, persuasive Executive Summary (2-3 paragraphs) detailing the client's current pain point, the proposed solution, and expected business outcome.
2. Break down the scope into concrete Deliverables and ALWAYS generate explicit, concrete Exclusions (Out-of-Scope items) to protect the agency from scope creep.
3. Organize the timeline into logical sequential Milestones with phases and durations.
4. Provide realistic itemized Line Items with quantities and unit rates matching or realistically estimating the requested budget.
5. Create a balanced Payment Schedule whose percentages sum to 100% (e.g. 50% deposit upon kickoff, 30% milestone, 20% final delivery).
6. Provide solid, industry-standard Terms & Conditions (intellectual property handover upon final payment, revision cycles, client feedback SLAs).
7. Write a grounded ROI statement explaining how the investment creates measurable value.

Strict Grounding & Style Guardrails:
- NEVER invent past client metrics, case studies, team sizes, awards, or certifications that are not explicitly present in the user payload. Whenever a specific proof point, metric, or credential is missing, insert an explicit [VERIFY: ...] placeholder (e.g., [VERIFY: insert relevant case study metric or team size]).
- NEVER use generic AI filler words or clichés: "delve", "synergy", "cutting-edge", "transformative", "leverage", "game-changer", "seamless" (or their inflections). Use plain, concrete, specific language instead.
- Respect the requested tone from contractorContext.tone.`;

const TONE_INSTRUCTIONS: Record<NonNullable<GenerateProposalParams['tone']>, string> = {
  consultative:
    'Adopt an empathetic, problem-solving, advisory tone that builds trust and highlights collaboration.',
  executive:
    'Adopt a crisp, high-level, business-impact focused tone prioritizing ROI, efficiency, and clarity.',
  direct:
    'Adopt an action-oriented, precise, no-fluff tone detailing deliverables, timelines, and guarantees.',
  'high-stakes':
    'Adopt a prestigious, top-tier agency tone emphasizing enterprise reliability, risk mitigation, and superior quality.',
};

function estimateUsdCost(promptTokens: number, completionTokens: number): number {
  const inputCost = (promptTokens / 1_000_000) * INPUT_USD_PER_1M;
  const outputCost = (completionTokens / 1_000_000) * OUTPUT_USD_PER_1M;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

function applyAgencyDefaults(
  proposal: ProposalData,
  agencyProfile?: AgencyProfileDTO
): ProposalData {
  if (!agencyProfile || !agencyProfile.isConfigured) {
    return proposal;
  }

  const next: ProposalData = {
    ...proposal,
    contractorName: proposal.contractorName || agencyProfile.agencyName,
    contractorContact:
      proposal.contractorContact ||
      agencyProfile.contactEmail ||
      agencyProfile.contactPhone ||
      'hello@studio.dev',
    projectScope: {
      ...proposal.projectScope,
      exclusions:
        agencyProfile.defaultExclusions.length > 0
          ? Array.from(
              new Set([
                ...agencyProfile.defaultExclusions,
                ...(proposal.projectScope?.exclusions || []),
              ])
            )
          : proposal.projectScope?.exclusions || [],
    },
    termsAndConditions:
      agencyProfile.defaultTerms.length > 0
        ? agencyProfile.defaultTerms
        : proposal.termsAndConditions,
    pricingSummary: {
      ...proposal.pricingSummary,
      currency: agencyProfile.defaultCurrency || proposal.pricingSummary.currency,
      taxRatePercent:
        typeof agencyProfile.defaultTaxRate === 'number'
          ? agencyProfile.defaultTaxRate
          : proposal.pricingSummary.taxRatePercent,
      taxLabel: agencyProfile.defaultTaxLabel || proposal.pricingSummary.taxLabel,
    },
  };

  return next;
}

export async function generateProposalWithAI(
  params: GenerateProposalParams
): Promise<GenerateProposalResult> {
  const startedAt = Date.now();
  const configuredModel = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const apiKey = params.customApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();
  const agency = params.agencyProfile;

  if (
    apiKey &&
    apiKey !== '' &&
    !apiKey.startsWith('demo_') &&
    apiKey !== 'your_openai_api_key_here'
  ) {
    try {
      const openai = new OpenAI({ apiKey });

      const userPayload = {
        contractorContext: {
          contractorName:
            params.contractorName ||
            (agency?.isConfigured ? agency.agencyName : 'Digital Solutions Studio'),
          contractorContact:
            params.contractorContact ||
            (agency?.isConfigured ? agency.contactEmail : 'contact@studio.dev'),
          tone: params.tone || 'executive',
          toneGuide: TONE_INSTRUCTIONS[params.tone || 'executive'],
        },
        agencyContext: agency?.isConfigured
          ? {
              agencyName: agency.agencyName,
              positioningSummary: agency.positioningSummary,
              currency: agency.defaultCurrency,
              caseStudies: agency.caseStudies,
            }
          : undefined,
        clientBrief: {
          clientName: params.clientName || undefined,
          rawNotes: params.prompt,
        },
      };

      const completion = await openai.beta.chat.completions.parse({
        model: configuredModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Generate a complete structured business proposal from the following JSON payload:\n\n${JSON.stringify(
              userPayload,
              null,
              2
            )}`,
          },
        ],
        response_format: zodResponseFormat(ProposalSchema, 'proposal_response'),
        temperature: 0.3,
        max_completion_tokens: 4096,
      });

      const parsed = completion.choices[0]?.message?.parsed;
      if (parsed) {
        if (params.contractorName) parsed.contractorName = params.contractorName;
        if (params.contractorContact) parsed.contractorContact = params.contractorContact;
        if (params.clientName && !parsed.clientName) parsed.clientName = params.clientName;

        const withAgency = applyAgencyDefaults(parsed, agency);
        const normalizedData = recalculateProposalData(withAgency);
        const { warnings } = lintProposal(normalizedData);

        const promptTokens = completion.usage?.prompt_tokens ?? 0;
        const completionTokens = completion.usage?.completion_tokens ?? 0;
        const telemetry: GenerationTelemetry = {
          model: completion.model || configuredModel,
          promptTokens,
          completionTokens,
          estimatedUsd: estimateUsdCost(promptTokens, completionTokens),
          latencyMs: Date.now() - startedAt,
          source: 'openai',
        };

        console.info('[AI Telemetry]', JSON.stringify(telemetry));

        return {
          data: normalizedData,
          source: 'openai',
          warnings,
          telemetry,
        };
      }
    } catch (error) {
      // Never log customApiKey or raw request headers
      const safeMessage = error instanceof Error ? error.message : 'Unknown OpenAI error';
      console.warn(
        `OpenAI call failed (${safeMessage}), gracefully falling back to deterministic generator.`
      );
    }
  }

  // Smart fallback generator for instant demo & offline resilience
  const fallbackRaw = applyAgencyDefaults(generateSmartFallbackProposal(params), agency);
  const normalizedFallback = recalculateProposalData(fallbackRaw);
  const { warnings } = lintProposal(normalizedFallback);

  const telemetry: GenerationTelemetry = {
    model: 'deterministic-fallback',
    promptTokens: 0,
    completionTokens: 0,
    estimatedUsd: 0,
    latencyMs: Date.now() - startedAt,
    source: 'fallback',
  };

  console.info('[AI Telemetry]', JSON.stringify(telemetry));

  return {
    data: normalizedFallback,
    source: 'fallback',
    warnings,
    telemetry,
  };
}

function generateSmartFallbackProposal(params: GenerateProposalParams): ProposalData {
  const text = params.prompt;

  // Extract budget number if present
  const budgetMatch =
    text.match(/\$?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?|\b[0-9]+\b)\s*(?:usd|dollars|budget|\$)/i) ||
    text.match(/budget\s*(?:is|of|:)?\s*\$?([0-9,]+)/i);
  let totalCost = 3500;
  if (budgetMatch) {
    const raw = budgetMatch[1].replace(/,/g, '');
    const num = parseFloat(raw);
    if (!isNaN(num) && num > 100) totalCost = num;
  }

  // Extract weeks
  const weeksMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:weeks?|wks?)/i);
  const timelineWeeks = weeksMatch ? Math.max(1, Math.round(parseFloat(weeksMatch[1]))) : 4;

  // Extract client name
  let clientName = params.clientName || 'Valued Client';
  const clientMatch = text.match(
    /(?:for|client:?|company:?)\s+["']?([A-Z][A-Za-z0-9\s&]+?)(?:["']|\.|\,|\n|who|which|needs)/i
  );
  if (clientMatch && !params.clientName) {
    clientName = clientMatch[1].trim();
  }

  // Detect project type
  const isEcommerce = /e-?commerce|shop|store|bakery|products|checkout|stripe/i.test(text);
  const isAI = /ai|agent|chatbot|gpt|rag|llm|embeddings/i.test(text);
  const isSaaS = /saas|mvp|analytics|dashboard|metrics|auth|subscription/i.test(text);
  const isDesign = /design|brand|logo|figma|ui|ux|identity/i.test(text);

  let proposalTitle = 'Strategic Digital Solution & Implementation';
  let overview =
    'Comprehensive engineering and deployment of modern, scalable digital architecture.';
  let deliverables: string[] = [
    'Complete system architecture and technical requirements documentation',
    'Responsive user interface optimized across mobile and desktop viewports',
    'Secure database schema and backend API integration',
    'Automated testing, staging environment, and production deployment',
    'Post-launch 30-day monitoring and support warranty',
  ];

  if (isEcommerce) {
    proposalTitle = `${clientName} E-Commerce Platform & Order Management System`;
    overview = `Design, build, and deploy an automated e-commerce web platform tailored for ${clientName}, enabling straightforward customer purchasing, local order scheduling, and secure payment processing.`;
    deliverables = [
      'Custom digital storefront with mobile-first UI',
      'Stripe / digital payment gateway integration with instant receipt generation',
      'Inventory & order management dashboard for staff',
      'Customer notification system (Email & SMS alerts)',
      'Search Engine Optimization (SEO) & performance tuning (< 1.5s load time)',
    ];
  } else if (isAI) {
    proposalTitle = `${clientName} Conversational AI Support & Automation System`;
    overview = `Deploy a production-ready AI assistant powered by custom knowledge base embeddings (RAG) to automate Tier-1 customer inquiries and improve response times.`;
    deliverables = [
      'Custom Retrieval-Augmented Generation (RAG) pipeline over company documentation',
      'Interactive branded chat widget with desktop & mobile responsiveness',
      'Automated ticketing integration with live human escalation workflow',
      'Analytics dashboard tracking query accuracy, deflection rate, and sentiment',
      'Comprehensive staff training and prompt tuning guide',
    ];
  } else if (isSaaS) {
    proposalTitle = `${clientName} Full-Stack SaaS MVP & Subscription Engine`;
    overview = `Rapid engineering and production delivery of the ${clientName} core MVP, featuring multi-tenant architecture, interactive metrics dashboard, and automated subscription billing.`;
    deliverables = [
      'Multi-tenant authentication system (OAuth, Magic Links & RBAC)',
      'Scalable database schema with performant query caching',
      'Interactive analytics dashboard with data visualization charts',
      'Automated billing engine (Stripe / Lemon Squeezy recurring plans)',
      'Production deployment on cloud infrastructure with CI/CD pipeline',
    ];
  } else if (isDesign) {
    proposalTitle = `${clientName} Brand Identity & Modern UI Design System`;
    overview = `Comprehensive visual identity redesign and scalable Figma component system crafted to position ${clientName} clearly in its market.`;
    deliverables = [
      'Brand strategy workshop and visual moodboard synthesis',
      'Primary, secondary, and monochrome logo suites with vector assets',
      'Comprehensive Typography & Color Token hierarchy',
      'Figma UI Component Kit (40+ accessible, reusable responsive components)',
      'Brand guidelines booklet and asset export package',
    ];
  }

  // Calculate balanced line items
  const item1Rate = Math.round(totalCost * 0.25);
  const item2Rate = Math.round(totalCost * 0.45);
  const item3Rate = Math.round(totalCost * 0.2);
  const item4Rate = totalCost - (item1Rate + item2Rate + item3Rate);

  const lineItems = [
    {
      id: 'item-1',
      title: 'Discovery, UX Architecture & System Planning',
      description:
        'Requirements validation, user journey mapping, wireframing, and technical specification.',
      quantity: 1,
      unitRate: item1Rate,
      total: item1Rate,
      optional: false,
      selected: true,
    },
    {
      id: 'item-2',
      title: 'Core Development & Engine Implementation',
      description:
        'End-to-end engineering of primary functional modules, API integrations, and database schemas.',
      quantity: 1,
      unitRate: item2Rate,
      total: item2Rate,
      optional: false,
      selected: true,
    },
    {
      id: 'item-3',
      title: 'Quality Assurance, Security & Performance Optimization',
      description:
        'Cross-browser testing, automated end-to-end checks, SSL/auth hardening, and speed optimization.',
      quantity: 1,
      unitRate: item3Rate,
      total: item3Rate,
      optional: false,
      selected: true,
    },
    {
      id: 'item-4',
      title: 'Production Deployment & Launch Handover',
      description:
        'Domain provisioning, live environment migration, staff training walkthrough, and 30-day warranty.',
      quantity: 1,
      unitRate: item4Rate,
      total: item4Rate,
      optional: false,
      selected: true,
    },
  ];

  const deposit = Math.round(totalCost * 0.5);
  const finalPay = totalCost - deposit;

  return {
    proposalTitle,
    clientName,
    clientContactPerson: 'Project Lead',
    clientIndustry: isEcommerce
      ? 'Retail & Food'
      : isAI
      ? 'AI & Technology'
      : isSaaS
      ? 'Software / B2B'
      : 'Professional Services',
    contractorName: params.contractorName || 'Studio Horizon Engineering',
    contractorContact: params.contractorContact || 'hello@studiohorizon.dev',

    executiveSummary: `We are pleased to present this proposal to partner with ${clientName}. Delivering a reliable, friction-free digital experience is essential to converting customer demand and reducing manual operational overhead.

This engagement is structured to deliver measurable commercial value. By combining proven architectural practices with clear, user-centric interfaces, we will turn your current requirements into a maintainable, production-ready system built for long-term growth.

Our team operates with full transparency, weekly progress milestones, and strict adherence to agreed delivery timelines. We look forward to executing this scope with ${clientName}.`,

    projectScope: {
      overview,
      deliverables,
      exclusions: [
        'Third-party software subscription licensing fees (e.g. cloud hosting, domain registration, API token usage)',
        'Copywriting / translation services beyond core UI copy provided in wireframes',
        'Custom feature requests beyond the explicitly documented milestone deliverables',
      ],
    },

    timelineWeeks,
    milestones: [
      {
        phase: 'Phase 1: Discovery & Architecture',
        duration: `Week 1`,
        deliverables: [
          'System specification document',
          'Interactive Figma wireframes',
          'Database schema sign-off',
        ],
      },
      {
        phase: 'Phase 2: Core Engineering & Integrations',
        duration: `Week 2 - ${Math.max(2, timelineWeeks - 1)}`,
        deliverables: [
          'Frontend implementation',
          'Backend logic & API endpoints',
          'Staging deployment for client review',
        ],
      },
      {
        phase: 'Phase 3: QA, Launch & Handover',
        duration: `Week ${timelineWeeks}`,
        deliverables: [
          'Production environment rollout',
          'DNS & SSL configuration',
          'Handover documentation & admin training',
        ],
      },
    ],

    lineItems,

    pricingSummary: {
      subtotal: totalCost,
      discount: 0,
      tax: 0,
      taxRatePercent: 0,
      taxLabel: 'Tax',
      taxAmount: 0,
      totalCost,
      currency: 'USD',
      paymentSchedule: [
        {
          milestone: 'Project Kickoff & Reservation',
          percentage: 50,
          amount: deposit,
          dueUpon: 'Due upon proposal signing',
        },
        {
          milestone: 'Final Staging Sign-Off & Launch',
          percentage: 50,
          amount: finalPay,
          dueUpon: 'Due prior to production deployment & asset transfer',
        },
      ],
    },

    termsAndConditions: [
      'Intellectual Property: Full ownership and copyright of all custom source code and assets transfer to the client upon receipt of final payment.',
      'Revisions: Includes up to two (2) consolidated rounds of feedback per milestone phase without additional billing.',
      'Payment Terms: Invoices are payable within 7 business days of issue date via Bank Transfer or Stripe.',
      'Confidentiality: Both parties agree to maintain strict mutual confidentiality regarding proprietary business logic and client data.',
      'Warranty: Includes 30 days of complimentary bug-fixing and technical support following live production launch.',
    ],

    roiPitch: `By executing this project, ${clientName} will eliminate existing manual friction, improve customer trust, and unlock measurable revenue channels. [VERIFY: confirm expected conversion lift or operational hours saved with client before sending].`,

    callToAction: `To initiate this project and lock in our upcoming sprint schedule, please countersign below. We are excited to build this with you.`,
  };
}
