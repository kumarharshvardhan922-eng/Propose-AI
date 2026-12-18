import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { escapeHtml, isAllowedPuppeteerUrl } from './sanitize';
import { checkRateLimit, resetInMemoryRateLimits } from './rate-limit';
import { evaluateQuota } from './quotas';
import { verifyLemonSqueezySignature, mapLemonSqueezyVariantToPlan } from './webhook';
import { DatabaseConnectionError, getOrCreateBillingUser } from '@/lib/auth/user-service';
import { localStore, localUserStore } from '@/lib/db/connect';

describe('escapeHtml & SSRF URL guard', () => {
  it('escapes <script>, onerror=, javascript:, and HTML attribute breakouts', () => {
    const xss = `<script>alert("xss")</script><img src=x onerror='alert(1)'>`;
    const escaped = escapeHtml(xss);
    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('</script>');
    expect(escaped).toContain('&lt;script&gt;');
    expect(escaped).toContain('&quot;xss&quot;');
    expect(escaped).toContain('&#039;alert(1)&#039;');

    const attrBreakout = `" onclick="javascript:alert(1)" data-x=\``;
    const escapedAttr = escapeHtml(attrBreakout);
    expect(escapedAttr).not.toContain('"');
    expect(escapedAttr).toContain('&quot;');
    expect(escapedAttr).toContain('&#96;');
  });

  it('blocks file://, localhost, metadata IPs, and unapproved origins while allowing Google Fonts and data:', () => {
    expect(isAllowedPuppeteerUrl('data:text/html,hello')).toBe(true);
    expect(isAllowedPuppeteerUrl('https://fonts.googleapis.com/css2?family=Inter')).toBe(true);
    expect(isAllowedPuppeteerUrl('https://fonts.gstatic.com/s/inter/v1.woff2')).toBe(true);

    expect(isAllowedPuppeteerUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedPuppeteerUrl('http://localhost:3000/api/proposals')).toBe(false);
    expect(isAllowedPuppeteerUrl('http://127.0.0.1:8080/admin')).toBe(false);
    expect(isAllowedPuppeteerUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isAllowedPuppeteerUrl('http://192.168.1.10/secret')).toBe(false);
    expect(isAllowedPuppeteerUrl('https://evil.example.com/steal')).toBe(false);
  });
});

describe('checkRateLimit', () => {
  beforeEach(() => {
    resetInMemoryRateLimits();
  });

  it('allows burst up to limit and blocks excess with retryAfterSeconds', async () => {
    const key = 'test:user-1';
    for (let i = 0; i < 5; i++) {
      const res = await checkRateLimit({ key, limit: 5, windowMs: 60_000 });
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(4 - i);
    }

    const blocked = await checkRateLimit({ key, limit: 5, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('fails open to in-memory limiter when Upstash fetch rejects', async () => {
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.UPSTASH_REDIS_REST_URL = 'https://mock-upstash.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'mock_token';

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network timeout'));

    try {
      const res = await checkRateLimit({ key: 'test:upstash-fallback', limit: 3, windowMs: 60_000 });
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(2);
    } finally {
      fetchSpy.mockRestore();
      if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    }
  });
});

describe('Clerk billing user sync', () => {
  it('upserts and retrieves billing user by Clerk userId in local store', async () => {
    const usersFile = path.join(process.cwd(), '.data', 'users.json');
    const tmpFile = path.join(os.tmpdir(), '.data', 'users.json');
    const existed = fs.existsSync(usersFile);
    const snapshot = existed ? fs.readFileSync(usersFile, 'utf-8') : null;

    try {
      const profile = await getOrCreateBillingUser(
        'user_clerk_test_1',
        'founder@agency.dev',
        'Founder'
      );
      expect(profile.userId).toBe('user_clerk_test_1');
      expect(profile.plan).toBe('free');
      expect(profile.quota.limit).toBe(3);

      const found = localUserStore.findById('user_clerk_test_1');
      expect(found?.email).toBe('founder@agency.dev');
      expect(new DatabaseConnectionError('test').code).toBe('DB_CONNECTION_ERROR');
    } finally {
      if (snapshot !== null) {
        fs.writeFileSync(usersFile, snapshot, 'utf-8');
      } else if (fs.existsSync(usersFile)) {
        fs.unlinkSync(usersFile);
      }
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });
});

describe('evaluateQuota', () => {
  it('enforces monthly plan limits and resets automatically on month rollover', () => {
    const futureReset = new Date(Date.now() + 86_400_000);
    const withinQuota = evaluateQuota({
      plan: 'free',
      monthlyGenerationsUsed: 2,
      quotaResetAt: futureReset,
    });
    expect(withinQuota.allowed).toBe(true);
    expect(withinQuota.remaining).toBe(1);
    expect(withinQuota.limit).toBe(3);

    const exceeded = evaluateQuota({
      plan: 'free',
      monthlyGenerationsUsed: 3,
      quotaResetAt: futureReset,
    });
    expect(exceeded.allowed).toBe(false);
    expect(exceeded.remaining).toBe(0);

    // Past reset date triggers automatic rollover to 0 used
    const pastReset = new Date(Date.now() - 60_000);
    const rolledOver = evaluateQuota({
      plan: 'starter',
      monthlyGenerationsUsed: 20,
      quotaResetAt: pastReset,
    });
    expect(rolledOver.needsReset).toBe(true);
    expect(rolledOver.effectiveUsed).toBe(0);
    expect(rolledOver.allowed).toBe(true);
    expect(rolledOver.remaining).toBe(20);
  });
});

describe('verifyLemonSqueezySignature', () => {
  it('accepts valid HMAC-SHA256 signatures and rejects tampered payloads or wrong secrets', () => {
    const secret = 'ls_test_webhook_secret_123';
    const rawBody = JSON.stringify({
      meta: { event_name: 'subscription_created', custom_data: { user_id: 'usr_1' } },
    });
    const validSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    expect(verifyLemonSqueezySignature(rawBody, validSig, secret)).toBe(true);
    expect(verifyLemonSqueezySignature(rawBody + ' ', validSig, secret)).toBe(false);
    expect(verifyLemonSqueezySignature(rawBody, 'deadbeef', secret)).toBe(false);
    expect(verifyLemonSqueezySignature(rawBody, null, secret)).toBe(false);

    expect(mapLemonSqueezyVariantToPlan('Agency Pro Monthly')).toBe('agency');
    expect(mapLemonSqueezyVariantToPlan('Scale Enterprise')).toBe('scale');
    expect(mapLemonSqueezyVariantToPlan('Starter Plan')).toBe('starter');
  });
});

describe('localStore multi-tenant ownership scoping', () => {
  it('rejects cross-user reads and deletes', () => {
    const dataFile = path.join(process.cwd(), '.data', 'proposals.json');
    const tmpFile = path.join(os.tmpdir(), '.data', 'proposals.json');
    const existedBefore = fs.existsSync(dataFile);
    const snapshot = existedBefore ? fs.readFileSync(dataFile, 'utf-8') : null;

    try {
      const created = localStore.save({
        userId: 'user_alice',
        clientName: 'Acme Corp',
        proposalTitle: 'Confidential Redesign',
        generatedJSON: { proposalTitle: 'Confidential Redesign' },
      });

      expect(localStore.getById(created._id, 'user_alice')).not.toBeNull();
      expect(localStore.getById(created._id, 'user_bob')).toBeNull();
      expect(localStore.delete(created._id, 'user_bob')).toBe(false);
      expect(localStore.delete(created._id, 'user_alice')).toBe(true);
    } finally {
      if (snapshot !== null) {
        fs.writeFileSync(dataFile, snapshot, 'utf-8');
      } else if (fs.existsSync(dataFile)) {
        fs.unlinkSync(dataFile);
      }
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });
});
