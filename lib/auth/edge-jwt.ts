import { jwtVerify } from 'jose';
import type { UserPlan } from '@/lib/security/quotas';

export const SESSION_COOKIE_NAME = 'propose_ai_session';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  plan: UserPlan;
}

let warnedMissingSecret = false;

export function getAuthSecretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim().replace(/^["']|["']$/g, '').trim();
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      '[Auth] AUTH_SECRET is not set; using development fallback secret. Set AUTH_SECRET in production.'
    );
  }

  return new TextEncoder().encode('propose-ai-local-dev-secret-key-2026');
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey(), {
      algorithms: ['HS256'],
    });

    if (!payload.sub || typeof payload.email !== 'string') {
      return null;
    }

    return {
      userId: payload.sub,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : payload.email,
      plan: (payload.plan as UserPlan) || 'free',
    };
  } catch {
    return null;
  }
}
