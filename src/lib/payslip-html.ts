import { formatPeso } from '@/engine/money';
import type { PayslipDoc } from '@/lib/payslip';

export interface PayslipHtmlOptions {
  /** Language of the fixed text. Labels inside the doc are already translated by the screens. */
  language?: 'en' | 'fil';
  madeOn?: Date;
}

/** A5 in points (72 per inch), the unit expo-print expects. A5 stays readable when opened on a phone. */
export const PAYSLIP_PAGE = { width: 420, height: 595 };

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TEXT = {
  en: {
    made: 'Date made',
    notes: 'Notes',
    disclaimer: 'This is an estimate made with CalcuPaytor. It is not an official payslip.',
  },
  fil: {
    made: 'Petsa ng paggawa',
    notes: 'Mga paalala',
    disclaimer: 'Estimate lang ito na ginawa sa CalcuPaytor. Hindi ito opisyal na payslip.',
  },
};

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** For example "Take-home-pay-2026-12-22-0905.pdf". The time keeps an earlier share from being overwritten. */
export function payslipFileName(doc: PayslipDoc, madeOn: Date = new Date()): string {
  const name = doc.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  const date = `${madeOn.getFullYear()}-${pad(madeOn.getMonth() + 1)}-${pad(madeOn.getDate())}`;
  return `${name || 'Payslip'}-${date}-${pad(madeOn.getHours())}${pad(madeOn.getMinutes())}.pdf`;
}

/** Rough height of the page in table rows, used to shrink long payslips onto one page. */
function estimateRows(doc: PayslipDoc): number {
  const wrapped = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine));
  // The header, main amount and closing line, plus any wrapping of the title and subtitle.
  let rows = 5 + 1.1 * wrapped(doc.title, 28) + 0.8 * (wrapped(doc.subtitle ?? '', 45) - 1);
  for (const section of doc.sections) {
    rows += 1.9;
    for (const line of section.lines) rows += 0.3 + 0.7 * wrapped(line.label, 52);
    if (section.total) rows += 1.2;
  }
  if (doc.notes.length > 0) rows += 1.8;
  for (const note of doc.notes) rows += 0.75 * wrapped(note, 78);
  return rows;
}

const ROWS_AT_FULL_SIZE = 29;
const SMALLEST_SCALE = 0.62;

function fontSize(doc: PayslipDoc): number {
  const scale = Math.max(SMALLEST_SCALE, Math.min(1, ROWS_AT_FULL_SIZE / estimateRows(doc)));
  return Math.round(10 * scale * 100) / 100;
}

function row(line: { label: string; amount: number }, className = ''): string {
  return `<tr${className && ` class="${className}"`}><td>${escapeHtml(line.label)}</td><td class="amount">${formatPeso(line.amount)}</td></tr>`;
}

/** A complete printable page. It uses only system fonts and no images, so it works offline. */
export function renderPayslipHtml(doc: PayslipDoc, options: PayslipHtmlOptions = {}): string {
  const { language = 'en', madeOn = new Date() } = options;
  const text = TEXT[language];
  const date = `${MONTHS[madeOn.getMonth()]} ${madeOn.getDate()}, ${madeOn.getFullYear()}`;

  const sections = doc.sections
    .map(
      (section) => `<section>
<h2>${escapeHtml(section.title)}</h2>
<table>
${section.lines.map((line) => row(line)).join('\n')}
${section.total ? row(section.total, 'total') : ''}
</table>
</section>`,
    )
    .join('\n');

  const notes =
    doc.notes.length > 0
      ? `<section class="notes">
<h2>${text.notes}</h2>
<ul>
${doc.notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('\n')}
</ul>
</section>`
      : '';

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(doc.title)}</title>
<style>
@page { size: 148mm 210mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html { background: #fff; }
body {
  font: ${fontSize(doc)}pt/1.35 Roboto, "Segoe UI", system-ui, sans-serif;
  color: #10233F;
  padding: 11mm 12mm;
  overflow-wrap: anywhere;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  -webkit-text-size-adjust: 100%;
}
header { display: flex; justify-content: space-between; gap: 2em; }
h1 { font-size: 1.6em; line-height: 1.2; color: #1B4A8A; }
.muted { color: #52647E; }
.made { flex: none; text-align: right; font-size: 0.85em; }
.made strong { color: #10233F; font-weight: 600; }
.headline {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0 1.5em;
  margin-top: 1.1em;
  padding: 0.6em 0;
  border-top: 2pt solid #1B4A8A;
  border-bottom: 0.75pt solid #1B4A8A;
}
.headline .label { font-size: 1.15em; font-weight: 600; }
.headline .value { font-size: 2.2em; line-height: 1.15; font-weight: 700; color: #1B4A8A; margin-left: auto; }
.amount, .value { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
section { margin-top: 1.1em; }
h2 { font-size: 1em; color: #1B4A8A; margin-bottom: 0.15em; break-after: avoid; }
table { width: 100%; border-collapse: collapse; }
tr { break-inside: avoid; }
td { padding: 0.22em 0; border-bottom: 0.5pt solid #D3DDEA; vertical-align: top; }
td.amount { padding-left: 1.5em; width: 1%; }
.total td { font-weight: 700; border-top: 0.75pt solid #10233F; border-bottom: 0; }
.notes { font-size: 0.85em; }
.notes ul { padding-left: 1.3em; }
footer { margin-top: 1.4em; font-size: 0.85em; color: #52647E; break-inside: avoid; }
</style>
</head>
<body>
<header>
<div>
<h1>${escapeHtml(doc.title)}</h1>
${doc.subtitle ? `<p class="muted">${escapeHtml(doc.subtitle)}</p>` : ''}
</div>
<p class="made muted">${text.made}<br><strong>${date}</strong></p>
</header>
<div class="headline">
<span class="label">${escapeHtml(doc.headline.label)}</span>
<span class="value">${formatPeso(doc.headline.amount)}</span>
</div>
${sections}
${notes}
<footer>${text.disclaimer}</footer>
</body>
</html>`;
}
