import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTemplate } from '../lib/template.js';
import { guardRequest, rateLimited } from '../lib/guard.js';
import { validateLead, looksLikeBot, POST } from '../app/api/lead/route.js';

const ok = { fullname: 'דנה כהן', phone_number: '0528461937', source: 'zolzol-cellcom' };

test('validateLead maps a page lead to the leads system fields', () => {
  assert.deepEqual(validateLead({ fullname: ' Анна  Петрова ', phone_number: '053-846 1937', source: 'zolzol-cellcom', lang: 'ru' }),
    { lead: { name: 'Анна Петрова', phone: '0538461937', source: 'zolzol-cellcom', interest: 'סיבים סלקום', lang: 'ru' } });
  assert.equal(validateLead({ ...ok, lang: 'xx' }).lead.lang, undefined);
  assert.equal(validateLead({ ...ok, source: 'zolzolzol-landing-arabic', lang: 'ar' }).lead.lang, 'ar');
  assert.equal(validateLead({ ...ok, source: 'zolzol-fiber-check', lang: 'ru' }).lead.lang, 'he');
  assert.equal(validateLead({ ...ok, plan: 'triple' }).lead.notes, 'חבילה שנבחרה: טריפל: אינטרנט + טלוויזיה · 79 ₪');
  assert.equal(validateLead({ ...ok, plan: 'bogus' }).lead.notes, undefined);
  assert.equal(validateLead({ ...ok, source: 'zolzol-fiber-check', address: '  דיזנגוף 12,\n תל אביב ', fiber: 'no' }).lead.notes,
    'כתובת שנבדקה: דיזנגוף 12, תל אביב (אין סיבים)');
  assert.equal(validateLead({ ...ok, phone_number: '+972 52-846-1937' }).lead.phone, '0528461937');
  assert.equal(validateLead({ ...ok, phone_number: '03-6849213' }).lead.phone, '036849213');
  for (const p of ['0598461937', '0568461937', '0778461937', '048461937', '098461937']) assert.ok(validateLead({ ...ok, phone_number: p }).lead, p);
  assert.equal(validateLead({ ...ok, fullname: "عبد الله" }).lead.name, 'عبد الله');
  // anything the pages accept (2+ letters) must get through, or the lead is lost after the page says thanks
  for (const n of ['محمد 2', 'Dana K.', 'יוסי (אבא)', 'Анна, мама', 'אבי 😊']) assert.ok(validateLead({ ...ok, fullname: n }).lead, n);
});

test('validateLead rejects junk names and fake or invalid phones', () => {
  for (const fullname of ['', 'a', '12345', 'http://spam.com', 'www.spam.co.il', '<b>hi</b>', 'x'.repeat(81)]) {
    assert.ok(validateLead({ ...ok, fullname }).error, fullname);
  }
  for (const phone_number of ['12', '0500000000', '0501234567', '0511111111', '0123456789', '061234567', '05284619371', '0578461937', '0708461937', '0718461937', '058461937', '058-846-19']) {
    assert.ok(validateLead({ ...ok, phone_number }).error, phone_number);
  }
  assert.ok(validateLead({ ...ok, source: 'evil' }).error);
});

test('bot check: too fast or missing the page timing', () => {
  assert.equal(looksLikeBot({ elapsed: '12000' }), false);
  assert.equal(looksLikeBot({ elapsed: '800' }), true);
  assert.equal(looksLikeBot({}), true);
});

test('rate limit counts per key inside the window', () => {
  const k = `t:${Math.random()}`;
  assert.deepEqual([1, 2, 3].map((i) => rateLimited(k, 2, 1000, i)), [false, false, true]);
  assert.equal(rateLimited(k, 2, 1000, 5000), false); // window passed
});

const req = (headers = {}, body = '') => new Request('https://checkfiber.zolzolzol.co.il/api/lead', {
  method: 'POST', body, headers: { host: 'checkfiber.zolzolzol.co.il', 'content-type': 'application/x-www-form-urlencoded', ...headers },
});

test('guard blocks other sites, oversized bodies and floods', () => {
  assert.equal(guardRequest(req()).status, 403); // no Origin: not from our page
  assert.equal(guardRequest(req({ origin: 'https://evil.example' })).status, 403);
  assert.equal(guardRequest(req({ origin: 'https://checkfiber.zolzolzol.co.il', 'content-length': '20000' })).status, 413);
  const flood = { origin: 'https://checkfiber.zolzolzol.co.il', 'x-forwarded-for': '203.0.113.9' };
  const codes = Array.from({ length: 21 }, () => guardRequest(req(flood))?.status ?? 200);
  assert.deepEqual(codes, [...Array(20).fill(200), 429]);
});

test('POST drops bots and duplicate phones without calling the leads system', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (...a) => { calls.push(a); return new Response('{}'); };
  process.env.LEADS_API_KEY = 'test';
  try {
    const h = { origin: 'https://checkfiber.zolzolzol.co.il', 'x-forwarded-for': '198.51.100.7' };
    const body = (extra) => new URLSearchParams({ ...ok, phone_number: '0548461937', ...extra }).toString();
    assert.equal((await POST(req(h, body({ elapsed: '500' })))).status, 200); // bot: silent ok
    assert.equal(calls.length, 0);
    assert.equal((await POST(req(h, body({ elapsed: '9000' })))).status, 200); // real lead
    assert.equal(calls.length, 1);
    assert.equal((await POST(req(h, body({ elapsed: '9000' })))).status, 200); // same phone again
    assert.equal(calls.length, 1);
    assert.equal((await POST(req(h, body({ elapsed: '9000', phone_number: '0500000000' })))).status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('every template sends its lead to our backend with its language and timing', () => {
  for (const f of fs.readdirSync('templates')) {
    const t = parseTemplate(fs.readFileSync(`templates/${f}`, 'utf8'));
    assert.ok(t.title && t.css && t.markup.trim(), f);
    assert.ok(!/<script/i.test(t.markup), f);
    const js = t.scripts.map((s) => s.code).join('\n');
    assert.ok(!js.includes('callup.co') && !js.includes('pingwin-tasks'), f);
    assert.ok(js.includes('/api/lead') && js.includes('lang: document.documentElement.lang'), f);
    assert.ok(js.includes('elapsed: Math.round(performance.now())'), f);
  }
});
