import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, localUserStore } from '@/lib/db/connect';
import { User } from '@/lib/db/models/User';
import {
  mapLemonSqueezyVariantToPlan,
  verifyLemonSqueezySignature,
} from '@/lib/security/webhook';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET?.trim();
    const signature = req.headers.get('x-signature');

    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[LemonSqueezy Webhook] LEMON_SQUEEZY_WEBHOOK_SECRET is not configured.');
        return NextResponse.json(
          { error: 'Webhook secret is not configured.' },
          { status: 500 }
        );
      }
    } else {
      const isValid = verifyLemonSqueezySignature(rawBody, signature, secret);
      if (!isValid) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody);
    const eventName: string = payload.meta?.event_name || payload.event || '';
    const customData = payload.meta?.custom_data || {};
    const userId: string | undefined = customData.user_id;
    const userEmail: string | undefined =
      customData.user_email || payload.data?.attributes?.user_email;

    const variantName: string | undefined = payload.data?.attributes?.variant_name;
    const customPlan: string | undefined = customData.plan;
    const customerId: string | undefined = payload.data?.attributes?.customer_id?.toString();
    const subscriptionId: string | undefined = payload.data?.id?.toString();

    const dbStatus = await connectToDatabase();

    const isActivationEvent =
      eventName === 'subscription_created' ||
      eventName === 'subscription_updated' ||
      eventName === 'order_created';
    const isDeactivationEvent =
      eventName === 'subscription_cancelled' || eventName === 'subscription_expired';

    if (isActivationEvent || isDeactivationEvent) {
      const nextPlan = isDeactivationEvent
        ? 'free'
        : mapLemonSqueezyVariantToPlan(variantName, customPlan);

      if (dbStatus.isConnected) {
        const filter = userId
          ? { $or: [{ userId }, { clerkId: userId }] }
          : userEmail
          ? { email: userEmail.toLowerCase() }
          : null;

        if (filter) {
          await User.findOneAndUpdate(
            filter,
            {
              plan: nextPlan,
              ...(customerId ? { lemonSqueezyCustomerId: customerId } : {}),
              ...(subscriptionId ? { lemonSqueezySubscriptionId: subscriptionId } : {}),
            },
            { new: true }
          );
        }
      } else {
        const target = userId
          ? localUserStore.findById(userId)
          : userEmail
          ? localUserStore.findByEmail(userEmail)
          : null;

        if (target) {
          localUserStore.updateById(target.userId, {
            plan: nextPlan,
            ...(customerId ? { lemonSqueezyCustomerId: customerId } : {}),
            ...(subscriptionId ? { lemonSqueezySubscriptionId: subscriptionId } : {}),
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Webhook processing failed.';
    console.error('Webhook processing error:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
