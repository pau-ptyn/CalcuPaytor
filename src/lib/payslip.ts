import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { PAYSLIP_PAGE, payslipFileName, renderPayslipHtml } from '@/lib/payslip-html';
import { payslipLanguage } from '@/lib/payslip-language';

/** A printable summary that every calculator can produce. History stores it and the PDF renders it. */
export interface PayslipDoc {
  title: string;
  subtitle?: string;
  headline: { label: string; amount: number };
  sections: {
    title: string;
    lines: { label: string; amount: number }[];
    total?: { label: string; amount: number };
  }[];
  notes: string[];
}

/** expo-print names files with a random id. If renaming fails, that file is still fine to share. */
function renamePdf(uri: string, name: string): string {
  try {
    const file = new File(uri);
    const existing = new File(file.parentDirectory, name);
    if (existing.exists) existing.delete();
    file.rename(name);
    return file.uri;
  } catch {
    return uri;
  }
}

async function makeAndShare(doc: PayslipDoc): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  const madeOn = new Date();
  const { uri } = await Print.printToFileAsync({
    html: renderPayslipHtml(doc, { language: payslipLanguage(), madeOn }),
    ...PAYSLIP_PAGE,
    // Otherwise the phone's font size setting enlarges the PDF text and spills it onto a second page.
    textZoom: 100,
  });
  await Sharing.shareAsync(renamePdf(uri, payslipFileName(doc, madeOn)), {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: doc.title,
  });
}

let inProgress: Promise<void> | null = null;

/** Makes a PDF and opens the share sheet. A second tap while that is happening joins the first. */
export function sharePayslip(doc: PayslipDoc): Promise<void> {
  inProgress ??= makeAndShare(doc).finally(() => {
    inProgress = null;
  });
  return inProgress;
}
