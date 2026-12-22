export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, private',
      ...extraHeaders,
    },
  });
}

export function getClientIp(request) {
  const vercelIp = (request.headers.get('x-vercel-forwarded-for') || '')
    .split(',')[0]
    .trim();
  const realIp = (request.headers.get('x-real-ip') || '').trim();
  const xff = (request.headers.get('x-forwarded-for') || '')
    .split(',')[0]
    .trim();
  return vercelIp || realIp || xff || 'unknown';
}

export function isAllowedOrigin(request) {
  const host = (request.headers.get('host') || '').split(':')[0].toLowerCase();
  const origin = (request.headers.get('origin') || '').trim();
  const referer = (request.headers.get('referer') || '').trim();
  const candidate = origin || referer;
  if (!candidate || !host) return true;
  try {
    const reqHost = new URL(candidate).hostname.toLowerCase();
    return reqHost === host || reqHost === 'localhost' || reqHost === '127.0.0.1';
  } catch {
    return false;
  }
}

export function createRateLimiter(maxRequests, windowMs) {
  const store = new Map();
  return function check(ip) {
    const now = Date.now();
    const cutoff = now - windowMs;
    if (store.size > 500) {
      for (const [k, timestamps] of store.entries()) {
        const kept = timestamps.filter((ts) => ts > cutoff);
        if (kept.length === 0) store.delete(k);
        else store.set(k, kept);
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

export function parseJsonBody(rawText) {
  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, data: null };
  }
}
