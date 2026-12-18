import { describe, it, expect } from 'vitest';
import {
  isPrivateOrReservedIp,
  parseHtmlMetadata,
  validatePublicHttpUrl,
} from './autofill';

describe('Agency website autofill SSRF guard', () => {
  it('rejects localhost, private IPs, metadata IPs, and non-http protocols', () => {
    expect(() => validatePublicHttpUrl('http://localhost:3000')).toThrow();
    expect(() => validatePublicHttpUrl('http://127.0.0.1/admin')).toThrow();
    expect(() => validatePublicHttpUrl('http://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => validatePublicHttpUrl('http://10.0.0.5/internal')).toThrow();
    expect(() => validatePublicHttpUrl('http://192.168.1.1/router')).toThrow();
    expect(() => validatePublicHttpUrl('file:///etc/passwd')).toThrow();

    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('accepts valid public https:// URLs', () => {
    const parsed = validatePublicHttpUrl('https://studiohorizon.dev/about');
    expect(parsed.hostname).toBe('studiohorizon.dev');
    expect(parsed.protocol).toBe('https:');
  });
});

describe('parseHtmlMetadata', () => {
  it('extracts title, description, theme color, and resolves relative favicon paths', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Acme Digital | B2B Product Studio</title>
          <meta name="description" content="We build fast SaaS products." />
          <meta name="theme-color" content="#4338ca" />
          <link rel="icon" href="/assets/favicon.png" />
        </head>
        <body></body>
      </html>
    `;

    const meta = parseHtmlMetadata(html, 'https://acmedigital.io/services');
    expect(meta.agencyName).toBe('Acme Digital');
    expect(meta.positioningSummary).toBe('We build fast SaaS products.');
    expect(meta.brandColor).toBe('#4338ca');
    expect(meta.logoUrl).toBe('https://acmedigital.io/assets/favicon.png');
  });
});
