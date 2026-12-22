import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRateLimiter,
  getClientIp,
  isAllowedOrigin,
  parseJsonBody,
} from '../api/_utils.js';
import { GET, POST, validateAndSanitizeAppData } from '../api/sync.js';

function makeValidAppData(overrides = {}) {
  return {
    tripName: 'Osaka Test Trip',
    itinerary: [
      {
        id: 'day-1',
        label: 'Day 1',
        date: '14 พ.ย.',
        title: 'Arrival',
        items: [
          {
            id: 'i-1',
            time: '09:00',
            title: 'KIX',
            area: 'Osaka',
            category: 'transport',
            mapsUrl: 'https://www.google.com/maps/search/?api=1&query=KIX',
            completed: false,
          },
        ],
      },
    ],
    orderCards: [
      {
        id: 'oc-1',
        thaiTitle: 'ไม่หวานเลย',
        japaneseText: '無糖でお願いします',
      },
    ],
    budget: {
      totalBudgetThb: 30000,
      exchangeRate: 0.235,
      expenses: [
        {
          id: 'e-1',
          title: 'Ramen',
          amountJpy: 1000,
          category: 'food',
          createdAt: '2026-11-14T10:00:00.000Z',
        },
      ],
    },
    checklist: [
      {
        id: 'cl-1',
        label: 'Passport',
        category: 'documents',
        checked: true,
      },
    ],
    ...overrides,
  };
}

test('parseJsonBody parses valid JSON and rejects malformed JSON', () => {
  const ok = parseJsonBody('{"a":1}');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.data, { a: 1 });

  const bad = parseJsonBody('{broken');
  assert.equal(bad.ok, false);
  assert.equal(bad.data, null);
});

test('isAllowedOrigin enforces host and rejects unexpected origins', () => {
  const sameOrigin = new Request('https://example.vercel.app/api/sync', {
    headers: {
      host: 'example.vercel.app',
      origin: 'https://example.vercel.app',
    },
  });
  assert.equal(isAllowedOrigin(sameOrigin), true);

  const evilOrigin = new Request('https://example.vercel.app/api/sync', {
    headers: {
      host: 'example.vercel.app',
      origin: 'https://evil.example.com',
    },
  });
  assert.equal(isAllowedOrigin(evilOrigin), false);

  const badHost = new Request('https://example.vercel.app/api/sync', {
    headers: {
      host: 'invalid host!!',
    },
  });
  assert.equal(isAllowedOrigin(badHost), false);
});

test('getClientIp prefers x-vercel-forwarded-for', () => {
  const req = new Request('https://example.vercel.app/api/sync', {
    headers: {
      'x-vercel-forwarded-for': '203.0.113.10, 10.0.0.1',
      'x-forwarded-for': '198.51.100.1',
    },
  });
  assert.equal(getClientIp(req), '203.0.113.10');
});

test('createRateLimiter blocks over limit and bounds maxEntries', () => {
  const check = createRateLimiter(2, 60_000, 3);
  assert.equal(check('1.1.1.1').allowed, true);
  assert.equal(check('1.1.1.1').allowed, true);
  const blocked = check('1.1.1.1');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Trigger maxEntries eviction without throwing
  assert.equal(check('2.2.2.2').allowed, true);
  assert.equal(check('3.3.3.3').allowed, true);
  assert.equal(check('4.4.4.4').allowed, true);
});

test('validateAndSanitizeAppData rejects array budget and strips javascript: URLs', () => {
  assert.equal(validateAndSanitizeAppData(makeValidAppData({ budget: [] })), null);

  const withXssUrl = makeValidAppData({
    extraSecret: 'should-be-stripped',
    itinerary: [
      {
        id: 'day-1',
        label: 'Day 1',
        date: '14 พ.ย.',
        title: 'Test',
        items: [
          {
            id: 'i-1',
            time: '09:00',
            title: 'Shrine',
            area: 'Kyoto',
            category: 'sightseeing',
            mapsUrl: 'javascript:alert(1)',
            completed: false,
          },
        ],
      },
    ],
  });

  const clean = validateAndSanitizeAppData(withXssUrl);
  assert.ok(clean);
  assert.equal('extraSecret' in clean, false);
  assert.ok(clean.itinerary[0].items[0].mapsUrl.startsWith('https://www.google.com/maps/'));
});

test('GET /api/sync rejects short or missing sync code with 400', async () => {
  const req = new Request('https://example.vercel.app/api/sync', {
    headers: { host: 'example.vercel.app', 'x-sync-code': 'abc' },
  });
  const res = await GET(req);
  assert.equal(res.status, 400);
});

test('POST /api/sync rejects oversized multi-byte UTF-8 body with 413', async () => {
  const bigThai = 'ก'.repeat(600_000); // ~600k chars, ~1.8 MB in UTF-8
  const req = new Request('https://example.vercel.app/api/sync', {
    method: 'POST',
    headers: {
      host: 'example.vercel.app',
      'x-sync-code': 'valid-code-1234',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ data: makeValidAppData({ tripName: bigThai }) }),
  });
  const res = await POST(req);
  assert.equal(res.status, 413);
});

test('POST /api/sync rejects invalid JSON and array budget with 400', async () => {
  const badJson = new Request('https://example.vercel.app/api/sync', {
    method: 'POST',
    headers: {
      host: 'example.vercel.app',
      'x-sync-code': 'valid-code-1234',
      'content-type': 'application/json',
    },
    body: '{invalid',
  });
  assert.equal((await POST(badJson)).status, 400);

  const badBudget = new Request('https://example.vercel.app/api/sync', {
    method: 'POST',
    headers: {
      host: 'example.vercel.app',
      'x-sync-code': 'valid-code-1234',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ data: makeValidAppData({ budget: [] }) }),
  });
  assert.equal((await POST(badBudget)).status, 400);
});

test('validateAndSanitizeAppData accepts valid custom categories and rejects invalid ones', () => {
  const valid = validateAndSanitizeAppData(
    makeValidAppData({
      itineraryCategories: [{ id: 'cafe', label: 'คาเฟ่', labelEn: 'Cafe', color: 'amber' }],
      budgetCategories: [{ id: 'train', label: 'รถไฟ', color: 'sky' }],
    })
  );
  assert.ok(valid);
  assert.equal(valid.itineraryCategories.length, 1);
  assert.equal(valid.budgetCategories[0].id, 'train');

  assert.equal(
    validateAndSanitizeAppData(
      makeValidAppData({
        itineraryCategories: [{ id: 'bad', label: '', color: 'amber' }],
      })
    ),
    null
  );
  assert.equal(
    validateAndSanitizeAppData(
      makeValidAppData({
        budgetCategories: [{ id: 'bad', label: 'Test', color: 'neon-pink' }],
      })
    ),
    null
  );
});
