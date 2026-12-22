import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { kv } from '@/lib/kv';
import { sharePayslip, type PayslipDoc } from '@/lib/payslip';
import { escapeHtml, payslipFileName, renderPayslipHtml } from '@/lib/payslip-html';

const mockRename = jest.fn();
jest.mock('@/lib/kv', () => ({ kv: { get: jest.fn(() => null) } }));
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    exists = false;
    parentDirectory = 'file:///cache/Print';
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    rename(name: string) {
      mockRename(name);
      this.uri = `${this.parentDirectory}/${name}`;
    }
  },
}));

const madeOn = new Date(2026, 11, 22, 9, 5);
const doc: PayslipDoc = {
  title: 'Take-home pay',
  subtitle: 'Per cutoff',
  headline: { label: 'Take-home pay', amount: 12345.6 },
  sections: [
    {
      title: 'Deductions',
      lines: [
        { label: 'SSS', amount: 750 },
        { label: 'Adjustment', amount: -1000 },
      ],
      total: { label: 'Total deductions', amount: 1750.5 },
    },
  ],
  notes: ['Based on 2026 rates.'],
};
const size = (html: string) => Number(/font: ([\d.]+)pt/.exec(html)?.[1]);

describe('renderPayslipHtml', () => {
  const html = renderPayslipHtml(doc, { madeOn });

  it('shows every label, amount and note', () => {
    for (const text of ['Take-home pay', 'Per cutoff', 'Deductions', 'SSS', 'Based on 2026 rates.']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('<span class="value">₱12,345.60</span>');
    expect(html).toContain('<td class="amount">₱750.00</td>');
    expect(html).toContain('<td class="amount">-₱1,000.00</td>');
    expect(html).toContain('<tr class="total"><td>Total deductions</td><td class="amount">₱1,750.50</td></tr>');
  });

  it('shows the date made and says it is not official, in both languages', () => {
    expect(html).toContain('December 22, 2026');
    expect(html).toContain('estimate made with CalcuPaytor. It is not an official payslip.');
    expect(renderPayslipHtml(doc, { madeOn, language: 'fil' })).toContain('Hindi ito opisyal na payslip.');
  });

  it('escapes text in every field', () => {
    const bad = `<img src=x onerror="a('b')">&`;
    const line = { label: bad, amount: 1 };
    const out = renderPayslipHtml({
      title: bad,
      subtitle: bad,
      headline: line,
      sections: [{ title: bad, lines: [line], total: line }],
      notes: [bad],
    });
    expect(out).not.toContain('<img');
    // The title appears twice: in <title> and in the heading.
    expect(out.split(escapeHtml(bad))).toHaveLength(9);
    expect(escapeHtml(bad)).toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  });

  it('loads nothing from outside', () => {
    expect(html).not.toMatch(/https?:|url\(|@import|<link|<script|<img/);
  });

  it('leaves out the subtitle, total and notes when there are none', () => {
    const out = renderPayslipHtml({ ...doc, subtitle: undefined, notes: [], sections: [{ title: 'A', lines: [] }] });
    expect(out).not.toContain('class="notes"');
    expect(out).not.toContain('class="total"');
    expect(out).not.toContain('undefined');
  });

  it('shrinks long payslips', () => {
    const lines = Array.from({ length: 34 }, (_, i) => ({ label: `Line ${i}`, amount: i }));
    expect(size(html)).toBe(10);
    expect(size(renderPayslipHtml({ ...doc, sections: [{ title: 'A', lines }] }))).toBeLessThan(8);
  });
});

describe('payslipFileName', () => {
  it('makes a safe name with the date', () => {
    expect(payslipFileName(doc, madeOn)).toBe('Take-home-pay-2026-12-22-0905.pdf');
    expect(payslipFileName({ ...doc, title: '../Peña: "sahod"/' }, madeOn)).toBe('Pena-sahod-2026-12-22-0905.pdf');
    expect(payslipFileName({ ...doc, title: '₱' }, madeOn)).toBe('Payslip-2026-12-22-0905.pdf');
  });
});

describe('sharePayslip', () => {
  const print = jest.mocked(Print.printToFileAsync);
  const share = jest.mocked(Sharing.shareAsync);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    print.mockResolvedValue({ uri: 'file:///cache/Print/random.pdf', numberOfPages: 1 });
    share.mockResolvedValue(undefined);
  });

  it('shares a renamed PDF in the chosen language', async () => {
    jest.mocked(kv.get).mockReturnValueOnce('{"language":"fil"}');
    await sharePayslip(doc);
    expect(print.mock.calls[0][0]?.html).toContain('<html lang="fil">');
    expect(share).toHaveBeenCalledWith(
      expect.stringMatching(/^file:\/\/\/cache\/Print\/Take-home-pay-[\d-]+\.pdf$/),
      expect.objectContaining({ mimeType: 'application/pdf' }),
    );
  });

  it('still shares when renaming fails', async () => {
    mockRename.mockImplementationOnce(() => {
      throw new Error('no');
    });
    await sharePayslip(doc);
    expect(share).toHaveBeenCalledWith('file:///cache/Print/random.pdf', expect.anything());
  });

  it('joins a double tap and passes errors on, then works again', async () => {
    print.mockRejectedValueOnce(new Error('print failed'));
    const first = sharePayslip(doc);
    const second = sharePayslip(doc);
    await expect(first).rejects.toThrow('print failed');
    await expect(second).rejects.toThrow('print failed');
    expect(print).toHaveBeenCalledTimes(1);
    await sharePayslip(doc);
    expect(share).toHaveBeenCalledTimes(1);
  });
});
