import { NextResponse } from 'next/server';
import { getAgencyProfileForUser } from '@/lib/agency/profile-service';
import { requireAuth } from '@/lib/auth/session';
import { connectToDatabase, localServiceBlockStore } from '@/lib/db/connect';
import type { SupportedCurrency } from '@/lib/db/models/AgencyProfile';
import { ServiceBlock, type ServiceBlockCategory } from '@/lib/db/models/ServiceBlock';

function getStarterBlocks(currency: SupportedCurrency): Array<{
  title: string;
  category: ServiceBlockCategory;
  description: string;
  defaultQuantity: number;
  unitPrice: number;
  currency: SupportedCurrency;
  optional: boolean;
}> {
  const isInr = currency === 'INR';
  return [
    {
      title: 'Discovery & Architecture Sprint',
      category: 'Design',
      description:
        'Stakeholder interviews, technical architecture blueprint, and interactive wireframes.',
      defaultQuantity: 1,
      unitPrice: isInr ? 25000 : 850,
      currency,
      optional: false,
    },
    {
      title: 'Core Build Milestone',
      category: 'Development',
      description:
        'Production implementation of core application modules, API integrations, and QA.',
      defaultQuantity: 1,
      unitPrice: isInr ? 75000 : 2500,
      currency,
      optional: false,
    },
    {
      title: 'Post-Launch Support Retainer',
      category: 'Retainer',
      description:
        'Monthly proactive monitoring, minor feature updates, and priority bug-fix SLA.',
      defaultQuantity: 1,
      unitPrice: isInr ? 18000 : 600,
      currency,
      optional: true,
    },
    {
      title: 'Priority Delivery Add-on',
      category: 'Other',
      description:
        'Dedicated weekend sprint allocation to compress delivery timeline by 30%.',
      defaultQuantity: 1,
      unitPrice: isInr ? 15000 : 450,
      currency,
      optional: true,
    },
  ];
}

export async function POST() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const profile = await getAgencyProfileForUser(auth.session.userId);
  const currency = profile.defaultCurrency || 'USD';
  const starters = getStarterBlocks(currency);

  const dbStatus = await connectToDatabase();
  if (dbStatus.isConnected) {
    const existing = await ServiceBlock.find({ userId: auth.session.userId }).lean();
    const existingTitles = new Set(existing.map((b) => b.title.toLowerCase()));
    const toInsert = starters.filter((s) => !existingTitles.has(s.title.toLowerCase()));

    if (toInsert.length > 0) {
      await ServiceBlock.insertMany(
        toInsert.map((item) => ({
          userId: auth.session.userId,
          ...item,
        }))
      );
    }

    const blocks = await ServiceBlock.find({ userId: auth.session.userId })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ success: true, blocks, seededCount: toInsert.length });
  }

  const existingLocal = localServiceBlockStore.listByUserId(auth.session.userId);
  const existingTitles = new Set(existingLocal.map((b) => b.title.toLowerCase()));
  let seededCount = 0;

  for (const item of starters) {
    if (!existingTitles.has(item.title.toLowerCase())) {
      localServiceBlockStore.create(auth.session.userId, item);
      seededCount += 1;
    }
  }

  const blocks = localServiceBlockStore.listByUserId(auth.session.userId);
  return NextResponse.json({ success: true, blocks, seededCount });
}
