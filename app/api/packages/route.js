// Moved from api/packages.js: proxies the telecom packages API.
export async function GET(req) {
  const target = 'https://telecom-packages.vercel.app/api/packages' + new URL(req.url).search;
  try {
    const response = await fetch(target, { headers: { 'User-Agent': 'ZolZolZol-Landing/1.0' } });
    return new Response(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
