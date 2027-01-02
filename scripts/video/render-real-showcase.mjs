#!/usr/bin/env node
/**
 * 56-Second Real-App 3D Studio Showcase Renderer (Desktop 16:9 + Mobile 9:16).
 *
 * Captures 100% real Retina UI screenshots from the running Next.js application
 * using a temporary seeded demo account, deletes the demo account immediately
 * after capture, and composites both 60fps 3D studio showcase films with
 * synchronized procedural foley audio.
 *
 * Usage:
 *   node scripts/video/render-real-showcase.mjs --capture-only
 *   node scripts/video/render-real-showcase.mjs --preview
 *   node scripts/video/render-real-showcase.mjs --skip-capture
 *   node scripts/video/render-real-showcase.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const VIDEO_DIR = path.join(ROOT, 'scripts', 'video');
const WORK_DIR = path.join(ROOT, '.video-work');
const THREE_PKG_DIR = path.join(WORK_DIR, 'three-pkg');
const THREE_DIR = path.join(THREE_PKG_DIR, 'node_modules', 'three');
const CAPTURES_DIR = path.join(WORK_DIR, 'real-captures');
const PUBLIC_VIDEOS = path.join(ROOT, 'public', 'videos');
const DESKTOP = path.join(process.env.USERPROFILE || ROOT, 'Desktop');

const CAPTURE_ONLY = process.argv.includes('--capture-only');
const SKIP_CAPTURE = process.argv.includes('--skip-capture');
const PREVIEW = process.argv.includes('--preview');
const DESKTOP_ONLY = process.argv.includes('--desktop-only');
const MOBILE_ONLY = process.argv.includes('--mobile-only');
const URL_ARG_IDX = process.argv.indexOf('--url');
const EXTERNAL_URL = URL_ARG_IDX >= 0 ? process.argv[URL_ARG_IDX + 1] : null;
const APP_PORT = 3099;
const APP_URL = EXTERNAL_URL || `http://127.0.0.1:${APP_PORT}`;

const FPS = 60;
const TOTAL_SEC = 56;
const TOTAL_FRAMES = TOTAL_SEC * FPS; // 3360 frames = 56.0s nonstop
const WORKERS = 3;

const STORAGE_KEY = 'identity-shift.theme.v1';

fs.mkdirSync(WORK_DIR, { recursive: true });
fs.mkdirSync(CAPTURES_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_VIDEOS, { recursive: true });

function getFfmpegExe() {
  return execFileSync('python', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim();
}

function ensureThree() {
  if (fs.existsSync(path.join(THREE_DIR, 'build', 'three.module.js'))) return;
  console.log('Installing three.js into .video-work/three-pkg...');
  fs.mkdirSync(THREE_PKG_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(THREE_PKG_DIR, 'package.json'),
    JSON.stringify({ name: 'three-pkg', private: true }, null, 2)
  );
  execFileSync('npm', ['install', '--no-audit', '--no-fund', 'three'], {
    cwd: THREE_PKG_DIR,
    stdio: 'inherit',
    shell: true,
  });
}

async function waitForServer(url, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status >= 200 && res.status < 500) return true;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`Server at ${url} did not start within ${timeoutMs}ms`);
}

function startNextServer() {
  if (EXTERNAL_URL) return null;
  console.log(`Starting Next.js dev server on ${APP_URL}...`);
  const proc = spawn('npx', ['next', 'dev', '--port', String(APP_PORT), '--hostname', '127.0.0.1'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });
  proc.stdout.on('data', (d) => {
    const s = d.toString();
    if (s.includes('Ready') || s.includes('Error')) process.stdout.write(`[next] ${s}`);
  });
  proc.stderr.on('data', (d) => {
    const s = d.toString();
    if (s.includes('Error') || s.includes('EADDRINUSE')) process.stderr.write(`[next] ${s}`);
  });
  return proc;
}

function killProc(proc) {
  if (!proc) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    // ignore already exited
  }
}

async function launchBrowser() {
  const args = ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle'];
  for (const opts of [
    { headless: true, channel: 'chrome', args },
    { headless: true, channel: 'msedge', args },
    { headless: true, args },
  ]) {
    try {
      return await chromium.launch(opts);
    } catch {
      // try next
    }
  }
  throw new Error('No Chrome/Edge/Chromium found.');
}

async function normCenter(locator, viewport) {
  try {
    const box = await locator.boundingBox();
    if (!box) return null;
    return {
      x: Number(((box.x + box.width / 2) / viewport.width).toFixed(4)),
      y: Number(((box.y + box.height / 2) / viewport.height).toFixed(4)),
    };
  } catch {
    return null;
  }
}

async function waitPageSettled(page, ms = 450) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ms);
}

async function setTheme(page, theme) {
  await page.evaluate(
    ([key, val]) => {
      localStorage.setItem(key, JSON.stringify(val));
    },
    [STORAGE_KEY, theme]
  );
}

async function captureMode(browser, mode, storageState, email) {
  const isMobile = mode === 'mobile';
  const viewport = isMobile ? { width: 430, height: 932 } : { width: 1440, height: 900 };
  const outDir = path.join(CAPTURES_DIR, mode);
  fs.mkdirSync(outDir, { recursive: true });

  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    storageState,
    colorScheme: 'light',
  });
  // Hide Next.js dev indicator badge in screenshots so real UI captures are production-clean
  await context.addInitScript(() => {
    const hideDevTools = () => {
      if (document.getElementById('__hide-next-dev')) return;
      const st = document.createElement('style');
      st.id = '__hide-next-dev';
      st.textContent = 'nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; visibility: hidden !important; opacity: 0 !important; }';
      (document.head || document.documentElement).appendChild(st);
    };
    if (document.head || document.documentElement) hideDevTools();
    document.addEventListener('DOMContentLoaded', hideDevTools);
  });
  const page = await context.newPage();
  const taps = {};

  const shot = async (name, fullPage = false) => {
    await page.evaluate(() => {
      const st = document.getElementById('__hide-next-dev');
      if (!st) {
        const s = document.createElement('style');
        s.id = '__hide-next-dev';
        s.textContent = 'nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; visibility: hidden !important; opacity: 0 !important; }';
        (document.head || document.documentElement).appendChild(s);
      }
    }).catch(() => {});
    const file = path.join(outDir, `${name}.png`);
    await page.screenshot({ path: file, fullPage });
    console.log(`[capture:${mode}] ${name}.png`);
  };

  // Start in Light Dusk
  await page.goto(`${APP_URL}/auth/sign-in`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await setTheme(page, { mode: 'light', preset: 'dusk', tintSurfaces: true });

  // 01-today-1: Light Dusk, 1/3 kept
  await page.goto(`${APP_URL}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await shot('01-today-1');

  // 02-today-2: Mark "Write 250 words" (wait for animation & confirm aria-pressed="true")
  const markWriteBtn = page.getByRole('button', { name: 'Kept today: Write 250 words' }).first();
  await markWriteBtn.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  if (await markWriteBtn.count()) {
    await markWriteBtn.scrollIntoViewIfNeeded().catch(() => {});
    if ((await markWriteBtn.getAttribute('aria-pressed')) !== 'true') {
      taps.promise2 = await normCenter(markWriteBtn, viewport);
      await markWriteBtn.click();
    }
    await page.waitForTimeout(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
  }
  await shot('02-today-2');

  // 03-today-3: Mark "Phone in kitchen by 10 PM" (3/3 Everything kept!)
  const markPhoneBtn = page.getByRole('button', { name: 'Kept today: Phone in kitchen by 10 PM' }).first();
  await markPhoneBtn.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  if (await markPhoneBtn.count()) {
    await markPhoneBtn.scrollIntoViewIfNeeded().catch(() => {});
    if ((await markPhoneBtn.getAttribute('aria-pressed')) !== 'true') {
      taps.promise3 = await normCenter(markPhoneBtn, viewport);
      await markPhoneBtn.click();
    }
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
  }
  await shot('03-today-3');

  // 04-finish-1: /dashboard/finish initial
  await page.goto(`${APP_URL}/dashboard/finish`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('04-finish-1');

  // 05-finish-2: select energy 4/5 and type a 1-line proof
  const energy4Btn = page.getByRole('button', { name: /^4\b/i }).or(page.getByRole('radio', { name: /^4\b/i })).first();
  if (await energy4Btn.count()) {
    taps.energy4 = await normCenter(energy4Btn, viewport);
    await energy4Btn.click().catch(() => {});
  }
  const winInput = page.locator('input[type="text"], textarea').first();
  if (await winInput.count()) {
    await winInput.fill('Walked before screens and finished 310 words before noon.').catch(() => {});
  }
  await page.waitForTimeout(450);
  await shot('05-finish-2');

  // 06-sprint: fullPage
  await page.goto(`${APP_URL}/dashboard/sprint`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('06-sprint', true);

  // 07-start: fullPage
  await page.goto(`${APP_URL}/dashboard/start`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('07-start', true);

  // 08-days
  await page.goto(`${APP_URL}/dashboard/days`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('08-days');

  // 09-days-sheet: click first logged day row to open DaySheet
  const dayBtn = page.locator('main button').filter({ hasText: /Walk|Write|3\/3|2\/3|Yesterday|Mon|Tue|Wed|Thu|Fri|Sat|Sun/i }).first();
  if (await dayBtn.count()) {
    taps.dayRow = await normCenter(dayBtn, viewport);
    await dayBtn.click().catch(() => {});
    await page.waitForTimeout(550);
  }
  await shot('09-days-sheet');

  // 10-weekly
  await page.goto(`${APP_URL}/dashboard/weekly`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('10-weekly', true);

  // 11-monthly
  await page.goto(`${APP_URL}/dashboard/monthly`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('11-monthly', true);

  // 12-statistics (fullPage for smooth scroll glide)
  await page.goto(`${APP_URL}/dashboard/statistics`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot('12-statistics', true);

  // 13-year (fullPage for IdentityCard + YearWheel + YearGoals + YearDays)
  await page.goto(`${APP_URL}/dashboard/year`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot('13-year', true);

  // 14-settings-light: /account/settings/appearance in Light Dusk
  await page.goto(`${APP_URL}/account/settings/appearance`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(550);
  await shot('14-settings-light');

  // 15-settings-dark: click Dark mode segmented option and verify dark mode is active
  const darkLabel = page.getByText('Dark', { exact: true }).first();
  if (await darkLabel.count()) {
    taps.darkBtn = await normCenter(darkLabel, viewport);
    await darkLabel.click().catch(() => {});
    await page.waitForTimeout(450);
  }
  const isDarkNow = await page.evaluate(() => document.documentElement.classList.contains('dark') || document.documentElement.dataset.mode === 'dark');
  if (!isDarkNow) {
    await setTheme(page, { mode: 'dark', preset: 'dusk', tintSurfaces: true });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(550);
  }
  await shot('15-settings-dark');

  // 16-settings-theme: click Tokyo Night theme radio
  const tokyoLabel = page.locator('label').filter({ hasText: /Tokyo Night/i }).first();
  if (await tokyoLabel.count()) {
    taps.themeBtn = await normCenter(tokyoLabel, viewport);
    await tokyoLabel.click().catch(() => {});
    await page.waitForTimeout(500);
  } else {
    await setTheme(page, { mode: 'dark', preset: 'tokyo-night', tintSurfaces: true });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(550);
  }
  await shot('16-settings-theme');

  // Switch back to Dusk Dark for the final shot
  const duskLabel = page.locator('label').filter({ hasText: /Dusk/i }).first();
  if (await duskLabel.count()) {
    await duskLabel.click().catch(() => {});
    await page.waitForTimeout(350);
  }
  await setTheme(page, { mode: 'dark', preset: 'dusk', tintSurfaces: true });

  if (isMobile) {
    // 17-settings-main on mobile
    await page.goto(`${APP_URL}/account/settings`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await shot('17-settings-main');
  } else {
    // 17-palette on desktop: Dark Dusk Today + Command Palette open (Ctrl+K)
    await page.goto(`${APP_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(450);
    await shot('17-palette');
  }

  fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({ mode, viewport, taps, email }, null, 2));
  await context.close();
}

async function runCaptures(browser) {
  const email = `showcase-${Date.now()}@example.com`;
  const password = `DemoPass!${Math.random().toString(36).slice(2, 10)}A1`;
  let cleaned = false;

  const doCleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      execFileSync('node', [path.join(VIDEO_DIR, 'demo-seed.mjs'), 'cleanup', email], { stdio: 'inherit' });
    } catch (err) {
      console.error('Cleanup warning:', err.message);
    }
  };

  try {
    console.log(`Signing up temporary demo account: ${email}`);
    const authCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const authPage = await authCtx.newPage();
    await authPage.goto(`${APP_URL}/auth/sign-up`, { waitUntil: 'networkidle' });
    await authPage.waitForTimeout(500);

    const nameField = authPage.getByLabel(/name/i).first();
    if (await nameField.count()) await nameField.fill('Alex');
    await authPage.getByLabel(/email/i).first().fill(email);
    await authPage.getByLabel(/password/i).first().fill(password);

    // Block /dashboard during sign-up so Next.js doesn't cache an empty pre-seed dashboard!
    await authPage.route('**/dashboard**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body>signed-up</body></html>' }));

    const submitBtn = authPage.getByRole('button', { name: /create account|sign up|continue/i }).first();
    await submitBtn.click();

    // Wait for redirect away from /auth/sign-up
    await authPage.waitForURL((u) => !u.pathname.includes('/auth/sign-up'), { timeout: 25000 });
    await authPage.waitForTimeout(500);
    console.log('Signed up successfully (intercepted pre-seed dashboard):', authPage.url());

    const storageState = await authCtx.storageState();
    await authCtx.close();

    // Seed rich realistic 2026/2027 data
    execFileSync('node', [path.join(VIDEO_DIR, 'demo-seed.mjs'), 'seed', email], { stdio: 'inherit' });

    // Capture Desktop
    await captureMode(browser, 'desktop', storageState, email);

    // Reset today's promise logs so Mobile also starts at 1/3 kept
    execFileSync('node', [path.join(VIDEO_DIR, 'demo-seed.mjs'), 'reset-today', email], { stdio: 'inherit' });

    // Capture Mobile
    await captureMode(browser, 'mobile', storageState, email);

    // Immediately clean up temporary demo account before video encoding begins
    doCleanup();
  } finally {
    doCleanup();
  }
}

function buildFoley() {
  const f = (sec) => Math.round(sec * FPS);
  const events = {
    total: TOTAL_FRAMES,
    pulses: [f(0.1), f(8.5), f(14.0), f(20.5), f(26.5), f(33.5), f(39.0), f(46.5), f(53.5)],
    whooshes: [f(8.2), f(13.7), f(17.3), f(20.2), f(26.2), f(29.7), f(33.2), f(38.7), f(46.2), f(51.5)],
    taps: [
      f(2.7),   // Promise 2 kept
      f(5.1),   // Promise 3 kept
      f(10.5),  // Energy 4/5
      f(22.9),  // Open DaySheet
      f(48.1),  // Dark mode
      f(50.0),  // OKLCH theme
    ],
    ticks: [f(2.8), f(5.2), f(10.6), f(23.0), f(48.2), f(50.1)],
    chimes: [
      [f(2.78), 523.25],
      [f(10.58), 587.33],
      [f(23.02), 493.88],
      [f(48.18), 523.25],
      [f(50.12), 659.25],
    ],
    chords: [
      f(5.22),  // 3/3 Everything kept!
      f(53.65), // Outro 3-arc ring draw-in
    ],
  };
  const eventsPath = path.join(WORK_DIR, 'real-showcase-events.json');
  const wavPath = path.join(WORK_DIR, 'real-showcase-audio.wav');
  fs.writeFileSync(eventsPath, JSON.stringify(events, null, 2));
  execFileSync('python', [path.join(VIDEO_DIR, 'foley.py'), eventsPath, wavPath, '--peak-db', '-14.0'], {
    stdio: 'inherit',
  });
  return wavPath;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
};

function startStudioServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let abs;
      if (urlPath.startsWith('/three/')) {
        abs = path.join(THREE_DIR, urlPath.slice('/three/'.length));
      } else if (urlPath.startsWith('/captures/')) {
        abs = path.join(CAPTURES_DIR, urlPath.slice('/captures/'.length));
      } else {
        abs = path.join(VIDEO_DIR, urlPath.replace(/^\/+/, ''));
      }
      if (!abs || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream' });
      fs.createReadStream(abs).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function runPreview(browser, port) {
  const outDir = path.join(WORK_DIR, 'preview-real');
  fs.mkdirSync(outDir, { recursive: true });
  const shots = [
    [6.0, '01_today_kept'],
    [11.5, '02_finish'],
    [15.8, '03_sprint'],
    [24.0, '04_days_sheet'],
    [28.0, '05_weekly'],
    [36.0, '06_stats'],
    [41.0, '07_year_wheel'],
    [49.0, '08_dark_mode'],
    [52.6, '09_final_shot'],
    [54.8, '10_outro'],
  ];

  for (const mode of ['desktop', 'mobile']) {
    const w = mode === 'mobile' ? 720 : 1280;
    const h = mode === 'mobile' ? 1280 : 720;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/real-studio.html?mode=${mode}&w=${w}&h=${h}`, { waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.__ready || window.__initError), null, { timeout: 25000 });
    const initErr = await page.evaluate(() => window.__initError || null);
    if (initErr) throw new Error(`Studio init failed (${mode}): ${initErr}`);

    for (const [sec, name] of shots) {
      await page.evaluate((idx) => window.__renderFrame(idx), Math.round(sec * FPS));
      const file = path.join(outDir, `${mode}_${name}.png`);
      await page.screenshot({ path: file });
      console.log(`Preview: ${file}`);
    }
    await ctx.close();
  }
}

async function renderChunk(browser, port, { mode, width, height, label, startFrame, endFrame, chunkPath, posterPath, posterFrame, ffmpeg }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/real-studio.html?mode=${mode}&w=${width}&h=${height}`, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__ready || window.__initError), null, { timeout: 25000 });
  const initErr = await page.evaluate(() => window.__initError || null);
  if (initErr) throw new Error(`Studio init failed (${mode}): ${initErr}`);

  const ff = spawn(ffmpeg, [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', String(FPS),
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-profile:v', 'high',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-colorspace', 'bt709',
    chunkPath,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let errOut = '';
  ff.stderr.on('data', (d) => { errOut += d.toString().slice(-400); });

  const cdp = await ctx.newCDPSession(page);
  for (let f = startFrame; f < endFrame; f++) {
    await page.evaluate((idx) => window.__renderFrame(idx), f);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
    const buf = Buffer.from(data, 'base64');
    if (posterPath && f === posterFrame) {
      const pngShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(posterPath, Buffer.from(pngShot.data, 'base64'));
    }
    if (!ff.stdin.write(buf)) {
      await new Promise((res) => ff.stdin.once('drain', res));
    }
    if ((f - startFrame) % 300 === 0) {
      console.log(`[${label}] frames ${f}/${endFrame}`);
    }
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg chunk failed (${code}): ${errOut}`)))));
  await ctx.close();
}

async function renderFormat(browser, port, { mode, width, height, outPath, desktopCopyPath, posterPath, audioWav, ffmpeg }) {
  const chunkSize = Math.ceil(TOTAL_FRAMES / WORKERS);
  const chunks = [];
  for (let i = 0; i < WORKERS; i++) {
    const startFrame = i * chunkSize;
    const endFrame = Math.min(TOTAL_FRAMES, (i + 1) * chunkSize);
    chunks.push({ i, startFrame, endFrame, chunkPath: path.join(WORK_DIR, `real-${mode}-chunk-${i}.mp4`) });
  }

  await Promise.all(
    chunks.map((c) =>
      renderChunk(browser, port, {
        mode,
        width,
        height,
        label: `${mode}#${c.i}`,
        startFrame: c.startFrame,
        endFrame: c.endFrame,
        chunkPath: c.chunkPath,
        posterPath: c.i === 0 ? posterPath : null,
        posterFrame: Math.round(6.0 * FPS),
        ffmpeg,
      })
    )
  );

  const listFile = path.join(WORK_DIR, `real-${mode}-concat.txt`);
  fs.writeFileSync(listFile, chunks.map((c) => `file '${c.chunkPath.replace(/\\/g, '/')}'`).join('\n'));

  execFileSync(ffmpeg, [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', listFile,
    '-i', audioWav,
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    '-shortest',
    outPath,
  ], { stdio: 'inherit' });

  fs.copyFileSync(outPath, desktopCopyPath);
  console.log(`Rendered ${TOTAL_SEC}s 60fps ${mode}: ${outPath} & ${desktopCopyPath}`);
}

async function main() {
  ensureThree();
  const browser = await launchBrowser();
  let nextProc = null;

  try {
    if (!SKIP_CAPTURE) {
      let running = false;
      try {
        const res = await fetch(APP_URL, { redirect: 'manual' });
        running = res.status >= 200 && res.status < 500;
      } catch {
        running = false;
      }
      if (!running) {
        nextProc = startNextServer();
        await waitForServer(APP_URL, 90000);
      }
      await runCaptures(browser);
      killProc(nextProc);
      nextProc = null;
    }

    if (CAPTURE_ONLY) return;

    const { srv, port } = await startStudioServer();
    try {
      if (PREVIEW) {
        await runPreview(browser, port);
        return;
      }

      const ffmpeg = getFfmpegExe();
      const audioWav = buildFoley();

      if (!MOBILE_ONLY) {
        await renderFormat(browser, port, {
          mode: 'desktop',
          width: 1280,
          height: 720,
          outPath: path.join(PUBLIC_VIDEOS, 'showcase-desktop.mp4'),
          desktopCopyPath: path.join(DESKTOP, 'identity-shift-showcase-desktop.mp4'),
          posterPath: path.join(PUBLIC_VIDEOS, 'showcase-desktop-poster.png'),
          audioWav,
          ffmpeg,
        });
      }

      if (!DESKTOP_ONLY) {
        await renderFormat(browser, port, {
          mode: 'mobile',
          width: 720,
          height: 1280,
          outPath: path.join(PUBLIC_VIDEOS, 'showcase-mobile.mp4'),
          desktopCopyPath: path.join(DESKTOP, 'identity-shift-showcase-mobile.mp4'),
          posterPath: path.join(PUBLIC_VIDEOS, 'showcase-mobile-poster.png'),
          audioWav,
          ffmpeg,
        });
      }
    } finally {
      srv.close();
    }
  } finally {
    killProc(nextProc);
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
