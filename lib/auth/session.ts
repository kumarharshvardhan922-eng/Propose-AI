import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getOrCreateBillingUser } from '@/lib/auth/user-service';
import type { UserPlan } from '@/lib/security/quotas';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  plan: UserPlan;
}

/**
 * Non-throwing session reader for public routes (e.g. /p/[slug] owner preview).
 */
export async function getOptionalSession(): Promise<SessionPayload | null> {
  try {
    const { userId } = await auth();
    if (!userId) return null;

    let email = '';
    let name = '';
    try {
      const user = await currentUser();
      email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || '';
      name =
        user?.fullName ||
        [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
        email;
    } catch {
      // Ignore if currentUser() is unavailable in edge/static context
    }

    return {
      userId,
      email,
      name,
      plan: 'free',
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  return getOptionalSession();
}

export type RequireAuthResult =
  | { session: SessionPayload; errorResponse: null }
  | { session: null; errorResponse: NextResponse };

export async function requireAuth(): Promise<RequireAuthResult> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return {
        session: null,
        errorResponse: NextResponse.json(
          { error: 'Unauthorized. Please sign in to continue.' },
          { status: 401 }
        ),
      };
    }

    let email = '';
    let name = '';
    try {
      const user = await currentUser();
      email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || '';
      name =
        user?.fullName ||
        [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
        email;
    } catch {
      // Proceed with userId even if Clerk profile fetch fails transiently
    }

    const billingUser = await getOrCreateBillingUser(userId, email, name);

    return {
      session: {
        userId,
        email: billingUser.email || email,
        name: billingUser.name || name,
        plan: billingUser.plan,
      },
      errorResponse: null,
    };
  } catch {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: 'Unauthorized. Please sign in to continue.' },
        { status: 401 }
      ),
    };
  }
}
