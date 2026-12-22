import type { PayslipDoc } from './payslip';

import { payslipFileName, renderPayslipHtml } from '@/lib/payslip-html';
import { payslipLanguage } from '@/lib/payslip-language';

export type { PayslipDoc } from './payslip';

const FRAME_ID = 'payslip-print-frame';

/** Prints only the payslip, from a hidden frame, so no popup is needed. */
export async function sharePayslip(doc: PayslipDoc): Promise<void> {
  document.getElementById(FRAME_ID)?.remove();
  const madeOn = new Date();
  const frame = document.createElement('iframe');
  frame.id = FRAME_ID;
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // Not display: none, which makes some browsers print a blank page.
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.srcdoc = renderPayslipHtml(doc, { language: payslipLanguage(), madeOn });

  await new Promise<void>((resolve) => {
    frame.onload = () => resolve();
    document.body.appendChild(frame);
  });
  const view = frame.contentWindow;
  if (!view) throw new Error('Could not open the payslip for printing');

  // The frame stays until printing ends; some mobile browsers return from print() before that.
  view.addEventListener('afterprint', () => setTimeout(() => frame.remove()));
  // Browsers suggest the page title as the PDF name.
  const pageTitle = document.title;
  document.title = payslipFileName(doc, madeOn).replace(/\.pdf$/, '');
  try {
    view.focus();
    view.print();
  } finally {
    document.title = pageTitle;
  }
}
