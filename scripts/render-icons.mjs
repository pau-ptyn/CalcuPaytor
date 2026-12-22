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

const mark = readFileSync(join(root, 'assets/brand/mark.svg'), 'utf8');
const mono = readFileSync(join(root, 'assets/brand/mark-mono.svg'), 'utf8');

/** The logo without some of its parts. The parts are the ids in mark.svg. */
const without = (...ids) => mark.replace(/(<svg [^>]*>)/, `$1<style>${ids.map((id) => '#' + id).join()}{display:none}</style>`);
/** Upright, for the loading animation, which tilts and moves the parts itself. */
const upright = (svg) => svg.replace(/(<svg [^>]*>)/, '$1<style>#tilt,#pen{transform:none}</style>');

// Android shows only the middle of an adaptive layer. The safe circle is 66 of 108dp, and
// 0.6 keeps the whole notepad and pen inside it.
const ADAPTIVE_SCALE = 0.6;

/** Blended blue behind the logo, like the loading screen. */
const BLUE = `<radialGradient id="light" cx=".9" cy=".05" r="1"><stop stop-color="#8CC0FF"/><stop offset="1" stop-color="#8CC0FF" stop-opacity="0"/></radialGradient>
<linearGradient id="blue" x2="0" y2="1"><stop stop-color="#3F86E8"/><stop offset="1" stop-color="#1B4A8A"/></linearGradient>`;

/** scale is the size of the logo's own square relative to the canvas. */
const outputs = [
  { file: 'icon.png', size: 1024, art: mark, scale: 0.82, background: true },
  { file: 'android-icon-foreground.png', size: 1024, art: mark, scale: ADAPTIVE_SCALE },
  { file: 'android-icon-background.png', size: 1024, background: true },
  { file: 'android-icon-monochrome.png', size: 1024, art: mono, scale: ADAPTIVE_SCALE },
  { file: 'splash-icon.png', size: 1024, art: without('letter', 'pen') },
  { file: 'loading/pad.png', size: 900, art: upright(without('letter', 'rings', 'pen')) },
  { file: 'loading/page.png', size: 900, art: upright(without('back', 'rings', 'pen')) },
  { file: 'loading/rings.png', size: 900, art: upright(without('back', 'page', 'letter', 'pen')) },
  { file: 'loading/pen.png', size: 200, height: 750, art: upright(without('tilt')).replace('0 0 240 240', '-20 -146 40 150') },
  ...['employee', 'freelancer', 'business', 'other'].map((role) => ({
    file: `roles/${role}.png`,
    size: 256,
    art: readFileSync(join(root, `assets/brand/roles/${role}.svg`), 'utf8'),
  })),
  { file: 'favicon.png', size: 512, art: mark, scale: 0.88, background: true, radius: 112 },
];

const work = mkdtempSync(join(tmpdir(), 'calcupaytor-icons-'));
try {
  for (const folder of ['loading', 'roles']) mkdirSync(join(root, 'assets/images', folder), { recursive: true });
  for (const { file, size, height = size, art, scale = 1, background, radius = 0 } of outputs) {
    const px = size * scale;
    const offset = (size - px) / 2;
    const artHeight = height === size ? px : height;
    const placed = art
      ? art.replace('<svg ', `<svg x="${offset}" y="${offset}" width="${px}" height="${artHeight}" `)
      : '';
    const fill = background
      ? BLUE + ['blue', 'light'].map((id) => `<rect width="${size}" height="${size}" rx="${radius}" fill="url(#${id})"/>`).join('')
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
