#!/usr/bin/env node
/**
 * Windows-native 60fps Studio Launch Film Renderer (inspired by cristicretu/design-eng-video).
 *
 * 1. Captures real 2x/3x Retina UI states directly from the running Next.js app via Playwright.
 * 2. Synthesizes close-mic iPhone glass & Taptic hardware foley via scripts/video/foley.py.
 * 3. Composites 60fps titanium iPhone + spring camera + frosted touch pucks + sunlit studio lighting
 *    and pipes directly to H.264 High (yuv420p, bt709, +faststart, 48kHz stereo AAC) via imageio-ffmpeg.
 *
 * Usage:
 *   node scripts/video/render-launch-film.mjs [--url http://127.0.0.1:3000]
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = process.argv.includes('--url')
  ? process.argv[process.argv.indexOf('--url') + 1]
  : 'http://127.0.0.1:3000';

const ROOT = process.cwd();
const WORK_DIR = path.join(ROOT, '.video-work');
const PUBLIC_VIDEOS = path.join(ROOT, 'public', 'videos');
const DESKTOP = path.join(process.env.USERPROFILE || ROOT, 'Desktop');

fs.mkdirSync(WORK_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_VIDEOS, { recursive: true });

function getFfmpegExe() {
  const out = execFileSync('python', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim();
  return out;
}

const FFMPEG = getFfmpegExe();
console.log('Using ffmpeg:', FFMPEG);

/**
 * Step 1: Capture clean Retina PNGs of real UI states from the redesigned landing page.
 */
async function captureStates(browser) {
  const context = await browser.newContext({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 2,
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Locate the interactive Today preview box
  const todayBox = page.locator('.diri-glow').first();
  await todayBox.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);

  const shot = async (name, locator) => {
    const file = path.join(WORK_DIR, `${name}.png`);
    await locator.screenshot({ path: file });
    return file;
  };

  // State 0: Today 1/3 (Dusk Dark)
  await shot('s0-today-1', todayBox);

  // Tap "Walk outside for 20 minutes" -> 2/3
  await page.getByRole('button', { name: 'Try marking: Walk outside for 20 minutes' }).click();
  await page.waitForTimeout(450);
  await shot('s1-today-2', todayBox);

  // Tap "Write 250 words" -> 3/3 Everything kept
  await page.getByRole('button', { name: 'Try marking: Write 250 words' }).click();
  await page.waitForTimeout(500);
  await shot('s2-today-3', todayBox);

  // Switch theme -> Neutral Dark (2nd swatch in theme group)
  const themeGroup = page.getByRole('group', { name: 'Try a theme' });
  await themeGroup.locator('button').nth(1).click();
  await page.waitForTimeout(350);
  await shot('s3-neutral-dark', todayBox);

  // Switch mode -> Light mode
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await page.waitForTimeout(350);
  await shot('s4-neutral-light', todayBox);

  // Switch back -> Dusk Dark
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await page.waitForTimeout(200);
  await themeGroup.locator('button').nth(0).click();
  await page.waitForTimeout(350);

  // Scroll to InteractiveRhythm section
  const rhythmCard = page.locator('.diri-shadow-1').first();
  await rhythmCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await shot('s5-daily-proof', rhythmCard);

  // Sunday week tab
  await page.getByText('Sunday week', { exact: true }).click();
  await page.waitForTimeout(350);
  await shot('s6-sunday-week', rhythmCard);

  // Yearly wheel (Spark 10-area) tab
  await page.getByText('Yearly wheel', { exact: true }).click();
  await page.waitForTimeout(350);
  await shot('s7-spark-wheel', rhythmCard);

  await context.close();
  console.log('Captured all 8 Retina UI states.');
}

/**
 * Step 2: Generate synchronized tactile foley audio via scripts/video/foley.py.
 */
function buildFoley() {
  const events = {
    total: 840, // 14.0s @ 60fps
    taps: [90, 180, 300, 360, 450, 540, 630],
    ticks: [96, 186, 306, 366, 456, 546, 636],
    chimes: [
      [92, 587.33],
      [302, 523.25],
    ],
    chords: [184], // 3/3 Everything kept
  };
  const eventsPath = path.join(WORK_DIR, 'events.json');
  const wavPath = path.join(WORK_DIR, 'audio.wav');
  fs.writeFileSync(eventsPath, JSON.stringify(events, null, 2));
  execFileSync('python', [path.join(ROOT, 'scripts', 'video', 'foley.py'), eventsPath, wavPath, '--peak-db', '-14.0'], {
    stdio: 'inherit',
  });
  return wavPath;
}

/**
 * Step 3: Build self-contained 60fps Canvas studio HTML for deterministic frame rendering.
 */
function buildStudioHtml(width, height, isTall) {
  const names = [
    's0-today-1',
    's1-today-2',
    's2-today-3',
    's3-neutral-dark',
    's4-neutral-light',
    's5-daily-proof',
    's6-sunday-week',
    's7-spark-wheel',
  ];
  const dataUrls = Object.fromEntries(
    names.map((n) => [n, 'data:image/png;base64,' + fs.readFileSync(path.join(WORK_DIR, `${n}.png`)).toString('base64')])
  );

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: #ECECF1; }
  canvas { display: block; width: ${width}px; height: ${height}px; }
</style>
</head>
<body>
<canvas id="c" width="${width}" height="${height}"></canvas>
<script>
const W = ${width}, H = ${height}, TALL = ${isTall};
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const SOURCES = ${JSON.stringify(dataUrls)};
const IMGS = {};

window.__ready = Promise.all(
  Object.entries(SOURCES).map(([k, src]) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { IMGS[k] = img; res(); };
    img.src = src;
  }))
);

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOutCubic(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2; }
function lerp(a, b, t) { return a + (b - a) * t; }

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawPhoneScreen(img, screenX, screenY, screenW, screenH, bgHex, alpha) {
  if (!img || alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRectPath(ctx, screenX, screenY, screenW, screenH, screenW * 0.115);
  ctx.clip();
  ctx.fillStyle = bgHex;
  ctx.fillRect(screenX, screenY, screenW, screenH);

  // Status bar (iOS 9:41 + signal/battery)
  const isLight = bgHex === '#F7F7FA';
  ctx.fillStyle = isLight ? 'rgba(20,20,26,0.85)' : 'rgba(244,242,253,0.9)';
  ctx.font = '600 ' + Math.round(screenW * 0.036) + 'px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('9:41', screenX + screenW * 0.075, screenY + screenW * 0.078);

  // Draw real captured UI image centered below Dynamic Island
  const padX = screenW * 0.035;
  const topY = screenY + screenW * 0.14;
  const availW = screenW - padX * 2;
  const availH = screenH - (topY - screenY) - screenW * 0.1;
  const imgAspect = img.width / img.height;
  let drawW = availW;
  let drawH = drawW / imgAspect;
  if (drawH > availH) {
    drawH = availH;
    drawW = drawH * imgAspect;
  }
  const dx = screenX + (screenW - drawW) / 2;
  const dy = topY + Math.max(0, (availH - drawH) * 0.25);
  ctx.drawImage(img, dx, dy, drawW, drawH);

  // Home indicator bar
  const barW = screenW * 0.34;
  const barH = Math.max(4, screenW * 0.011);
  roundRectPath(ctx, screenX + (screenW - barW) / 2, screenY + screenH - barH * 3.2, barW, barH, barH / 2);
  ctx.fillStyle = isLight ? 'rgba(20,20,26,0.32)' : 'rgba(255,255,255,0.35)';
  ctx.fill();

  ctx.restore();
}

function drawTouchPuck(x, y, progress) {
  if (progress <= 0 || progress >= 1) return;
  const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
  const r = lerp(26, 44, easeOutCubic(progress));
  ctx.save();
  ctx.globalAlpha = fade * 0.9;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();
  ctx.restore();
}

window.__renderFrame = function(frame) {
  const t = frame / 60.0;

  // 1. Studio tabletop backdrop + subtle moving sunlit gobo wash
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#F3F3F7');
  bgGrad.addColorStop(0.5, '#E9E9F0');
  bgGrad.addColorStop(1, '#DFDFE8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle sunlit radial gobo sweep
  const goboX = lerp(W * 0.25, W * 0.78, t / 14.0);
  const gobo = ctx.createRadialGradient(goboX, H * 0.22, 40, goboX, H * 0.22, W * 0.65);
  gobo.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  gobo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gobo;
  ctx.fillRect(0, 0, W, H);

  // End card transition (11.6s -> 14.0s)
  const endMix = easeInOutCubic((t - 11.6) / 0.65);

  if (endMix < 0.999) {
    // Camera choreography: smooth spring zoom & subtle editorial tilt
    let camScale = 1.0;
    let camX = 0;
    let camY = 0;
    let rot = 0;

    // Entrance glide (0 -> 1.1s)
    const enter = easeOutCubic(t / 1.1);
    camScale = lerp(1.16, 1.03, enter);
    camY = lerp(50, 0, enter);
    rot = lerp(-0.045, -0.015, enter);

    // Subtle zoom in for promise taps (1.2s -> 3.6s)
    if (t >= 1.1 && t < 4.3) {
      const zIn = easeInOutCubic((t - 1.1) / 0.65);
      const zOut = easeInOutCubic((t - 3.4) / 0.8);
      const z = zIn * (1 - zOut);
      camScale = lerp(1.03, 1.18, z);
      camY = lerp(0, -45, z);
      rot = lerp(-0.015, 0.012, z);
    } else if (t >= 4.3 && t < 7.2) {
      const p = easeInOutCubic((t - 4.3) / 0.8);
      camScale = lerp(1.03, 1.01, p);
      rot = lerp(-0.015, 0.018, p);
    } else if (t >= 7.2) {
      const p = easeInOutCubic((t - 7.2) / 0.9);
      camScale = lerp(1.01, 1.06, p);
      rot = lerp(0.018, 0.0, p);
    }

    ctx.save();
    ctx.translate(W / 2 + camX, H / 2 + camY);
    ctx.scale(camScale, camScale);
    ctx.rotate(rot);

    // Phone geometry
    const phoneH = TALL ? H * 0.72 : H * 0.84;
    const phoneW = phoneH * (430 / 880);
    const px = -phoneW / 2;
    const py = -phoneH / 2;
    const outerR = phoneW * 0.145;
    const bezel = phoneW * 0.032;

    // Multi-tier studio shadow
    ctx.save();
    ctx.shadowColor = 'rgba(18, 16, 36, 0.24)';
    ctx.shadowBlur = 64;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 30;
    roundRectPath(ctx, px, py, phoneW, phoneH, outerR);
    ctx.fillStyle = '#242329';
    ctx.fill();
    ctx.restore();

    // Machined titanium outer rail
    const railGrad = ctx.createLinearGradient(px, py, px + phoneW, py + phoneH);
    railGrad.addColorStop(0, '#5B5966');
    railGrad.addColorStop(0.25, '#2C2B33');
    railGrad.addColorStop(0.6, '#4A4854');
    railGrad.addColorStop(1, '#1C1B21');
    roundRectPath(ctx, px, py, phoneW, phoneH, outerR);
    ctx.fillStyle = railGrad;
    ctx.fill();

    // Inner black glass surround
    roundRectPath(ctx, px + 3, py + 3, phoneW - 6, phoneH - 6, outerR - 3);
    ctx.fillStyle = '#0A0A0D';
    ctx.fill();

    const sx = px + bezel;
    const sy = py + bezel;
    const sw = phoneW - bezel * 2;
    const sh = phoneH - bezel * 2;

    // Scene timeline (14s total):
    // 0.0-1.5s: s0 (Today 1/3)
    // 1.5-3.0s: s1 (Today 2/3)
    // 3.0-5.0s: s2 (Today 3/3 Everything kept)
    // 5.0-6.0s: s3 (Neutral Dark)
    // 6.0-7.4s: s4 (Neutral Light)
    // 7.4-9.0s: s5 (Daily Proof)
    // 9.0-10.4s: s6 (Sunday Week)
    // 10.4-11.8s: s7 (Spark 10-Area Wheel)
    const scenes = [
      { start: 0.0,  img: IMGS['s0-today-1'],      bg: '#151029', caption: 'Two minutes a day' },
      { start: 1.5,  img: IMGS['s1-today-2'],      bg: '#151029', caption: 'Tap once. Card fills.' },
      { start: 3.0,  img: IMGS['s2-today-3'],      bg: '#151029', caption: 'Everything kept' },
      { start: 5.0,  img: IMGS['s3-neutral-dark'], bg: '#161617', caption: 'OKLCH themes' },
      { start: 6.0,  img: IMGS['s4-neutral-light'],bg: '#F7F7FA', caption: 'Dark and light' },
      { start: 7.4,  img: IMGS['s5-daily-proof'],  bg: '#151029', caption: 'A miss is data' },
      { start: 9.0,  img: IMGS['s6-sunday-week'],  bg: '#151029', caption: 'Every Sunday, at a glance' },
      { start: 10.4, img: IMGS['s7-spark-wheel'],  bg: '#151029', caption: 'Classic 8 or Spark 10 wheel' },
    ];

    let idx = 0;
    for (let i = scenes.length - 1; i >= 0; i--) {
      if (t >= scenes[i].start) { idx = i; break; }
    }
    const cur = scenes[idx];
    const prev = idx > 0 ? scenes[idx - 1] : null;
    const xfade = prev ? easeOutCubic((t - cur.start) / 0.24) : 1.0;

    if (prev && xfade < 1) {
      drawPhoneScreen(prev.img, sx, sy, sw, sh, prev.bg, 1.0);
    }
    drawPhoneScreen(cur.img, sx, sy, sw, sh, cur.bg, xfade);

    // Dynamic Island
    const diW = sw * 0.29;
    const diH = sw * 0.072;
    roundRectPath(ctx, sx + (sw - diW) / 2, sy + sw * 0.032, diW, diH, diH / 2);
    ctx.fillStyle = '#070709';
    ctx.fill();

    // Subtle specular glass sheen across screen
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, sw * 0.115);
    ctx.clip();
    const sheen = ctx.createLinearGradient(sx, sy, sx + sw * 0.85, sy + sh * 0.45);
    sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();

    // Frosted touch pucks synced to tap frames
    const tapCoords = [
      { f: 90,  x: sx + sw * 0.82, y: sy + sh * 0.56 }, // Walk outside
      { f: 180, x: sx + sw * 0.82, y: sy + sh * 0.72 }, // Write 250 words
      { f: 300, x: sx + sw * 0.36, y: sy + sh * 0.88 }, // Neutral theme
      { f: 360, x: sx + sw * 0.62, y: sy + sh * 0.88 }, // Light mode
    ];
    for (const tc of tapCoords) {
      const p = (frame - tc.f) / 24.0;
      if (p > 0 && p < 1) drawTouchPuck(tc.x, tc.y, p);
    }

    ctx.restore();

    // Quiet editorial caption in wide/tall margins (zero slop, pure orientation)
    if (!TALL) {
      ctx.save();
      ctx.globalAlpha = 1 - endMix;
      ctx.fillStyle = '#1C1637';
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(cur.caption, 88, H - 72);
      ctx.fillStyle = '#635C84';
      ctx.font = '400 15px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.fillText('Identity Shifter', 88, H - 46);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 1 - endMix;
      ctx.fillStyle = '#1C1637';
      ctx.font = '600 32px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cur.caption, W / 2, H - 120);
      ctx.restore();
    }
  }

  // Editorial end card (Dusk dark obsidian, razor-sharp typography)
  if (endMix > 0.001) {
    ctx.save();
    ctx.globalAlpha = endMix;
    ctx.fillStyle = '#0F0B1E';
    ctx.fillRect(0, 0, W, H);

    // Subtle radial top glow matching diri-glow
    const glow = ctx.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.35, W * 0.55);
    glow.addColorStop(0, 'rgba(167, 139, 250, 0.14)');
    glow.addColorStop(1, 'rgba(15, 11, 30, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#F4F2FD';
    ctx.font = (TALL ? '600 44px' : '600 56px') + ' -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('See what you actually did.', W / 2, H / 2 - 12);

    ctx.fillStyle = '#9F98C4';
    ctx.font = (TALL ? '400 21px' : '400 22px') + ' -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    ctx.fillText('Two minutes a day · Private by default', W / 2, H / 2 + 36);
    ctx.restore();
  }
};
</script>
</body>
</html>`;
}

async function renderVideo(browser, { width, height, isTall, outPath, posterPath, audioWav }) {
  const totalFrames = 840; // 14s @ 60fps
  const htmlPath = path.join(WORK_DIR, `studio-${isTall ? 'tall' : 'wide'}.html`);
  fs.writeFileSync(htmlPath, buildStudioHtml(width, height, isTall));

  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.evaluate(() => window.__ready);

  // Spawn ffmpeg receiving raw PNG stream at 60fps + audio WAV
  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', '60',
    '-i', 'pipe:0',
    '-i', audioWav,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-profile:v', 'high',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-colorspace', 'bt709',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    '-shortest',
    outPath,
  ];
  const ff = spawn(FFMPEG, ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });

  const cdp = await context.newCDPSession(page);
  for (let f = 0; f < totalFrames; f++) {
    await page.evaluate((idx) => window.__renderFrame(idx), f);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(data, 'base64');
    if (posterPath && f === 190) {
      fs.writeFileSync(posterPath, buf);
    }
    if (!ff.stdin.write(buf)) {
      await new Promise((res) => ff.stdin.once('drain', res));
    }
    if (f % 120 === 0) console.log(`[${isTall ? 'tall' : 'wide'}] frame ${f}/${totalFrames}`);
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`)))));
  await context.close();
  console.log(`Rendered ${outPath}`);
}

async function launchBrowser() {
  for (const opts of [{ headless: true, channel: 'chrome' }, { headless: true, channel: 'msedge' }, { headless: true }]) {
    try {
      return await chromium.launch(opts);
    } catch {
      // try next installed browser channel
    }
  }
  throw new Error('No Chromium/Chrome/Edge browser found. Run: npx playwright install chromium');
}

async function main() {
  const tallOnly = process.argv.includes('--tall-only');
  const browser = await launchBrowser();
  try {
    if (!tallOnly) await captureStates(browser);
    const audioWav = tallOnly ? path.join(WORK_DIR, 'audio.wav') : buildFoley();

    if (!tallOnly) {
      const wideOut = path.join(PUBLIC_VIDEOS, 'demo-wide.mp4');
      const posterOut = path.join(PUBLIC_VIDEOS, 'demo-poster.png');
      await renderVideo(browser, {
        width: 1280,
        height: 720,
        isTall: false,
        outPath: wideOut,
        posterPath: posterOut,
        audioWav,
      });
      fs.copyFileSync(wideOut, path.join(DESKTOP, 'identity-shift-launch-wide.mp4'));
    }

    const tallOut = path.join(DESKTOP, 'identity-shift-launch-tall.mp4');
    await renderVideo(browser, {
      width: 720,
      height: 1280,
      isTall: true,
      outPath: tallOut,
      posterPath: null,
      audioWav,
    });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

