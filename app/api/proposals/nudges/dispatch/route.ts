import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { findUserById } from '@/lib/auth/user-service';
import { connectToDatabase, localStore } from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';
import { sendProposalViewedAlert } from '@/lib/notifications/alerts';
import { getTopSectionName, identifyFollowUpNudges } from '@/lib/proposals/pipeline';

const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get('authorization');
  const isCronAuthorized =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  const session = isCronAuthorized ? null : await getSession();
  if (!isCronAuthorized && !session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const dbStatus = await connectToDatabase();

  let candidates: any[] = [];
  if (dbStatus.isConnected) {
    const query = session ? { userId: session.userId, status: 'viewed' } : { status: 'viewed' };
    candidates = await Proposal.find(query).lean();
  } else {
    candidates = localStore.getAll(session?.userId);
  }

  const eligible = identifyFollowUpNudges(candidates, now).filter((p) => {
    if (!p.lastNudgeSentAt) return true;
    const lastNudgeMs = new Date(p.lastNudgeSentAt).getTime();
    return Number.isNaN(lastNudgeMs) || now.getTime() - lastNudgeMs >= SEVENTY_TWO_HOURS_MS;
  });

  let nudgesSent = 0;

  for (const prop of eligible) {
    const owner = await findUserById(String(prop.userId));
    await sendProposalViewedAlert({
      ownerEmail: owner?.email,
      clientName: prop.clientName,
      proposalTitle: `[Follow-Up Nudge] ${prop.proposalTitle}`,
      slug: prop.slug,
      viewsCount: prop.viewsCount || 0,
      deviceType: 'follow-up',
      topSection: getTopSectionName(prop.sectionEngagement),
    });

    if (dbStatus.isConnected) {
      await Proposal.findByIdAndUpdate(prop._id, { lastNudgeSentAt: now });
    } else {
      const local = localStore.getById(String(prop._id));
      if (local) {
        localStore.save({
          ...local,
          lastNudgeSentAt: now.toISOString(),
        });
      }
    }
    nudgesSent += 1;
  }

  return NextResponse.json({
    success: true,
    checked: candidates.length,
    nudgesSent,
  });
}
