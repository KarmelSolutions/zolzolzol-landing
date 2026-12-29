// Receives a lead from our pages and forwards it from the server to the leads system
// (pingwin-tasks). The API key lives only in the LEADS_API_KEY env var, never in the browser.
import { guardRequest, rateLimited } from '../../../lib/guard.js';

const LEADS_URL = 'https://pingwin-tasks.vercel.app/api/leads';
const MIN_FILL_MS = 3000; // a person can't open the page and type a name and phone faster than this
const INTEREST = {
  'zolzolzol-landing-hebrew': 'השוואת חבילות תקשורת',
  'zolzolzol-landing-arabic': 'השוואת חבילות תקשורת',
  'zolzol-cellcom': 'סיבים סלקום',
  'zolzol-fiber-check': 'סיבים',
};
const LANGS = new Set(['he', 'ar', 'ru']);
// the Cellcom form's plan <select> values, labelled in Hebrew for the team on every language page
const PLANS = {
  unsure: 'עדיין לא בחר חבילה',
  fiber: 'אינטרנט סיבים · חודש ראשון חינם',
  triple: 'טריפל: אינטרנט + סלקום TV · 79 ₪',
  'triple-sport': 'טריפל ספורט · 99 ₪',
};

// real Israeli prefixes: mobile 050-056/058/059, VoIP 072-079, landline 02-04/08/09 (the pages check the same)
const PHONE = /^0(?:5[0-689]\d{7}|7[2-9]\d{7}|[23489]\d{7})$/;
// obviously made-up numbers: one digit repeated, or a 1234567-style run after the prefix
const FAKE_PHONE = /^0\d{1,2}(\d)\1{6,}$|1234567|7654321/;
// same rule as the pages (at least 2 letters), so a name the page accepts is never dropped here; plus no links or markup
const nameOk = (n) => n.length <= 80 && (n.match(/\p{L}/gu) ?? []).length >= 2 && !/https?:|www\.|[<>]/i.test(n);

export function validateLead(fields) {
  const name = String(fields.fullname ?? fields.name ?? '').trim().replace(/\s+/g, ' ');
  const phone = String(fields.phone_number ?? fields.phone ?? '').replace(/[\s-]/g, '').replace(/^\+972/, '0');
  const source = String(fields.source ?? '');
  // the leads system files each lead in the form of its language; fiber-check leads always go to the Hebrew one
  const lang = source === 'zolzol-fiber-check' ? 'he' : String(fields.lang ?? '');
  if (!nameOk(name)) return { error: 'invalid name' };
  if (!PHONE.test(phone) || FAKE_PHONE.test(phone)) return { error: 'invalid phone' };
  if (!(source in INTEREST)) return { error: 'invalid source' };
  const plan = PLANS[String(fields.plan ?? '')];
  const address = String(fields.address ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const fiber = { yes: 'יש סיבים', no: 'אין סיבים' }[fields.fiber];
  const notes = [
    plan && `חבילה שנבחרה: ${plan}`,
    address && `כתובת שנבדקה: ${address}${fiber ? ` (${fiber})` : ''}`,
  ].filter(Boolean).join('\n');
  return { lead: {
    name, phone, source, interest: INTEREST[source],
    ...(LANGS.has(lang) && { lang }),
    ...(notes && { notes }),
  } };
}

// bots: posted faster than a person can fill the form, or without the page's timing field at all
export const looksLikeBot = (fields) => !(Number(fields.elapsed) >= MIN_FILL_MS);

export async function POST(req) {
  const blocked = guardRequest(req);
  if (blocked) return blocked;

  let fields;
  try {
    // pages send form-urlencoded; accept JSON too
    fields = (req.headers.get('content-type') ?? '').includes('application/json')
      ? await req.json()
      : Object.fromEntries(await req.formData());
  } catch {
    return Response.json({ error: 'bad body' }, { status: 400 });
  }

  // answer bots as if it worked, so they get no signal to adapt to
  if (looksLikeBot(fields)) return Response.json({ ok: true });

  const { lead, error } = validateLead(fields);
  if (error) return Response.json({ error }, { status: 400 });

  // the same phone again within 10 minutes: accept quietly but don't send a duplicate
  if (rateLimited(`phone:${lead.phone}`, 1, 10 * 60 * 1000)) return Response.json({ ok: true });

  if (!process.env.LEADS_API_KEY) {
    console.error('LEADS_API_KEY is not set; lead not sent', lead.source);
    return Response.json({ error: 'leads system not configured' }, { status: 500 });
  }

  try {
    const res = await fetch(LEADS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.LEADS_API_KEY },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error('Leads system responded', res.status, (await res.text().catch(() => '')).slice(0, 500));
      return Response.json({ error: 'leads system error' }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error('Leads system request failed', e);
    return Response.json({ error: 'leads system unreachable' }, { status: 502 });
  }
}
