import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { findUserById } from '@/lib/auth/user-service';
import { localStore } from '@/lib/db/connect';
import { Proposal, type SectionEngagement } from '@/lib/db/models/Proposal';
import { sendProposalViewedAlert, shouldSendViewAlert } from '@/lib/notifications/alerts';
import { isPreviewBot } from '@/lib/proposals/bot-filter';
import { detectDeviceType, resolveNextViewStatus } from '@/lib/proposals/public-helpers';
import { findPublishedProposalBySlug, hasValidPinAccess } from '@/lib/proposals/public-repo';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const ViewEventSchema = z.object({
  eventType: z.enum(['open', 'engagement']),
  durationSec: z.number().min(0).max(1800).optional(),
  sectionsViewed: z
    .record(z.number().min(0).max(1800))
    .optional(),
});

const TRACKED_SECTIONS: (keyof SectionEngagement)[] = [
  'executiveSummary',
  'scope',
  'timeline',
  'pricing',
  'terms',
];

function getTopSectionLabel(engagement: SectionEngagement): string {
  let topKey: keyof SectionEngagement = 'executiveSummary';
  let topSeconds = -1;
  for (const key of TRACKED_SECTIONS) {
    const val = engagement[key] || 0;
    if (val > topSeconds) {
      topSeconds = val;
      topKey = key;
    }
  }
  const labels: Record<keyof SectionEngagement, string> = {
    executiveSummary: 'Executive Summary',
    scope: 'Scope & Deliverables',
    timeline: 'Timeline & Milestones',
    pricing: 'Investment & Pricing',
    terms: 'Terms & Conditions',
  };
  return labels[topKey];
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const ip = getClientIp(req);

  const rateLimit = await checkRateLimit({
    key: `public:view:${slug}:${ip}`,
    limit: 30,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many view events.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const rawText = await req.text();
    const json = rawText ? JSON.parse(rawText) : {};
    const parsed = ViewEventSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid view event payload.' }, { status: 400 });
    }

    const userAgent = req.headers.get('user-agent') || '';
    if (isPreviewBot(userAgent)) {
      return NextResponse.json({ ignored: true, reason: 'bot' });
    }

    const found = await findPublishedProposalBySlug(slug);
    if (!found) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const { record, isMongo } = found;
    const session = await getSession();
    if (session?.userId && session.userId === record.userId) {
      return NextResponse.json({ ignored: true, reason: 'owner' });
    }

    const unlocked = await hasValidPinAccess(slug, record.accessPinHash);
    if (!unlocked) {
      return NextResponse.json({ error: 'PIN required.' }, { status: 401 });
    }

    const now = new Date();
    const deviceType = detectDeviceType(userAgent);
    const { eventType } = parsed.data;

    if (eventType === 'open') {
      const nextViewsCount = (record.viewsCount || 0) + 1;
      const nextStatus = resolveNextViewStatus(record.status);
      const shouldAlert = shouldSendViewAlert(record.lastAlertSentAt, now);

      const newEvent = {
        viewedAt: now.toISOString(),
        deviceType,
        userAgent: userAgent.slice(0, 240),
        durationSec: 0,
        sectionsViewed: {},
      };

      const nextEvents = [newEvent, ...(record.viewEvents || [])].slice(0, 100);

      if (isMongo) {
        await Proposal.findByIdAndUpdate(record._id, {
          viewsCount: nextViewsCount,
          lastViewedAt: now,
          status: nextStatus,
          ...(shouldAlert ? { lastAlertSentAt: now } : {}),
          viewEvents: nextEvents,
        });
      } else {
        const existingLocal = localStore.getById(record._id);
        if (existingLocal) {
          localStore.save({
            ...existingLocal,
            viewsCount: nextViewsCount,
            lastViewedAt: now.toISOString(),
            status: nextStatus,
            lastAlertSentAt: shouldAlert ? now.toISOString() : existingLocal.lastAlertSentAt,
            viewEvents: nextEvents,
          });
        }
      }

      if (shouldAlert) {
        const owner = await findUserById(record.userId);
        void sendProposalViewedAlert({
          ownerEmail: owner?.email,
          clientName: record.clientName,
          proposalTitle: record.proposalTitle,
          slug: record.slug,
          viewsCount: nextViewsCount,
          deviceType,
          topSection: getTopSectionLabel(record.sectionEngagement),
        });
      }

      return NextResponse.json({ success: true, viewsCount: nextViewsCount });
    }

    // Engagement beacon
    const durationSec = Math.min(1800, Math.max(0, Math.round(parsed.data.durationSec || 0)));
    const incomingSections = parsed.data.sectionsViewed || {};
    const nextEngagement: SectionEngagement = { ...record.sectionEngagement };

    for (const key of TRACKED_SECTIONS) {
      const delta = Math.min(1800, Math.max(0, Math.round(Number(incomingSections[key]) || 0)));
      nextEngagement[key] = (nextEngagement[key] || 0) + delta;
    }

    if (isMongo) {
      await Proposal.findByIdAndUpdate(record._id, {
        sectionEngagement: nextEngagement,
        lastViewedAt: now,
      });
    } else {
      const existingLocal = localStore.getById(record._id);
      if (existingLocal) {
        localStore.save({
          ...existingLocal,
          sectionEngagement: nextEngagement,
          lastViewedAt: now.toISOString(),
        });
      }
    }

    return NextResponse.json({ success: true, durationSec });
  } catch {
    return NextResponse.json({ error: 'Failed to record view event.' }, { status: 500 });
  }
}
