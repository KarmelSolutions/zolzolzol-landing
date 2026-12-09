// Receives a lead from our pages and forwards it from the server to the leads system
// (pingwin-tasks). The API key lives only in the LEADS_API_KEY env var, never in the browser.
const LEADS_URL = 'https://pingwin-tasks.vercel.app/api/leads';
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
  fiber: 'אינטרנט סיבים · 59 ₪',
  triple: 'טריפל: אינטרנט + טלוויזיה · 79 ₪',
  'triple-hbo': 'טריפל + HBO Max · 169 ₪',
};

export function validateLead(fields) {
  const name = String(fields.fullname ?? fields.name ?? '').trim();
  const phone = String(fields.phone_number ?? fields.phone ?? '').replace(/[\s-]/g, '');
  const source = String(fields.source ?? '');
  // the leads system files each lead in the form of its language; fiber-check leads always go to the Hebrew one
  const lang = source === 'zolzol-fiber-check' ? 'he' : String(fields.lang ?? '');
  if (!name || name.length > 100) return { error: 'invalid name' };
  if (!/^\+?\d{9,13}$/.test(phone)) return { error: 'invalid phone' };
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

export async function POST(req) {
  let fields;
  try {
    // pages send form-urlencoded; accept JSON too
    fields = (req.headers.get('content-type') ?? '').includes('application/json')
      ? await req.json()
      : Object.fromEntries(await req.formData());
  } catch {
    return Response.json({ error: 'bad body' }, { status: 400 });
  }

  const { lead, error } = validateLead(fields);
  if (error) return Response.json({ error }, { status: 400 });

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
