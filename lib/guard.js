// Abuse protection shared by the lead routes.
// shortcut: counters live in each server instance's memory, so the limits are per instance, not global;
// for a hard global limit add a Vercel Firewall rate-limit rule on /api/lead.
const hits = new Map();

export function rateLimited(key, max, windowMs, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear(); // keep memory bounded under a flood
  return recent.length > max;
}

const MAX_BODY = 8 * 1024;

// Returns an error Response for requests to reject, or null to continue.
export function guardRequest(req, { perIp = 20, windowMs = 10 * 60 * 1000 } = {}) {
  // only our own pages may post: the browser's Origin must be the site the request came to
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let sameSite = false;
  try { sameSite = !!origin && new URL(origin).host === host; } catch {}
  if (!sameSite) return Response.json({ error: 'forbidden' }, { status: 403 });

  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) {
    return Response.json({ error: 'too large' }, { status: 413 });
  }

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (rateLimited(`${new URL(req.url).pathname}:${ip}`, perIp, windowMs)) {
    return Response.json({ error: 'too many requests' }, { status: 429, headers: { 'Retry-After': '600' } });
  }
  return null;
}
