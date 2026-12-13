// Renders scripts/og/og.html to public/og/<page>.png (1200x630 share previews) with headless Chrome.
// Run: node scripts/og/build.mjs   (needs Chrome installed and internet for Google Fonts)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('Chrome not found; set CHROME=/path/to/chrome');

const root = path.resolve(import.meta.dirname, '../..');
const template = pathToFileURL(path.join(root, 'scripts/og/og.html')).href;
mkdirSync(path.join(root, 'public/og'), { recursive: true });

for (const page of ['index', 'landing-ar', 'fiber-check', 'cellcom', 'cellcom-ar', 'cellcom-ru']) {
  const out = path.join(root, 'public/og', `${page}.png`);
  execFileSync(CHROME, [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630',
    '--allow-file-access-from-files', '--virtual-time-budget=8000', `--screenshot=${out}`, `${template}?p=${page}`,
  ], { stdio: 'ignore' });
  console.log('wrote', path.relative(root, out));
}
