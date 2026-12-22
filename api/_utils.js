/**
 * @param {unknown} data
 * @param {number} [status=200]
 * @param {Record<string, string>} [extraHeaders={}]
 */
export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, private',
      ...extraHeaders,
    },
  });
}

/**
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  const isProd = process.env.VERCEL_ENV === 'production';
  const vercelIp = (request.headers.get('x-vercel-forwarded-for') || '')
    .split(',')[0]
    .trim();
  if (vercelIp) return vercelIp;

  if (isProd) {
    return 'unknown';
  }

  const realIp = (request.headers.get('x-real-ip') || '').trim();
  const xff = (request.headers.get('x-forwarded-for') || '')
    .split(',')[0]
    .trim();
  return realIp || xff || 'unknown';
}

/**
 * @param {string} host
 */
function normalizeHost(host) {
  return String(host || '')
    .trim()
    .split(':')[0]
    .toLowerCase();
}

/**
 * @param {Request} request
 * @returns {boolean}
 */
export function isAllowedOrigin(request) {
  const isProd = process.env.VERCEL_ENV === 'production';
  const host = normalizeHost(request.headers.get('host') || '');
  if (!host || !/^[a-z0-9.-]+$/.test(host)) {
    return false;
  }

  const allowedHosts = new Set([host]);
  if (process.env.VERCEL_URL) {
    allowedHosts.add(normalizeHost(process.env.VERCEL_URL));
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedHosts.add(normalizeHost(process.env.VERCEL_PROJECT_PRODUCTION_URL));
  }
  if (!isProd) {
    allowedHosts.add('localhost');
    allowedHosts.add('127.0.0.1');
  }

  const origin = (request.headers.get('origin') || '').trim();
  const referer = (request.headers.get('referer') || '').trim();
  const candidate = origin || referer;

  if (!candidate) {
    return true;
  }

  try {
    const parsed = new URL(candidate);
    if (isProd && parsed.protocol !== 'https:') {
      return false;
    }
    if (!isProd && parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    return allowedHosts.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * @param {number} maxRequests
 * @param {number} windowMs
 * @param {number} [maxEntries=1000]
 */
export function createRateLimiter(maxRequests, windowMs, maxEntries = 1000) {
  /** @type {Map<string, number[]>} */
  const store = new Map();

  /**
   * @param {string} ip
   * @returns {{ allowed: boolean; retryAfterSec: number }}
   */
  return function check(ip) {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (store.size >= maxEntries) {
      for (const [k, timestamps] of store.entries()) {
        const kept = timestamps.filter((ts) => ts > cutoff);
        if (kept.length === 0) store.delete(k);
        else store.set(k, kept);
      }
      // Hard eviction cap if active keys still exceed maxEntries
      while (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
    }

    const existing = (store.get(ip) || []).filter((ts) => ts > cutoff);
    if (existing.length >= maxRequests) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing[0] + windowMs - now) / 1000)
      );
      store.set(ip, existing);
      return { allowed: false, retryAfterSec };
    }
    existing.push(now);
    store.set(ip, existing);
    return { allowed: true, retryAfterSec: 0 };
  };
}

/**
 * @param {string} rawText
 * @returns {{ ok: boolean; data: any }}
 */
export function parseJsonBody(rawText) {
  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, data: null };
  }
}
