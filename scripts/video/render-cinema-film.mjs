#!/usr/bin/env node
/**
 * 90-Second Dark-Studio 3D WebGL2 Cinema Launch Film Renderer (Windows-native, parallel chunked).
 *
 * Usage:
 *   node scripts/video/render-cinema-film.mjs --preview   # Fast keyframe QA PNGs into .video-work/preview/
 *   node scripts/video/render-cinema-film.mjs             # Full 90s 60fps wide + tall renders w/ foley
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const VIDEO_DIR = path.join(ROOT, 'scripts', 'video');
const WORK_DIR = path.join(ROOT, '.video-work');
const THREE_DIR = path.join(WORK_DIR, 'three-pkg', 'node_modules', 'three');
const PUBLIC_VIDEOS = path.join(ROOT, 'public', 'videos');
const DESKTOP = path.join(process.env.USERPROFILE || ROOT, 'Desktop');
const PREVIEW = process.argv.includes('--preview');
const WIDE_ONLY = process.argv.includes('--wide-only');
const TALL_ONLY = process.argv.includes('--tall-only');

const FPS = 60;
const TOTAL_SEC = 36;
const TOTAL_FRAMES = TOTAL_SEC * FPS; // 2160 frames = 36.0s nonstop continuous action!
const WORKERS = 3;

fs.mkdirSync(WORK_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_VIDEOS, { recursive: true });

function getFfmpegExe() {
  return execFileSync('python', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim();
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const abs = urlPath.startsWith('/three/')
        ? path.join(THREE_DIR, urlPath.slice('/three/'.length))
        : path.join(VIDEO_DIR, urlPath.replace(/^\/+/, ''));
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
      // try next installed browser
    }
  }
  throw new Error('No Chrome/Edge/Chromium found.');
}

function buildFoley() {
  const events = {
    total: TOTAL_FRAMES,
    pulses: [4, 312, 618, 999, 1374, 1656, 1791, 2058],
    whooshes: [594, 978, 1356, 1770],
    taps: [
      84,   // Act 1: Tap Body reflection
      303,  // Act 2: Tap 2027
      360,  // Act 2: Drag Body spoke 5->8
      618,  // Dock -> Quest
      708,  // Act 3: 4w -> 12w Quarter
      792,  // Act 3: 12w -> 100d
      882,  // Act 3: Start experiment
      999,  // Dock -> Today
      1083, // Act 4: Walk outside
      1179, // Act 4: Write 250 words
      1374, // Dock -> Data (3rd menu)
      1698, // Act 5: Persist
      1791, // Dock -> Settings
      1869, // Act 6: Dark mode toggle
      1953, // Act 6: Neutral swatch
    ],
    ticks: [90, 309, 366, 624, 714, 798, 888, 1005, 1089, 1185, 1380, 1704, 1797, 1875, 1959],
    chimes: [
      [306, 523.25],
      [711, 523.25],
      [795, 587.33],
      [1086, 587.33],
      [1701, 659.25],
      [1872, 523.25],
    ],
    chords: [
      1183, // 3/3 Everything kept bloom!
      2064, // Outro ring draw-in
    ],
  };
  const eventsPath = path.join(WORK_DIR, 'cinema36-events.json');
  const wavPath = path.join(WORK_DIR, 'cinema36-audio.wav');
  fs.writeFileSync(eventsPath, JSON.stringify(events, null, 2));
  execFileSync('python', [path.join(VIDEO_DIR, 'foley.py'), eventsPath, wavPath, '--peak-db', '-14.0'], {
    stdio: 'inherit',
  });
  return wavPath;
}

async function runPreview(browser, port) {
  const outDir = path.join(WORK_DIR, 'preview50');
  fs.mkdirSync(outDir, { recursive: true });
  const keyShots = [
    [600,  '01_2027_compare_clean_left'],
    [2110, '02_data_closeup_week'],
    [2260, '03_data_closeup_proof'],
    [2730, '04_settings_lifted_dark'],
  ];

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/cinema-studio.html?w=1280&h=720`, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__ready), null, { timeout: 15000 });

  for (const [f, name] of keyShots) {
    await page.evaluate((idx) => window.__renderFrame(idx), f);
    const file = path.join(outDir, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(`Preview saved: ${file}`);
  }
  await context.close();
}

async function renderChunk(browser, port, { width, height, label, startFrame, endFrame, chunkPath, posterPath, posterFrame, ffmpeg }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/cinema-studio.html?w=${width}&h=${height}`, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__ready), null, { timeout: 15000 });

  const ffArgs = [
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
  ];
  const ff = spawn(ffmpeg, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let errOut = '';
  ff.stderr.on('data', (d) => { errOut += d.toString().slice(-400); });

  const cdp = await context.newCDPSession(page);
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
  await context.close();
}

async function renderFormat(browser, port, { width, height, label, outPath, posterPath, audioWav, ffmpeg }) {
  const chunkSize = Math.ceil(TOTAL_FRAMES / WORKERS);
  const chunks = [];
  for (let i = 0; i < WORKERS; i++) {
    const startFrame = i * chunkSize;
    const endFrame = Math.min(TOTAL_FRAMES, (i + 1) * chunkSize);
    const chunkPath = path.join(WORK_DIR, `${label}-chunk-${i}.mp4`);
    chunks.push({ i, startFrame, endFrame, chunkPath });
  }

  // Render all 3 chunks concurrently!
  await Promise.all(
    chunks.map((c) =>
      renderChunk(browser, port, {
        width,
        height,
        label: `${label}#${c.i}`,
        startFrame: c.startFrame,
        endFrame: c.endFrame,
        chunkPath: c.chunkPath,
        posterPath: c.i === 1 ? posterPath : null,
        posterFrame: 1210, // Act 4 Today 3/3 Everything kept in Light Mode!
        ffmpeg,
      })
    )
  );

  // Concat chunks losslessly and mux 48kHz stereo AAC foley + faststart
  const listFile = path.join(WORK_DIR, `${label}-concat.txt`);
  fs.writeFileSync(listFile, chunks.map((c) => `file '${c.chunkPath.replace(/\\/g, '/')}'`).join('\n'));

  execFileSync(
    ffmpeg,
    [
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
    ],
    { stdio: 'inherit' }
  );
  console.log(`Rendered ${TOTAL_SEC}s 60fps film: ${outPath}`);
}

async function main() {
  const { srv, port } = await startServer();
  const browser = await launchBrowser();
  try {
    if (PREVIEW) {
      await runPreview(browser, port);
      return;
    }
    const ffmpeg = getFfmpegExe();
    const audioWav = buildFoley();

    if (!TALL_ONLY) {
      const wideOut = path.join(PUBLIC_VIDEOS, 'demo-wide.mp4');
      const posterOut = path.join(PUBLIC_VIDEOS, 'demo-poster.png');
      await renderFormat(browser, port, {
        width: 1280,
        height: 720,
        label: 'wide',
        outPath: wideOut,
        posterPath: posterOut,
        audioWav,
        ffmpeg,
      });
      fs.copyFileSync(wideOut, path.join(DESKTOP, 'identity-shift-launch-wide.mp4'));
    }

    if (!WIDE_ONLY) {
      const tallOut = path.join(DESKTOP, 'identity-shift-launch-tall.mp4');
      await renderFormat(browser, port, {
        width: 720,
        height: 1280,
        label: 'tall',
        outPath: tallOut,
        posterPath: null,
        audioWav,
        ffmpeg,
      });
    }
  } finally {
    await browser.close();
    srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
