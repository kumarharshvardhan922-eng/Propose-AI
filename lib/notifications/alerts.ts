import { escapeHtml } from '@/lib/security/sanitize';

const ALERT_DEBOUNCE_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Returns true on first open (lastAlertSentAt is null/undefined) or when
 * more than 30 minutes have elapsed since the previous view alert.
 */
export function shouldSendViewAlert(
  lastAlertSentAt?: Date | string | null,
  now: Date = new Date()
): boolean {
  if (!lastAlertSentAt) return true;
  const last = lastAlertSentAt instanceof Date ? lastAlertSentAt : new Date(lastAlertSentAt);
  if (Number.isNaN(last.getTime())) return true;
  return now.getTime() - last.getTime() > ALERT_DEBOUNCE_MS;
}

async function dispatchAlerts(params: {
  ownerEmail?: string | null;
  subject: string;
  htmlBody: string;
  webhookPayload: Record<string, unknown>;
  consoleSummary: string;
}): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.ALERT_FROM_EMAIL?.trim();
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL?.trim();

  let dispatched = false;

  if (resendKey && fromEmail && params.ownerEmail) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.ownerEmail],
          subject: params.subject,
          html: params.htmlBody,
        }),
      });
      if (!res.ok) {
        console.warn(`[Alerts] Resend API returned ${res.status}`);
      } else {
        dispatched = true;
      }
    } catch (err) {
      console.warn('[Alerts] Resend dispatch failed:', err instanceof Error ? err.message : 'Unknown error');
    }
  }

  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params.webhookPayload),
      });
      if (!res.ok) {
        console.warn(`[Alerts] Webhook returned ${res.status}`);
      } else {
        dispatched = true;
      }
    } catch (err) {
      console.warn('[Alerts] Webhook dispatch failed:', err instanceof Error ? err.message : 'Unknown error');
    }
  }

  if (!dispatched) {
    console.info(`[Alerts Fallback] ${params.consoleSummary}`);
  }
}

export async function sendProposalViewedAlert(input: {
  ownerEmail?: string | null;
  clientName: string;
  proposalTitle: string;
  slug: string;
  viewsCount: number;
  deviceType: string;
  topSection: string;
}): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const publicUrl = `${appUrl}/p/${input.slug}`;

  await dispatchAlerts({
    ownerEmail: input.ownerEmail,
    subject: `👀 ${input.clientName} just opened "${input.proposalTitle}"`,
    htmlBody: `
      <div style="font-family: sans-serif; line-height: 1.5; color: #1e293b;">
        <h2>Client Proposal Viewed</h2>
        <p><strong>${escapeHtml(input.clientName)}</strong> opened <strong>${escapeHtml(input.proposalTitle)}</strong>.</p>
        <ul>
          <li>Total Views: ${input.viewsCount}</li>
          <li>Device: ${escapeHtml(input.deviceType)}</li>
          <li>Top Section: ${escapeHtml(input.topSection)}</li>
        </ul>
        <p><a href="${escapeHtml(publicUrl)}">View Live Proposal</a></p>
      </div>
    `,
    webhookPayload: {
      event: 'proposal.viewed',
      clientName: input.clientName,
      proposalTitle: input.proposalTitle,
      slug: input.slug,
      viewsCount: input.viewsCount,
      deviceType: input.deviceType,
      topSection: input.topSection,
      url: publicUrl,
    },
    consoleSummary: `VIEWED | ${input.clientName} opened "${input.proposalTitle}" (views=${input.viewsCount}, device=${input.deviceType}, topSection=${input.topSection})`,
  });
}

export async function sendProposalApprovedAlert(input: {
  ownerEmail?: string | null;
  clientName: string;
  signerName: string;
  signerEmail: string;
  proposalTitle: string;
  slug: string;
  totalFormatted: string;
}): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const publicUrl = `${appUrl}/p/${input.slug}`;

  await dispatchAlerts({
    ownerEmail: input.ownerEmail,
    subject: `🎉 Proposal Approved: ${input.clientName} (${input.totalFormatted})`,
    htmlBody: `
      <div style="font-family: sans-serif; line-height: 1.5; color: #1e293b;">
        <h2>Commercial Proposal Approved</h2>
        <p><strong>${escapeHtml(input.signerName)}</strong> (${escapeHtml(input.signerEmail)}) approved <strong>${escapeHtml(input.proposalTitle)}</strong> for <strong>${escapeHtml(input.clientName)}</strong>.</p>
        <p><strong>Locked Total:</strong> ${escapeHtml(input.totalFormatted)}</p>
        <p><a href="${escapeHtml(publicUrl)}">View Approved Receipt</a></p>
      </div>
    `,
    webhookPayload: {
      event: 'proposal.approved',
      clientName: input.clientName,
      signerName: input.signerName,
      signerEmail: input.signerEmail,
      proposalTitle: input.proposalTitle,
      slug: input.slug,
      totalFormatted: input.totalFormatted,
      url: publicUrl,
    },
    consoleSummary: `APPROVED | ${input.signerName} <${input.signerEmail}> approved "${input.proposalTitle}" (${input.totalFormatted})`,
  });
}

export async function sendPasswordResetEmail(input: {
  email: string;
  resetUrl: string;
}): Promise<void> {
  await dispatchAlerts({
    ownerEmail: input.email,
    subject: 'Reset your ProposeAI password',
    htmlBody: `
      <div style="font-family: sans-serif; line-height: 1.5; color: #1e293b;">
        <h2>Password Reset Request</h2>
        <p>Click the button below to reset your password. This link expires in 15 minutes.</p>
        <p><a href="${escapeHtml(input.resetUrl)}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Reset Password</a></p>
        <p style="font-size:12px;color:#64748b;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
    webhookPayload: {
      event: 'auth.password_reset',
      email: input.email,
    },
    consoleSummary: `PASSWORD RESET | ${input.email} -> ${input.resetUrl}`,
  });
}
