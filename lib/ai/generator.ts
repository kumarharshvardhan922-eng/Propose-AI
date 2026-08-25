import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { ProposalData, ProposalSchema } from '@/lib/schema/proposal';

export interface GenerateProposalParams {
  prompt: string;
  clientName?: string;
  contractorName?: string;
  contractorContact?: string;
  tone?: 'consultative' | 'executive' | 'direct' | 'high-stakes';
  customApiKey?: string;
}

export async function generateProposalWithAI(params: GenerateProposalParams): Promise<{ data: ProposalData; source: 'openai' | 'fallback' }> {
  const apiKey = params.customApiKey || process.env.OPENAI_API_KEY;

  if (apiKey && apiKey.trim() !== '' && !apiKey.startsWith('demo_') && apiKey !== 'your_openai_api_key_here') {
    try {
      const openai = new OpenAI({ apiKey: apiKey.trim() });

      const toneInstructions = {
        consultative: 'Adopt an empathetic, problem-solving, advisory tone that builds trust and highlights collaboration.',
        executive: 'Adopt a crisp, high-level, business-impact focused tone prioritizing ROI, efficiency, and clarity.',
        direct: 'Adopt an action-oriented, precise, no-fluff tone detailing deliverables, timelines, and guarantees.',
        'high-stakes': 'Adopt a prestigious, top-tier agency tone emphasizing enterprise reliability, risk mitigation, and superior quality.'
      }[params.tone || 'executive'];

      const systemPrompt = `You are an elite B2B proposal strategist and deal closer.
Your mission is to transform messy, unformatted client notes, email fragments, or rough scopes into an ultra-professional, compelling, and deterministic business proposal.

Guidelines:
1. Always construct a complete, persuasive Executive Summary (2-3 paragraphs) detailing the client's current pain point, the proposed solution, and expected outcome.
2. Break down the scope into concrete Deliverables and explicit Exclusions to prevent scope creep.
3. Organize the timeline into logical sequential Milestones with phases and durations.
4. Calculate realistic itemized Line Items with quantities, unit rates, and totals matching or realistically estimating the requested budget.
5. Create a balanced Payment Schedule (e.g. 50% deposit upon kickoff, 30% milestone, 20% final delivery).
6. Provide solid, industry-standard Terms & Conditions (intellectual property handover upon final payment, revision cycles, client feedback SLAs).
7. Write a high-converting ROI statement highlighting why this project pays for itself.

Tone Guide: ${toneInstructions}
${params.contractorName ? `Contractor Name: ${params.contractorName}` : ''}
${params.contractorContact ? `Contractor Contact: ${params.contractorContact}` : ''}
${params.clientName ? `Client Name: ${params.clientName}` : ''}`;

      const completion = await openai.beta.chat.completions.parse({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Extract and generate a complete business proposal from these project requirements:\n\n${params.prompt}` },
        ],
        response_format: zodResponseFormat(ProposalSchema, 'proposal_response'),
        temperature: 0.3,
      });

      const parsed = completion.choices[0]?.message?.parsed;
      if (parsed) {
        // Ensure contractor defaults
        if (params.contractorName) parsed.contractorName = params.contractorName;
        if (params.contractorContact) parsed.contractorContact = params.contractorContact;
        if (params.clientName && !parsed.clientName) parsed.clientName = params.clientName;
        return { data: parsed, source: 'openai' };
      }
    } catch (error) {
      console.warn('OpenAI call failed or key invalid, gracefully falling back to deterministic generator:', error);
      // fallback proceeds below
    }
  }

  // Smart fallback generator for instant demo & offline resilience
  return {
    data: generateSmartFallbackProposal(params),
    source: 'fallback',
  };
}

function generateSmartFallbackProposal(params: GenerateProposalParams): ProposalData {
  const text = params.prompt;
  
  // Extract budget number if present
  const budgetMatch = text.match(/\$?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?|\b[0-9]+\b)\s*(?:usd|dollars|budget|\$)/i) || 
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
  const clientMatch = text.match(/(?:for|client:?|company:?)\s+["']?([A-Z][A-Za-z0-9\s&]+?)(?:["']|\.|\,|\n|who|which|needs)/i);
  if (clientMatch && !params.clientName) {
    clientName = clientMatch[1].trim();
  }

  // Detect project type
  const isEcommerce = /e-?commerce|shop|store|bakery|products|checkout|stripe/i.test(text);
  const isAI = /ai|agent|chatbot|gpt|rag|llm|embeddings/i.test(text);
  const isSaaS = /saas|mvp|analytics|dashboard|metrics|auth|subscription/i.test(text);
  const isDesign = /design|brand|logo|figma|ui|ux|identity/i.test(text);

  let proposalTitle = 'Strategic Digital Solution & Implementation';
  let overview = 'Comprehensive engineering and deployment of modern, scalable digital architecture.';
  let deliverables: string[] = [
    'Complete system architecture and technical requirements documentation',
    'Responsive user interface with seamless mobile & desktop optimization',
    'Secure database schema and backend API integration',
    'Automated testing, staging environment, and production deployment',
    'Post-launch 30-day monitoring and support warranty'
  ];

  if (isEcommerce) {
    proposalTitle = `${clientName} E-Commerce Platform & Order Management System`;
    overview = `Design, build, and deploy an automated e-commerce web platform tailored for ${clientName}, enabling seamless customer purchasing, local order scheduling, and secure payment processing.`;
    deliverables = [
      'Custom high-converting digital storefront with mobile-first UI',
      'Stripe / digital payment gateway integration with instant receipt generation',
      'Inventory & order management dashboard for staff',
      'Customer notification system (Email & SMS alerts)',
      'Search Engine Optimization (SEO) & performance tuning (< 1.5s load time)'
    ];
  } else if (isAI) {
    proposalTitle = `${clientName} Conversational AI Support & Automation System`;
    overview = `Deploy an enterprise-grade AI assistant powered by custom knowledge base embeddings (RAG) to automate Tier-1 customer inquiries and boost operational efficiency.`;
    deliverables = [
      'Custom Retrieval-Augmented Generation (RAG) pipeline over company documentation',
      'Interactive branded chat widget with desktop & mobile responsiveness',
      'Automated ticketing integration with live human escalation workflow',
      'Analytics dashboard tracking query accuracy, deflection rate, and sentiment',
      'Comprehensive staff training and prompt tuning guide'
    ];
  } else if (isSaaS) {
    proposalTitle = `${clientName} Full-Stack SaaS MVP & Subscription Engine`;
    overview = `Rapid engineering and production delivery of the ${clientName} core MVP, featuring multi-tenant architecture, interactive metrics dashboard, and automated subscription billing.`;
    deliverables = [
      'Multi-tenant authentication system (OAuth, Magic Links & RBAC)',
      'Scalable database schema with performant query caching',
      'Interactive analytics dashboard with data visualization charts',
      'Automated billing engine (Stripe / Lemon Squeezy recurring plans)',
      'Production deployment on cloud infrastructure with CI/CD pipeline'
    ];
  } else if (isDesign) {
    proposalTitle = `${clientName} Brand Identity & Modern UI Design System`;
    overview = `Comprehensive visual identity redesign and scalable Figma component system crafted to position ${clientName} as an industry leader.`;
    deliverables = [
      'Brand strategy workshop and visual moodboard synthesis',
      'Primary, secondary, and monochrome logo suites with vector assets',
      'Comprehensive Typography & Color Token hierarchy',
      'Figma UI Component Kit (40+ accessible, reusable responsive components)',
      'Brand guidelines booklet and asset export package'
    ];
  }

  // Calculate balanced line items
  const item1Rate = Math.round(totalCost * 0.25);
  const item2Rate = Math.round(totalCost * 0.45);
  const item3Rate = Math.round(totalCost * 0.20);
  const item4Rate = totalCost - (item1Rate + item2Rate + item3Rate);

  const lineItems = [
    {
      id: 'item-1',
      title: 'Discovery, UX Architecture & System Planning',
      description: 'Requirements validation, user journey mapping, wireframing, and technical specification.',
      quantity: 1,
      unitRate: item1Rate,
      total: item1Rate,
    },
    {
      id: 'item-2',
      title: 'Core Development & Engine Implementation',
      description: 'End-to-end engineering of primary functional modules, API integrations, and database schemas.',
      quantity: 1,
      unitRate: item2Rate,
      total: item2Rate,
    },
    {
      id: 'item-3',
      title: 'Quality Assurance, Security & Performance Optimization',
      description: 'Cross-browser testing, automated end-to-end checks, SSL/auth hardening, and speed optimization.',
      quantity: 1,
      unitRate: item3Rate,
      total: item3Rate,
    },
    {
      id: 'item-4',
      title: 'Production Deployment & Launch Handover',
      description: 'Domain provisioning, live environment migration, staff training walkthrough, and 30-day warranty.',
      quantity: 1,
      unitRate: item4Rate,
      total: item4Rate,
    },
  ];

  const deposit = Math.round(totalCost * 0.5);
  const finalPay = totalCost - deposit;

  return {
    proposalTitle,
    clientName,
    clientContactPerson: 'Project Lead',
    clientIndustry: isEcommerce ? 'Retail & Food' : isAI ? 'AI & Technology' : isSaaS ? 'Software / B2B' : 'Professional Services',
    contractorName: params.contractorName || 'Studio Horizon Engineering',
    contractorContact: params.contractorContact || 'hello@studiohorizon.dev',
    
    executiveSummary: `We are thrilled to present this proposal to partner with ${clientName}. In today's competitive landscape, delivering a friction-free, modern digital experience is essential to capture market share and maximize operational leverage.

This engagement is structured to deliver immediate commercial value. By combining best-in-class architectural practices with intuitive, user-centric interfaces, we will transform your current requirements into a robust, high-performing asset designed for long-term scalability.

Our team operates with complete transparency, weekly agile progress milestones, and strict adherence to agreed delivery timelines. We look forward to executing this vision and accelerating ${clientName}'s growth.`,

    projectScope: {
      overview,
      deliverables,
      exclusions: [
        'Third-party software subscription licensing fees (e.g. cloud hosting, domain registration, API token usage)',
        'Copywriting / translation services beyond core UI copy provided in wireframes',
        'Custom feature requests beyond the explicitly documented milestone deliverables'
      ]
    },

    timelineWeeks,
    milestones: [
      {
        phase: 'Phase 1: Discovery & Architecture',
        duration: `Week 1`,
        deliverables: ['System specification document', 'Interactive Figma wireframes', 'Database schema sign-off']
      },
      {
        phase: 'Phase 2: Core Engineering & Integrations',
        duration: `Week 2 - ${Math.max(2, timelineWeeks - 1)}`,
        deliverables: ['Frontend implementation', 'Backend logic & API endpoints', 'Staging deployment for client review']
      },
      {
        phase: 'Phase 3: QA, Launch & Handover',
        duration: `Week ${timelineWeeks}`,
        deliverables: ['Production environment rollout', 'DNS & SSL configuration', 'Handover documentation & admin training']
      }
    ],

    lineItems,
    
    pricingSummary: {
      subtotal: totalCost,
      discount: 0,
      tax: 0,
      totalCost,
      currency: 'USD',
      paymentSchedule: [
        {
          milestone: 'Project Kickoff & Reservation',
          percentage: 50,
          amount: deposit,
          dueUpon: 'Due upon proposal signing'
        },
        {
          milestone: 'Final Staging Sign-Off & Launch',
          percentage: 50,
          amount: finalPay,
          dueUpon: 'Due prior to production deployment & asset transfer'
        }
      ]
    },

    termsAndConditions: [
      'Intellectual Property: Full ownership and copyright of all custom source code and assets transfer to the client upon receipt of final payment.',
      'Revisions: Includes up to two (2) consolidated rounds of feedback per milestone phase without additional billing.',
      'Payment Terms: Invoices are payable within 7 business days of issue date via Bank Transfer or Stripe.',
      'Confidentiality: Both parties agree to maintain strict mutual confidentiality regarding proprietary business logic and client data.',
      'Warranty: Includes 30 days of complimentary bug-fixing and technical support following live production launch.'
    ],

    roiPitch: `By executing this project, ${clientName} will eliminate existing manual friction, elevate customer trust, and unlock measurable revenue channels. Given conservative conversion metrics, the initial investment of $${totalCost.toLocaleString()} is projected to pay for itself within the first 60-90 days of live operation.`,

    callToAction: `To initiate this project and lock in our upcoming sprint schedule, please countersign below. We are excited to build this with you.`
  };
}
