/**
 * Renders the app icon PNGs in assets/images from the SVGs in assets/brand.
 * Usage: node scripts/render-icons.mjs
 * Needs Chrome. Set CHROME_PATH if it is not in the default Windows location.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WHITE = '#FFFFFF';

const mark = readFileSync(join(root, 'assets/brand/mark.svg'), 'utf8');
const markLight = readFileSync(join(root, 'assets/brand/mark-light.svg'), 'utf8');
const mono = readFileSync(join(root, 'assets/brand/mark-mono.svg'), 'utf8');
const welcome = readFileSync(join(root, 'assets/brand/welcome.svg'), 'utf8');

// Android shows only the middle of an adaptive layer. The safe circle is 66 of 108dp, and
// 0.5 keeps every corner of the mark inside it.
const ADAPTIVE_SCALE = 0.5;

/** The light mark cut into the nine boxes that fold in the loading animation, from the tail to the end. */
const boxes = [
  ['#D6E7FD', 'M58 158H104V178L58 218Z'],
  ['#D6E7FD', 'M58 112H104V158H58Z'],
  ['#D6E7FD', 'M58 68H104V112H58Z'],
  ['#FFFFFF', 'M58 22H104V68H58Z'],
  ['#FFFFFF', 'M104 22H150V68H104Z'],
  ['#FFFFFF', 'M150 22L198 68H150Z'],
  ['#B3D3FC', 'M152 68H198V112H152Z'],
  ['#8FBDF8', 'M150 112H198L150 158Z'],
  ['#8FBDF8', 'M104 112H150V158H104Z'],
].map(
  ([color, d]) =>
    // The thin outline hides the gaps between boxes.
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><path fill="${color}" stroke="${color}" stroke-width=".8" stroke-linejoin="round" d="${d}"/></svg>`,
);

/** scale is the size of the mark's own square relative to the canvas. */
const outputs = [
  { file: 'icon.png', size: 1024, art: mark, scale: 0.72, background: WHITE },
  { file: 'android-icon-foreground.png', size: 1024, art: mark, scale: ADAPTIVE_SCALE },
  { file: 'android-icon-background.png', size: 1024, background: WHITE },
  { file: 'android-icon-monochrome.png', size: 1024, art: mono, scale: ADAPTIVE_SCALE },
  { file: 'splash-icon.png', size: 1024, art: markLight, scale: 150 / 160 },
  ...boxes.map((art, i) => ({ file: `loading/${i + 1}.png`, size: 600, art })),
  { file: 'welcome.png', size: 1200, height: 990, art: welcome },
  { file: 'favicon.png', size: 512, art: mark, scale: 0.86, background: WHITE, radius: 112 },
];

const work = mkdtempSync(join(tmpdir(), 'calcupaytor-icons-'));
try {
  mkdirSync(join(root, 'assets/images/loading'), { recursive: true });
  for (const { file, size, height = size, art, scale = 1, background, radius = 0 } of outputs) {
    const px = size * scale;
    const offset = (size - px) / 2;
    const artHeight = height === size ? px : height;
    const placed = art
      ? art.replace('<svg ', `<svg x="${offset}" y="${offset}" width="${px}" height="${artHeight}" `)
      : '';
    const fill = background
      ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>`
      : '';
    const page = join(work, 'page.html');
    writeFileSync(
      page,
      `<!doctype html><style>html,body{margin:0;overflow:hidden}svg{display:block}</style>` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}">${fill}${placed}</svg>`,
    );
    execFileSync(
      chrome,
      [
        '--headless=new',
        `--user-data-dir=${join(work, 'profile')}`,
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        `--window-size=${size},${height}`,
        `--screenshot=${join(root, 'assets/images', file)}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore' },
    );
    console.log(`${file} ${size}x${height}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
