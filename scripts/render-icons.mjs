/**
 * Renders the app icon PNGs in assets/images from the SVGs in assets/brand.
 * Usage: node scripts/render-icons.mjs
 * Needs Chrome. Set CHROME_PATH if it is not in the default Windows location.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WHITE = '#FFFFFF';

const mark = readFileSync(join(root, 'assets/brand/mark.svg'), 'utf8');
const markDark = readFileSync(join(root, 'assets/brand/mark-dark.svg'), 'utf8');
const mono = readFileSync(join(root, 'assets/brand/mark-mono.svg'), 'utf8');
const wordmark = readFileSync(join(root, 'assets/brand/wordmark.svg'), 'utf8');

const place = (svg, x, y, width, height) =>
  svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${width}" height="${height}" `);

/** The opening screen: the mark with the name under it. Android crops it to a circle, so it stays compact. */
const splash = (markSvg, textColor) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">' +
  place(markSvg, 30, 13, 100, 100) +
  place(wordmark.replace('#0E2748', textColor), 12, 115, 136, 24.4) +
  '</svg>';

// Android shows only the middle of an adaptive layer. The safe circle is 66 of 108dp, and
// 0.5 keeps every corner of the mark inside it.
const ADAPTIVE_SCALE = 0.5;

/** scale is the size of the mark's own square relative to the canvas. */
const outputs = [
  { file: 'icon.png', size: 1024, art: mark, scale: 0.72, background: WHITE },
  { file: 'android-icon-foreground.png', size: 1024, art: mark, scale: ADAPTIVE_SCALE },
  { file: 'android-icon-background.png', size: 1024, background: WHITE },
  { file: 'android-icon-monochrome.png', size: 1024, art: mono, scale: ADAPTIVE_SCALE },
  { file: 'splash-icon.png', size: 1024, art: splash(mark, '#0E2748') },
  { file: 'splash-icon-dark.png', size: 1024, art: splash(markDark, WHITE) },
  { file: 'favicon.png', size: 512, art: mark, scale: 0.86, background: WHITE, radius: 112 },
];

const work = mkdtempSync(join(tmpdir(), 'calcupaytor-icons-'));
try {
  for (const { file, size, art, scale = 1, background, radius = 0 } of outputs) {
    const px = size * scale;
    const offset = (size - px) / 2;
    const placed = art
      ? art.replace('<svg ', `<svg x="${offset}" y="${offset}" width="${px}" height="${px}" `)
      : '';
    const fill = background
      ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>`
      : '';
    const page = join(work, 'page.html');
    writeFileSync(
      page,
      `<!doctype html><style>html,body{margin:0;overflow:hidden}svg{display:block}</style>` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${fill}${placed}</svg>`,
    );
    execFileSync(
      chrome,
      [
        '--headless=new',
        `--user-data-dir=${join(work, 'profile')}`,
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        `--window-size=${size},${size}`,
        `--screenshot=${join(root, 'assets/images', file)}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore' },
    );
    console.log(`${file} ${size}x${size}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
