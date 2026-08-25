import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectToDatabase } from '@/lib/db/connect';
import { User } from '@/lib/db/models/User';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
    const signature = req.headers.get('x-signature');

    // If webhook secret configured, verify HMAC signature
    if (secret && signature) {
      const hmac = crypto.createHmac('sha256', secret);
      const digest = Buffer.from(hmac.update(rawBody).digest('hex'), 'utf8');
      const signatureBuffer = Buffer.from(signature, 'utf8');

      if (!crypto.timingSafeEqual(digest, signatureBuffer)) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody);
    const eventName = payload.meta?.event_name || payload.event;
    const customData = payload.meta?.custom_data || {};
    const userEmail = customData.user_email || payload.data?.attributes?.user_email;

    console.log(`[LemonSqueezy Webhook] Event: ${eventName}, User: ${userEmail}`);

    if (userEmail) {
      const dbStatus = await connectToDatabase();
      if (dbStatus.isConnected) {
        if (eventName === 'subscription_created' || eventName === 'order_created') {
          await User.findOneAndUpdate(
            { email: userEmail },
            {
              subscriptionTier: 'pro',
              lemonSqueezyCustomerId: payload.data?.attributes?.customer_id?.toString(),
              lemonSqueezySubscriptionId: payload.data?.id?.toString(),
            },
            { upsert: true, new: true }
          );
        } else if (eventName === 'subscription_cancelled' || eventName === 'subscription_expired') {
          await User.findOneAndUpdate(
            { email: userEmail },
            { subscriptionTier: 'free' }
          );
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
