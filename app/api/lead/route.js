// Receives a lead from our pages and forwards it to CallUp from the server,
// so the browser never talks to CallUp directly.
const CALLUP_URL = 'https://www.callup.co/main/saveLandingLeadFiber';
const SOURCES = new Set(['zolzolzol-landing-hebrew', 'zolzolzol-landing-arabic', 'zolzol-cellcom', 'zolzol-fiber-check']);

export function validateLead(fields) {
  const fullname = String(fields.fullname ?? '').trim();
  const phone_number = String(fields.phone_number ?? '').replace(/[\s-]/g, '');
  const source = String(fields.source ?? '');
  if (!fullname || fullname.length > 100) return { error: 'invalid fullname' };
  if (!/^\+?\d{9,13}$/.test(phone_number)) return { error: 'invalid phone_number' };
  if (!SOURCES.has(source)) return { error: 'invalid source' };
  return { lead: { fullname, phone_number, source } };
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

  try {
    const res = await fetch(CALLUP_URL, {
      method: 'POST',
      body: new URLSearchParams(lead),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error('CallUp responded', res.status, await res.text().catch(() => ''));
      return Response.json({ error: 'callup error' }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error('CallUp request failed', e);
    return Response.json({ error: 'callup unreachable' }, { status: 502 });
  }
}
