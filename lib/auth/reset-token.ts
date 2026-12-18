import { SignJWT, jwtVerify } from 'jose';
import { getAuthSecretKey } from '@/lib/auth/edge-jwt';

const RESET_TTL_SECONDS = 15 * 60; // 15 minutes

export interface PasswordResetPayload {
  userId: string;
  pwdPrefix: string;
}

export async function signPasswordResetToken(input: {
  userId: string;
  passwordHash: string;
}): Promise<string> {
  return new SignJWT({
    purpose: 'password_reset',
    pwdPrefix: input.passwordHash.slice(0, 12),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(input.userId)
    .setIssuedAt()
    .setExpirationTime(`${RESET_TTL_SECONDS}s`)
    .sign(getAuthSecretKey());
}

export async function verifyPasswordResetToken(
  token: string
): Promise<PasswordResetPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      payload.purpose !== 'password_reset' ||
      !payload.sub ||
      typeof payload.pwdPrefix !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      pwdPrefix: payload.pwdPrefix,
    };
  } catch {
    return null;
  }
}
