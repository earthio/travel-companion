import { createHash } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { metric } from '@vercel/functions';
import {
  jsonResponse,
  getClientIp,
  isAllowedOrigin,
  createRateLimiter,
  parseJsonBody,
} from './_utils.js';

const MAX_BODY_BYTES = 1_500_000; // 1.5 MB safety cap
const checkSyncRateLimit = createRateLimiter(60, 60 * 60 * 1000);

function hashSyncCode(rawCode) {
  const normalized = String(rawCode || '').trim().toLowerCase();
  if (normalized.length < 4 || normalized.length > 64) {
    return null;
  }
  return createHash('sha256')
    .update(`travel-companion-sync-v1:${normalized}`)
    .digest('hex');
}

function getSyncPathname(request) {
  const code = request.headers.get('x-sync-code') || '';
  const hash = hashSyncCode(code);
  if (!hash) return null;
  return `sync/${hash}.json`;
}

function isValidAppData(data) {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.itinerary) &&
      Array.isArray(data.orderCards) &&
      data.budget &&
      typeof data.budget === 'object' &&
      Array.isArray(data.checklist)
  );
}

export async function GET(request) {
  const startedAt = performance.now();
  if (!isAllowedOrigin(request)) {
    metric('sync.read', 1, { outcome: 'forbidden_origin' });
    return jsonResponse({ error: 'Forbidden origin.' }, 403);
  }
  const rate = checkSyncRateLimit(getClientIp(request));
  if (!rate.allowed) {
    metric('sync.read', 1, { outcome: 'rate_limited' });
    return jsonResponse(
      { error: 'Too many sync requests. Please try again later.' },
      429,
      { 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const pathname = getSyncPathname(request);
  if (!pathname) {
    metric('sync.read', 1, { outcome: 'invalid_code' });
    return jsonResponse({ error: 'Sync code must be 4–64 characters.' }, 400);
  }

  try {
    const result = await get(pathname, {
      access: 'private',
      useCache: false,
    });

    if (!result || result.statusCode !== 200) {
      metric('sync.read', 1, { outcome: 'empty' });
      return jsonResponse({ data: null, updatedAt: null });
    }

    const payload = await new Response(result.stream).json();
    if (!isValidAppData(payload?.data)) {
      metric('sync.read', 1, { outcome: 'empty' });
      return jsonResponse({ data: null, updatedAt: null });
    }

    metric('sync.read', 1, { outcome: 'success' });
    return jsonResponse({
      data: payload.data,
      updatedAt: payload?.updatedAt || null,
    });
  } catch (error) {
    console.error('Sync GET error:', error);
    metric('sync.read', 1, { outcome: 'error' });
    return jsonResponse({ error: 'Failed to load synced data.' }, 500);
  } finally {
    metric('sync.read.duration_ms', performance.now() - startedAt);
  }
}

export async function POST(request) {
  const startedAt = performance.now();
  if (!isAllowedOrigin(request)) {
    metric('sync.write', 1, { outcome: 'forbidden_origin' });
    return jsonResponse({ error: 'Forbidden origin.' }, 403);
  }
  const rate = checkSyncRateLimit(getClientIp(request));
  if (!rate.allowed) {
    metric('sync.write', 1, { outcome: 'rate_limited' });
    return jsonResponse(
      { error: 'Too many sync requests. Please try again later.' },
      429,
      { 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const pathname = getSyncPathname(request);
  if (!pathname) {
    metric('sync.write', 1, { outcome: 'invalid_code' });
    return jsonResponse({ error: 'Sync code must be 4–64 characters.' }, 400);
  }

  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      metric('sync.write', 1, { outcome: 'too_large' });
      return jsonResponse({ error: 'Payload exceeds 1.5 MB limit.' }, 413);
    }

    const parsedBody = parseJsonBody(rawText);
    if (!parsedBody.ok || !parsedBody.data || typeof parsedBody.data !== 'object') {
      metric('sync.write', 1, { outcome: 'invalid_json' });
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
    }

    const appData = parsedBody.data.data;
    if (!isValidAppData(appData)) {
      metric('sync.write', 1, { outcome: 'invalid_body' });
      return jsonResponse({ error: 'Invalid travel companion data payload.' }, 400);
    }

    const updatedAt = new Date().toISOString();
    const payload = JSON.stringify({
      version: 1,
      updatedAt,
      data: appData,
    });

    await put(pathname, payload, {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
    });

    metric('sync.write', 1, { outcome: 'success' });
    return jsonResponse({ ok: true, updatedAt });
  } catch (error) {
    console.error('Sync POST error:', error);
    metric('sync.write', 1, { outcome: 'error' });
    return jsonResponse({ error: 'Failed to save synced data.' }, 500);
  } finally {
    metric('sync.write.duration_ms', performance.now() - startedAt);
  }
}
