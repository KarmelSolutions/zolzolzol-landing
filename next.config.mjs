// Each domain opens its own page at "/" (replaces the old vercel.json routes).
const HOSTS = {
  'checkfiber.zolzolzol.co.il': '/fiber-check',
  'cellcom.zolzolzol.co.il': '/cellcom',
  'landing-ar.zolzolzol.co.il': '/cellcom-ar',
  'landing-ru.zolzolzol.co.il': '/cellcom-ru',
  'zolzol-cellcom.vercel.app': '/cellcom',
  'zolzol-cellcom-ar.vercel.app': '/cellcom-ar',
  'zolzol-cellcom-ru.vercel.app': '/cellcom-ru',
};
const PAGES = ['landing-ar', 'fiber-check', 'cellcom', 'cellcom-ar', 'cellcom-ru'];

export default {
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // no embedding our forms in other sites (clickjacking)
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        // fiber-check's "check by my location" needs geolocation; nothing needs camera or mic
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
      ],
    }];
  },
  async rewrites() {
    return {
      beforeFiles: Object.entries(HOSTS).map(([host, page]) => ({
        source: '/', has: [{ type: 'host', value: host }], destination: page,
      })),
      // old links like /fiber-check.html keep working
      afterFiles: [
        { source: '/index.html', destination: '/' },
        ...PAGES.map((p) => ({ source: `/${p}.html`, destination: `/${p}` })),
      ],
    };
  },
};
