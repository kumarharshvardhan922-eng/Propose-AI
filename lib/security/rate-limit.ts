export interface RateLimitConfig {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const memoryStore = new Map<string, number[]>();

export function resetInMemoryRateLimits(): void {
  memoryStore.clear();
}

function checkInMemoryRateLimit(config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const windowStart = now - config.windowMs;
  const existing = (memoryStore.get(config.key) || []).filter((ts) => ts > windowStart);

  if (existing.length >= config.limit) {
    const oldest = existing[0] ?? now;
    const retryAfterMs = Math.max(1000, oldest + config.windowMs - now);
    memoryStore.set(config.key, existing);
    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  existing.push(now);
  memoryStore.set(config.key, existing);

  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - existing.length),
    retryAfterSeconds: 0,
  };
}

function stripSurroundingQuotes(val?: string): string | undefined {
  if (!val) return undefined;
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

export async function checkUpstashRateLimit(
  config: RateLimitConfig
): Promise<RateLimitResult | null> {
  const url = stripSurroundingQuotes(process.env.UPSTASH_REDIS_REST_URL);
  const token = stripSurroundingQuotes(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);

  try {
    const redisKey = `rl:${config.key}`;
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PEXPIRE', redisKey, config.windowMs, 'NX'],
        ['PTTL', redisKey],
      ]),
    });

    if (!res.ok) {
      console.warn('[RATE_LIMIT_UPSTASH_FALLBACK]', { status: res.status });
      return null;
    }
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const pttl = Math.max(1000, Number(data?.[2]?.result ?? config.windowMs));

    if (count > config.limit) {
      return {
        allowed: false,
        limit: config.limit,
        remaining: 0,
        retryAfterSeconds: Math.ceil(pttl / 1000),
      };
    }

    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - count),
      retryAfterSeconds: 0,
    };
  } catch (err) {
    console.warn(
      '[RATE_LIMIT_UPSTASH_FALLBACK]',
      err instanceof Error ? err.message : 'Upstash request failed'
    );
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkRateLimit(config: RateLimitConfig): Promise<RateLimitResult> {
  const upstashResult = await checkUpstashRateLimit(config);
  if (upstashResult) return upstashResult;
  return checkInMemoryRateLimit(config);
}

export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return '127.0.0.1';
}
