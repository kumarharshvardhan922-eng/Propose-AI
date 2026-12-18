import { clerkClient } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { deleteAllUserData } from '@/lib/auth/user-service';

export const runtime = 'nodejs';

const DeleteAccountSchema = z.object({
  confirmation: z.literal('DELETE', {
    errorMap: () => ({ message: 'Confirmation must be exactly "DELETE".' }),
  }),
});

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = DeleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid confirmation.' },
        { status: 400 }
      );
    }

    const userId = auth.session.userId;
    await deleteAllUserData(userId);

    try {
      const client = await clerkClient();
      await client.users.deleteUser(userId);
    } catch (clerkErr) {
      console.warn(
        '[ACCOUNT_DELETE_CLERK_WARN]',
        clerkErr instanceof Error ? clerkErr.message : 'Clerk delete skipped'
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to delete account.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
