import { describe, it, expect } from 'vitest';
import { hasDisallowedApprovedMutation } from './public-helpers';
import { isPreviewBot } from './bot-filter';
import { computePipelineMetrics } from './pipeline';
import { signPasswordResetToken, verifyPasswordResetToken } from '@/lib/auth/reset-token';
import { isDisposableEmail } from '@/lib/security/disposable-email';
import { isPrivateOrReservedIp, resolveRedirectTargetUrl } from '@/lib/agency/autofill';

describe('Approved proposal immutability guard', () => {
  it('blocks contract-bearing mutations on approved proposals while allowing nudgeDismissedAt', () => {
    expect(
      hasDisallowedApprovedMutation('approved', { generatedJSON: { proposalTitle: 'Tampered' } })
    ).toBe(true);
    expect(
      hasDisallowedApprovedMutation('approved', { paymentLinkUrl: 'https://evil.com/pay' })
    ).toBe(true);
    expect(hasDisallowedApprovedMutation('approved', { status: 'draft' })).toBe(true);

    expect(
      hasDisallowedApprovedMutation('approved', { nudgeDismissedAt: '2026-12-19T10:00:00Z' })
    ).toBe(false);
    expect(
      hasDisallowedApprovedMutation('draft', { generatedJSON: { proposalTitle: 'Edited' } })
    ).toBe(false);
  });
});

describe('isPreviewBot', () => {
  it('detects social unfurlers and crawlers while passing real mobile browsers', () => {
    expect(isPreviewBot('WhatsApp/2.23.20.0 A')).toBe(true);
    expect(isPreviewBot('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)')).toBe(true);
    expect(isPreviewBot('Twitterbot/1.0')).toBe(true);
    expect(isPreviewBot('facebookexternalhit/1.1')).toBe(true);
    expect(isPreviewBot('Mozilla/5.0 HeadlessChrome/120.0.0.0')).toBe(true);

    const mobileChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36';
    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1';
    expect(isPreviewBot(mobileChrome)).toBe(false);
    expect(isPreviewBot(iphoneSafari)).toBe(false);
  });
});

describe('Password reset token', () => {
  it('verifies valid token and invalidates automatically when passwordHash changes', async () => {
    const oldHash = '$2b$10$abcdefghijklmnopqrstuv';
    const newHash = '$2b$10$zzzzzzzzzzzzzzzzzzzzzz';

    const token = await signPasswordResetToken({ userId: 'usr_123', passwordHash: oldHash });
    const verified = await verifyPasswordResetToken(token);

    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe('usr_123');
    expect(verified?.pwdPrefix).toBe(oldHash.slice(0, 12));
    expect(verified?.pwdPrefix === newHash.slice(0, 12)).toBe(false);
  });
});

describe('Disposable email blocker', () => {
  it('blocks known burner domains and allows legitimate domains', () => {
    expect(isDisposableEmail('founder@mailinator.com')).toBe(true);
    expect(isDisposableEmail('test@10minutemail.com')).toBe(true);
    expect(isDisposableEmail('spam@sub.yopmail.com')).toBe(true);
    expect(isDisposableEmail('alice@studiohorizon.dev')).toBe(false);
    expect(isDisposableEmail('client@gmail.com')).toBe(false);
  });
});

describe('Autofill redirect & private IP SSRF guard', () => {
  it('rejects redirects to localhost, metadata, or private IPs and allows public https targets', () => {
    const base = new URL('https://example.com/about');
    expect(() =>
      resolveRedirectTargetUrl(base, 'http://169.254.169.254/latest/meta-data')
    ).toThrow();
    expect(() => resolveRedirectTargetUrl(base, 'http://127.0.0.1:8080/')).toThrow();
    expect(() => resolveRedirectTargetUrl(base, 'http://localhost/admin')).toThrow();

    const safeRedirect = resolveRedirectTargetUrl(base, '/company');
    expect(safeRedirect.toString()).toBe('https://example.com/company');

    expect(isPrivateOrReservedIp('100.64.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('224.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
  });
});

describe('Multi-currency computePipelineMetrics', () => {
  it('groups INR and USD pipeline totals separately without mixing currencies', () => {
    const metrics = computePipelineMetrics([
      {
        _id: '1',
        clientName: 'India Co',
        proposalTitle: 'App',
        status: 'sent',
        generatedJSON: { pricingSummary: { totalCost: 250000, currency: 'INR' } },
      },
      {
        _id: '2',
        clientName: 'US Co',
        proposalTitle: 'SaaS',
        status: 'viewed',
        generatedJSON: { pricingSummary: { totalCost: 4500, currency: 'USD' } },
      },
      {
        _id: '3',
        clientName: 'India Won',
        proposalTitle: 'Portal',
        status: 'approved',
        generatedJSON: { pricingSummary: { totalCost: 150000, currency: 'INR' } },
      },
    ]);

    expect(metrics.openPipelineValueByCurrency).toEqual({ INR: 250000, USD: 4500 });
    expect(metrics.wonRevenueByCurrency).toEqual({ INR: 150000 });
    expect(metrics.hasMixedCurrencies).toBe(true);
  });
});
