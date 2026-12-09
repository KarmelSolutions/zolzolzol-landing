import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTemplate } from '../lib/template.js';
import { validateLead } from '../app/api/lead/route.js';

test('validateLead accepts a real lead and strips phone formatting', () => {
  assert.deepEqual(validateLead({ fullname: ' דנה ', phone_number: '050-123 4567', source: 'zolzol-cellcom' }),
    { lead: { fullname: 'דנה', phone_number: '0501234567', source: 'zolzol-cellcom' } });
});

test('validateLead rejects bad input', () => {
  assert.ok(validateLead({ fullname: '', phone_number: '0501234567', source: 'zolzol-cellcom' }).error);
  assert.ok(validateLead({ fullname: 'a', phone_number: '12', source: 'zolzol-cellcom' }).error);
  assert.ok(validateLead({ fullname: 'a', phone_number: '0501234567', source: 'evil' }).error);
});

test('every template parses with its scripts and no CallUp URL left in the browser code', () => {
  for (const f of fs.readdirSync('templates')) {
    const t = parseTemplate(fs.readFileSync(`templates/${f}`, 'utf8'));
    assert.ok(t.title && t.css && t.markup.trim(), f);
    assert.ok(t.scripts.length >= 2, f);
    assert.ok(!/<script/i.test(t.markup), f);
    assert.ok(!t.scripts.some((s) => s.code.includes('callup.co')), f);
  }
});
