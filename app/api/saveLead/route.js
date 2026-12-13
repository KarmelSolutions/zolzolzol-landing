// Moved from api/saveLead.js: forwards the main landing page's lead to the zolzolzol site.
import { guardRequest } from '../../../lib/guard.js';

export async function POST(req) {
  const blocked = guardRequest(req);
  if (blocked) return blocked;
  try {
    const response = await fetch('https://www.zolzolzol.co.il/api/saveLead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'ZolZolZol-Landing/1.0' },
      body: await req.text(),
    });
    return new Response(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
