import dns from 'dns/promises';
import net from 'net';

const FETCH_TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 512 * 1024; // 512KB

export interface WebsiteAutofillResult {
  agencyName: string;
  positioningSummary: string;
  logoUrl: string;
  brandColor: string;
}

/**
 * Checks if an IPv4 or IPv6 address belongs to loopback, private, link-local,
 * or metadata ranges.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');

  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1' || normalized === '::') {
    return true;
  }

  // Handle IPv4-mapped IPv6 like ::ffff:127.0.0.1
  const v4MappedMatch = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  const ipv4Candidate = v4MappedMatch ? v4MappedMatch[1] : normalized;

  if (net.isIPv4(ipv4Candidate)) {
    const parts = ipv4Candidate.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // Multicast (224.0.0.0/4) & Reserved (240.0.0.0/4)
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // fc00::/7
    if (normalized.startsWith('ff')) return true; // ff00::/8 multicast
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    return false;
  }

  return false;
}

/**
 * Validates that a URL is strictly http/https and does not target localhost
 * or private/reserved IP addresses.
 */
export function validatePublicHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid website URL (e.g. https://youragency.com).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Localhost and internal hostnames are not allowed.');
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error('Private or reserved IP addresses are not allowed.');
  }

  return parsed;
}

async function assertHostnameResolvesPublic(hostname: string): Promise<void> {
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private or reserved IP addresses are not allowed.');
    }
    return;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve website hostname.');
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Website resolves to a private or reserved IP address.');
    }
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .trim();
}

function extractMetaContent(html: string, attrName: 'name' | 'property', attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*>`,
    'i'
  );
  const m1 = html.match(re1);
  if (m1?.[1]) return decodeHtmlEntities(m1[1]);

  const re2 = new RegExp(
    `<meta[^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`,
    'i'
  );
  const m2 = html.match(re2);
  if (m2?.[1]) return decodeHtmlEntities(m2[1]);

  return '';
}

function extractIconHref(html: string): string {
  const re1 = /<link[^>]*\brel\s*=\s*["'][^"']*icon[^"']*["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/i;
  const m1 = html.match(re1);
  if (m1?.[1]) return m1[1].trim();

  const re2 = /<link[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i;
  const m2 = html.match(re2);
  if (m2?.[1]) return m2[1].trim();

  return '';
}

/**
 * Pure HTML metadata parser extracting agency name, summary, logo/favicon, and brand color.
 */
export function parseHtmlMetadata(html: string, baseUrl: string): WebsiteAutofillResult {
  const origin = new URL(baseUrl).origin;

  const ogSiteName = extractMetaContent(html, 'property', 'og:site_name');
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ')) : '';
  const cleanedTitle = rawTitle.split(/\s+[|\-–—]\s+/)[0]?.trim() || rawTitle;

  const agencyName = ogSiteName || cleanedTitle || new URL(baseUrl).hostname.replace(/^www\./, '');

  const ogDescription = extractMetaContent(html, 'property', 'og:description');
  const metaDescription = extractMetaContent(html, 'name', 'description');
  const positioningSummary = ogDescription || metaDescription || '';

  const themeColorRaw = extractMetaContent(html, 'name', 'theme-color');
  const brandColor = /^#[0-9a-f]{3,8}$/i.test(themeColorRaw) ? themeColorRaw : '#1e293b';

  const ogImage = extractMetaContent(html, 'property', 'og:image');
  const iconHref = extractIconHref(html);
  const candidateLogo = iconHref || ogImage;

  let logoUrl = '';
  if (candidateLogo) {
    try {
      logoUrl = new URL(candidateLogo, origin).toString();
    } catch {
      logoUrl = '';
    }
  }

  return {
    agencyName,
    positioningSummary,
    logoUrl,
    brandColor,
  };
}

/**
 * Resolves and SSRF-validates a redirect `Location` target against the current URL.
 */
export function resolveRedirectTargetUrl(currentUrl: URL, locationHeader: string): URL {
  const resolved = new URL(locationHeader, currentUrl);
  return validatePublicHttpUrl(resolved.toString());
}

/**
 * SSRF-safe website fetcher and metadata extractor (5s timeout, 512KB cap,
 * manual redirect validation up to 2 hops, DNS resolution check on every hop).
 */
export async function autofillAgencyFromWebsite(rawUrl: string): Promise<WebsiteAutofillResult> {
  const MAX_REDIRECTS = 2;
  let currentUrl = validatePublicHttpUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertHostnameResolvesPublic(currentUrl.hostname);

      res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ProposeAI-BrandBot/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error(`Website returned redirect HTTP ${res.status} without Location header.`);
        }
        if (hop === MAX_REDIRECTS) {
          throw new Error('Too many redirects while fetching website.');
        }
        currentUrl = resolveRedirectTargetUrl(currentUrl, location);
        continue;
      }

      break;
    }

    if (!res || !res.ok) {
      throw new Error(`Website returned HTTP ${res?.status ?? 'error'}.`);
    }

    // Read up to MAX_HTML_BYTES safely
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder();
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_HTML_BYTES) {
          html += decoder.decode(value.slice(0, Math.max(0, value.byteLength - (totalBytes - MAX_HTML_BYTES))), {
            stream: false,
          });
          await reader.cancel().catch(() => undefined);
          break;
        }
        html += decoder.decode(value, { stream: true });
      }
    } else {
      html = (await res.text()).slice(0, MAX_HTML_BYTES);
    }

    return parseHtmlMetadata(html, currentUrl.toString());
  } finally {
    clearTimeout(timeout);
  }
}
