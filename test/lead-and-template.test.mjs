import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTemplate } from '../lib/template.js';
import { validateLead } from '../app/api/lead/route.js';

test('validateLead maps a page lead to the leads system fields', () => {
  assert.deepEqual(validateLead({ fullname: ' Анна ', phone_number: '053-111 2233', source: 'zolzol-cellcom', lang: 'ru' }),
    { lead: { name: 'Анна', phone: '0531112233', source: 'zolzol-cellcom', interest: 'סיבים סלקום', lang: 'ru' } });
  assert.equal(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'zolzol-cellcom', lang: 'xx' }).lead.lang, undefined);
  assert.equal(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'zolzolzol-landing-arabic', lang: 'ar' }).lead.lang, 'ar');
  assert.equal(validateLead({ fullname: 'Анна', phone_number: '0501234567', source: 'zolzol-fiber-check', lang: 'ru' }).lead.lang, 'he');
  assert.equal(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'zolzol-cellcom', plan: 'triple' }).lead.notes,
    'חבילה שנבחרה: טריפל: אינטרנט + טלוויזיה · 79 ₪');
  assert.equal(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'zolzol-cellcom', plan: 'bogus' }).lead.notes, undefined);
  assert.equal(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'zolzol-fiber-check',
    address: '  דיזנגוף 12,\n תל אביב ', fiber: 'no' }).lead.notes, 'כתובת שנבדקה: דיזנגוף 12, תל אביב (אין סיבים)');
});

test('validateLead rejects bad input', () => {
  assert.ok(validateLead({ fullname: '', phone_number: '0501234567', source: 'zolzol-cellcom' }).error);
  assert.ok(validateLead({ fullname: 'a', phone_number: '12', source: 'zolzol-cellcom' }).error);
  assert.ok(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'evil' }).error);
});

test('every template parses and sends its lead to our backend with its language', () => {
  for (const f of fs.readdirSync('templates')) {
    const t = parseTemplate(fs.readFileSync(`templates/${f}`, 'utf8'));
    assert.ok(t.title && t.css && t.markup.trim(), f);
    assert.ok(!/<script/i.test(t.markup), f);
    const js = t.scripts.map((s) => s.code).join('\n');
    assert.ok(!js.includes('callup.co') && !js.includes('pingwin-tasks'), f);
    assert.ok(js.includes('/api/lead') && js.includes('lang: document.documentElement.lang'), f);
  }
});
