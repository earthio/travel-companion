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

const MAX_BODY_BYTES = 1_500_000; // 1.5 MB UTF-8 cap
const checkSyncRateLimit = createRateLimiter(60, 60 * 60 * 1000, 1000);
const VALID_COLORS = new Set([
  'vermilion',
  'indigo',
  'amber',
  'violet',
  'emerald',
  'rose',
  'sky',
  'slate',
]);

/**
 * @param {unknown} rawList
 * @returns {any[] | null | undefined}
 */
function validateCategories(rawList) {
  if (rawList === undefined) return undefined;
  if (!Array.isArray(rawList)) return null;
  /** @type {any[]} */
  const out = [];
  for (const cat of rawList) {
    if (
      !isPlainObject(cat) ||
      typeof cat.id !== 'string' ||
      typeof cat.label !== 'string' ||
      !cat.label.trim() ||
      typeof cat.color !== 'string' ||
      !VALID_COLORS.has(cat.color)
    ) {
      return null;
    }
    out.push({
      id: cat.id,
      label: cat.label.trim(),
      labelEn:
        typeof cat.labelEn === 'string' && cat.labelEn.trim()
          ? cat.labelEn.trim()
          : undefined,
      color: cat.color,
    });
  }
  return out;
}

/**
 * @param {string} rawCode
 * @returns {string | null}
 */
function hashSyncCode(rawCode) {
  const normalized = String(rawCode || '').trim().toLowerCase();
  if (normalized.length < 4 || normalized.length > 64) {
    return null;
  }
  return createHash('sha256')
    .update(`travel-companion-sync-v1:${normalized}`)
    .digest('hex');
}

/**
 * @param {Request} request
 * @returns {string | null}
 */
function getSyncPathname(request) {
  const code = request.headers.get('x-sync-code') || '';
  const hash = hashSyncCode(code);
  if (!hash) return null;
  return `sync/${hash}.json`;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/**
 * @param {unknown} rawUrl
 * @param {string} fallbackQuery
 * @returns {string}
 */
function sanitizeHttpUrl(rawUrl, fallbackQuery) {
  if (typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim();
    if (trimmed) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString();
        }
      } catch {
        // invalid URL -> fall back
      }
    }
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery || 'Osaka Japan')}`;
}

/**
 * Validates and strips unexpected fields from an AppData payload.
 * @param {unknown} data
 * @returns {Record<string, any> | null}
 */
export function validateAndSanitizeAppData(data) {
  if (!isPlainObject(data)) return null;
  if (typeof data.tripName !== 'string') return null;
  if (!Array.isArray(data.itinerary)) return null;
  if (!Array.isArray(data.orderCards)) return null;
  if (!isPlainObject(data.budget)) return null;
  if (!Array.isArray(data.checklist)) return null;

  const { totalBudgetThb, exchangeRate, expenses } = data.budget;
  if (
    typeof totalBudgetThb !== 'number' ||
    !Number.isFinite(totalBudgetThb) ||
    typeof exchangeRate !== 'number' ||
    !Number.isFinite(exchangeRate) ||
    exchangeRate <= 0 ||
    !Array.isArray(expenses)
  ) {
    return null;
  }

  /** @type {any[]} */
  const itinerary = [];
  for (const day of data.itinerary) {
    if (
      !isPlainObject(day) ||
      typeof day.id !== 'string' ||
      typeof day.label !== 'string' ||
      typeof day.date !== 'string' ||
      typeof day.title !== 'string' ||
      !Array.isArray(day.items)
    ) {
      return null;
    }

    /** @type {any[]} */
    const items = [];
    for (const item of day.items) {
      if (
        !isPlainObject(item) ||
        typeof item.id !== 'string' ||
        typeof item.time !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.area !== 'string' ||
        typeof item.category !== 'string' ||
        typeof item.mapsUrl !== 'string' ||
        typeof item.completed !== 'boolean'
      ) {
        return null;
      }
      items.push({
        id: item.id,
        time: item.time,
        title: item.title,
        area: item.area,
        category: item.category,
        mapsUrl: sanitizeHttpUrl(item.mapsUrl, `${item.title} ${item.area}`.trim()),
        bookingRef: typeof item.bookingRef === 'string' ? item.bookingRef : undefined,
        notes: typeof item.notes === 'string' ? item.notes : undefined,
        completed: item.completed,
      });
    }

    itinerary.push({
      id: day.id,
      label: day.label,
      date: day.date,
      title: day.title,
      items,
    });
  }

  /** @type {any[]} */
  const orderCards = [];
  for (const card of data.orderCards) {
    if (
      !isPlainObject(card) ||
      typeof card.id !== 'string' ||
      typeof card.thaiTitle !== 'string' ||
      typeof card.japaneseText !== 'string'
    ) {
      return null;
    }
    orderCards.push({
      id: card.id,
      thaiTitle: card.thaiTitle,
      thaiHint: typeof card.thaiHint === 'string' ? card.thaiHint : undefined,
      japaneseText: card.japaneseText,
      japaneseSubtext: typeof card.japaneseSubtext === 'string' ? card.japaneseSubtext : undefined,
      romaji: typeof card.romaji === 'string' ? card.romaji : undefined,
      pinned: typeof card.pinned === 'boolean' ? card.pinned : undefined,
      emoji: typeof card.emoji === 'string' ? card.emoji : undefined,
    });
  }

  /** @type {any[]} */
  const cleanExpenses = [];
  for (const exp of expenses) {
    if (
      !isPlainObject(exp) ||
      typeof exp.id !== 'string' ||
      typeof exp.title !== 'string' ||
      typeof exp.amountJpy !== 'number' ||
      !Number.isFinite(exp.amountJpy) ||
      typeof exp.category !== 'string' ||
      typeof exp.createdAt !== 'string'
    ) {
      return null;
    }
    cleanExpenses.push({
      id: exp.id,
      title: exp.title,
      amountJpy: exp.amountJpy,
      category: exp.category,
      createdAt: exp.createdAt,
    });
  }

  /** @type {any[]} */
  const checklist = [];
  for (const item of data.checklist) {
    if (
      !isPlainObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.label !== 'string' ||
      typeof item.category !== 'string' ||
      typeof item.checked !== 'boolean'
    ) {
      return null;
    }
    checklist.push({
      id: item.id,
      label: item.label,
      category: item.category,
      checked: item.checked,
    });
  }

  const itineraryCategories = validateCategories(data.itineraryCategories);
  if (itineraryCategories === null) return null;

  const budgetCategories = validateCategories(data.budgetCategories);
  if (budgetCategories === null) return null;

  return {
    tripName: data.tripName,
    itinerary,
    ...(itineraryCategories ? { itineraryCategories } : {}),
    orderCards,
    budget: {
      totalBudgetThb,
      exchangeRate,
      expenses: cleanExpenses,
    },
    ...(budgetCategories ? { budgetCategories } : {}),
    checklist,
  };
}

/**
 * @param {Request} request
 */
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

    let payload;
    try {
      payload = await new Response(result.stream).json();
    } catch (parseErr) {
      console.error('Sync GET corrupted blob JSON:', parseErr);
      metric('sync.read', 1, { outcome: 'corrupted_blob' });
      return jsonResponse({ data: null, updatedAt: null });
    }

    const cleanData = validateAndSanitizeAppData(payload?.data);
    if (!cleanData) {
      metric('sync.read', 1, { outcome: 'empty' });
      return jsonResponse({ data: null, updatedAt: null });
    }

    metric('sync.read', 1, { outcome: 'success' });
    return jsonResponse({
      data: cleanData,
      updatedAt: typeof payload?.updatedAt === 'string' ? payload.updatedAt : null,
    });
  } catch (error) {
    console.error('Sync GET error:', error);
    metric('sync.read', 1, { outcome: 'error' });
    return jsonResponse({ error: 'Failed to load synced data.' }, 500);
  } finally {
    metric('sync.read.duration_ms', performance.now() - startedAt);
  }
}

/**
 * @param {Request} request
 */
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

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      metric('sync.write', 1, { outcome: 'too_large' });
      return jsonResponse({ error: 'Payload exceeds 1.5 MB limit.' }, 413);
    }
  }

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
      metric('sync.write', 1, { outcome: 'too_large' });
      return jsonResponse({ error: 'Payload exceeds 1.5 MB limit.' }, 413);
    }

    const parsedBody = parseJsonBody(rawText);
    if (!parsedBody.ok || !isPlainObject(parsedBody.data)) {
      metric('sync.write', 1, { outcome: 'invalid_json' });
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
    }

    const cleanData = validateAndSanitizeAppData(parsedBody.data.data);
    if (!cleanData) {
      metric('sync.write', 1, { outcome: 'invalid_body' });
      return jsonResponse({ error: 'Invalid travel companion data payload.' }, 400);
    }

    // Optional optimistic concurrency check when client sends expectedUpdatedAt
    const expectedUpdatedAt = parsedBody.data.expectedUpdatedAt;
    if (typeof expectedUpdatedAt === 'string' && expectedUpdatedAt.trim()) {
      const expectedMs = new Date(expectedUpdatedAt).getTime();
      if (Number.isFinite(expectedMs)) {
        const current = await get(pathname, { access: 'private', useCache: false });
        if (current && current.statusCode === 200) {
          try {
            const currentPayload = await new Response(current.stream).json();
            const serverUpdatedAt =
              typeof currentPayload?.updatedAt === 'string'
                ? currentPayload.updatedAt
                : '';
            const serverMs = serverUpdatedAt
              ? new Date(serverUpdatedAt).getTime()
              : 0;
            if (Number.isFinite(serverMs) && serverMs > expectedMs) {
              metric('sync.write', 1, { outcome: 'conflict' });
              return jsonResponse(
                {
                  error: 'Conflict: newer cloud data exists.',
                  serverUpdatedAt,
                },
                409
              );
            }
          } catch {
            // Corrupted existing blob — allow overwrite
          }
        }
      }
    }

    const updatedAt = new Date().toISOString();
    const payload = JSON.stringify({
      version: 1,
      updatedAt,
      data: cleanData,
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
