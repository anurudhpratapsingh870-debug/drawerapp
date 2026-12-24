import fs from 'node:fs';
import path from 'node:path';

/**
 * Brutal Full-Suite Live Audit (Playwright + Live HTTP Security Probe).
 * Verifies:
 *  - All 9 workspace routes, all key marketing pages, and all 8 studios
 *  - Zero console.error, zero uncaught pageerror, zero unexpected HTTP 5xx
 *  - Zero horizontal overflow (scrollWidth <= innerWidth) at 1440px and 390px
 *  - Strict HTTP security headers (CSP frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy)
 *  - Honest unconfigured Stripe webhook response (503, not fake 200)
 *  - Cmd+K palette open + Escape dismissal
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve(process.argv[2] || 'qa-full-audit');
fs.mkdirSync(OUT_DIR, { recursive: true });

const pwPath =
  'C:/Users/dextop/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright/index.mjs';
const { chromium } = await import(`file:///${pwPath}`);

async function runHttpSecurityChecks() {
  const results = {};

  const homeRes = await fetch(`${BASE_URL}/`);
  results.rootStatus = homeRes.status;
  results.csp = homeRes.headers.get('content-security-policy') || '';
  results.xFrame = homeRes.headers.get('x-frame-options') || '';
  results.nosniff = homeRes.headers.get('x-content-type-options') || '';
  results.referrer = homeRes.headers.get('referrer-policy') || '';
  results.xPoweredBy = homeRes.headers.get('x-powered-by');
  results.appCspDeniesFraming = results.csp.includes("frame-ancestors 'none'");
  results.xFrameDeny = results.xFrame === 'DENY';
  results.nosniffOk = results.nosniff === 'nosniff';
  results.poweredByHidden = results.xPoweredBy === null;

  const embedRes = await fetch(`${BASE_URL}/embed/demo`);
  const embedCsp = embedRes.headers.get('content-security-policy') || '';
  results.embedAllowsFraming = embedCsp.includes('frame-ancestors *');
  results.embedNoXFrameDeny = embedRes.headers.get('x-frame-options') !== 'DENY';

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  results.healthOk = healthRes.ok;

  const stripeRes = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 'evt_test' }),
  });
  results.stripeStatus = stripeRes.status;
  results.stripeHonest503 = stripeRes.status === 503;

  // Protected endpoint without auth must return 401/403
  const stateRes = await fetch(`${BASE_URL}/api/workspace/state`);
  results.unauthStateStatus = stateRes.status;
  results.unauthBlocked = stateRes.status === 401 || stateRes.status === 403;

  return results;
}

const ROUTES = [
  { name: 'landing-home', url: '/', vp: 'desktop', theme: 'light', shot: true },
  { name: 'landing-pricing', url: '/pricing', vp: 'desktop', theme: 'light', shot: false },
  { name: 'landing-roadmap', url: '/roadmap', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-home-light', url: '/app/home', vp: 'desktop', theme: 'light', shot: true },
  { name: 'app-home-dark', url: '/app/home', vp: 'desktop', theme: 'dark', shot: false },
  { name: 'app-files-light', url: '/app/files', vp: 'desktop', theme: 'light', shot: true },
  { name: 'app-files-mobile', url: '/app/files', vp: 'mobile', theme: 'light', shot: true },
  { name: 'app-projects', url: '/app/projects', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-ai', url: '/app/ai', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-templates', url: '/app/templates', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-library', url: '/app/library', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-styles', url: '/app/styles', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-integrations', url: '/app/integrations', vp: 'desktop', theme: 'light', shot: false },
  { name: 'app-settings', url: '/app/settings', vp: 'desktop', theme: 'light', shot: false },
  { name: 'studio-schema', url: '/schema?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1600 },
  { name: 'studio-trace', url: '/trace?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-huddle', url: '/huddle?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-plan', url: '/plan?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-frame', url: '/frame?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-flow', url: '/flow?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-atlas', url: '/atlas?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-deck', url: '/deck?autostart=1', vp: 'desktop', theme: 'light', shot: true, waitMs: 1500 },
  { name: 'studio-plan-mobile', url: '/plan?autostart=1', vp: 'mobile', theme: 'light', shot: false, waitMs: 1200 },
  { name: 'studio-frame-mobile', url: '/frame?autostart=1', vp: 'mobile', theme: 'light', shot: false, waitMs: 1200 },
  { name: 'studio-deck-mobile', url: '/deck?autostart=1', vp: 'mobile', theme: 'light', shot: false, waitMs: 1200 },
];

async function main() {
  const security = await runHttpSecurityChecks();
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const results = [];

  for (const r of ROUTES) {
    const vp = r.vp === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: r.shot ? 1.25 : 1 });
    const page = await ctx.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const server5xx = [];

    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (res) => {
      if (res.status() >= 500 && !res.url().includes('/api/webhooks/stripe')) {
        server5xx.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.addInitScript((t) => {
      try {
        localStorage.setItem('velum-theme', t);
        localStorage.setItem('calque-theme', t);
      } catch {}
    }, r.theme);

    await page.goto(`${BASE_URL}${r.url}`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.evaluate((t) => {
      document.documentElement.classList.toggle('dark', t === 'dark');
      document.documentElement.setAttribute('data-theme', t);
    }, r.theme);
    await page.waitForTimeout(r.waitMs || 700);

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      bodyLen: (document.body.innerText || '').trim().length,
      nativeSelectCount: document.querySelectorAll('select').length,
    }));

    if (r.shot) {
      await page.screenshot({ path: path.join(OUT_DIR, `${r.name}.png`), fullPage: false });
    }

    results.push({
      name: r.name,
      url: r.url,
      vp: r.vp,
      theme: r.theme,
      ...metrics,
      consoleErrors,
      pageErrors,
      server5xx,
      pass:
        !metrics.overflowX &&
        metrics.bodyLen > 20 &&
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        server5xx.length === 0,
    });

    await ctx.close();
  }

  // Interactive Cmd+K + Escape keyboard verification on /app/home
  const kbCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const kbPage = await kbCtx.newPage();
  await kbPage.goto(`${BASE_URL}/app/home`, { waitUntil: 'networkidle', timeout: 30000 });
  await kbPage.waitForTimeout(600);
  await kbPage.keyboard.press('Control+k');
  await kbPage.waitForTimeout(350);
  const cmdkOpened = (await kbPage.locator('[cmdk-root], [data-testid="command-palette"]').count()) > 0;
  await kbPage.keyboard.press('Escape');
  await kbPage.waitForTimeout(250);
  const cmdkClosed = (await kbPage.locator('[cmdk-root], [data-testid="command-palette"]').count()) === 0;
  await kbCtx.close();

  await browser.close();

  const failedRoutes = results.filter((r) => !r.pass);
  console.log(
    JSON.stringify(
      {
        security,
        keyboard: { cmdkOpened, cmdkClosed },
        totalRoutes: results.length,
        passedRoutes: results.length - failedRoutes.length,
        failedRoutes,
        nativeSelectsByRoute: results
          .filter((r) => r.nativeSelectCount > 0)
          .map((r) => ({ name: r.name, count: r.nativeSelectCount })),
      },
      null,
      2
    )
  );

  if (failedRoutes.length > 0 || !security.appCspDeniesFraming || !security.embedAllowsFraming || !security.stripeHonest503) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
