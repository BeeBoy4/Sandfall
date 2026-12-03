// Build must exist (npm run build). Serves dist/, opens it in Chromium, saves a screenshot and prints stats.
// Usage: node scripts/screenshot.mjs [query] [outfile] [waitMs] [actionsJsFile]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const [query = '?autoplay=1', out = 'scratch/screenshot.png', wait = '3000', actions] = process.argv.slice(2);
mkdirSync('scratch', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:4173/' + query);
  await page.waitForTimeout(Number(wait));
  if (actions) {
    await page.evaluate(readFileSync(actions, 'utf8'));
    await page.waitForTimeout(300);
    await page.waitForFunction(() => !window.__debug?.queue?.length, null, { timeout: 90000 });
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: out });
  console.log('stats', JSON.stringify(await page.evaluate(() => window.__stats)), 'sand', JSON.stringify(await page.evaluate(() => window.__debug?.sand)));
  if (errors.length) console.log('errors', errors);
} finally { await browser.close(); server.kill(); }
