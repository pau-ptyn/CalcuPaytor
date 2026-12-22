import { DEFAULT_RATES } from '@/engine';
import type { Language } from '@/lib/preferences';

/** Raise this when the terms change in a way people must agree to again. */
export const TERMS_VERSION = 1;

/** The terms in plain words. Written for this app, not reviewed by a lawyer. */
export function terms(language: Language): { title: string; text: string }[] {
  const fil = language === 'fil';
  const asOf = new Date(DEFAULT_RATES.asOf).toLocaleDateString(fil ? 'fil-PH' : 'en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const pick = (en: [string, string], tl: [string, string]) => {
    const [title, text] = fil ? tl : en;
    return { title, text };
  };
  return [
    pick(
      [
        'Results are estimates',
        `CalcuPaytor uses the SSS, PhilHealth, Pag-IBIG and tax rates as of ${asOf}. Your real pay can be different because of your company's rules or newer rates.`,
      ],
      [
        'Estimate lang ang resulta',
        `Gamit ng CalcuPaytor ang rates ng SSS, PhilHealth, Pag-IBIG at tax noong ${asOf}. Puwedeng iba ang totoong sahod mo dahil sa patakaran ng kumpanya o sa mas bagong rates.`,
      ],
    ),
    pick(
      [
        'This is not official advice',
        'CalcuPaytor is not connected to the government. For important decisions, ask your employer, an accountant or the agency.',
      ],
      [
        'Hindi ito opisyal na payo',
        'Hindi konektado sa gobyerno ang CalcuPaytor. Sa mahahalagang desisyon, magtanong sa employer, accountant o ahensya.',
      ],
    ),
    pick(
      [
        'Check before you pay or file',
        'Results depend on what you type. Check them before you pay employees or file taxes.',
      ],
      [
        'I-check bago magbayad o mag-file',
        'Nakadepende ang resulta sa nilagay mo. I-check muna bago magpasahod o mag-file ng tax.',
      ],
    ),
    pick(
      [
        'Your data stays with you',
        'There is no account. What you type is saved on this phone, and the app does not send it anywhere unless you share a payslip. If you delete the app, your saved computations are deleted too.',
      ],
      [
        'Sa iyo lang ang data mo',
        'Walang account. Naka-save sa phone na ito ang nilalagay mo, at hindi ito ipinapadala ng app maliban kung mag-share ka ng payslip. Kapag binura mo ang app, mabubura rin ang mga na-save mo.',
      ],
    ),
    pick(
      [
        'Free, with no guarantee',
        'The app is free and offered as it is. As far as the law allows, the developer is not responsible for losses from using the results.',
      ],
      [
        'Libre, pero walang garantiya',
        'Libre ang app at inaalok kung ano ito ngayon. Hangga’t pinapayagan ng batas, walang pananagutan ang developer sa pagkaluging dulot ng paggamit ng resulta.',
      ],
    ),
    pick(
      ['If these terms change', 'The app will show you the new terms and ask you to agree again.'],
      ['Kapag nagbago ang terms', 'Ipapakita ng app ang bagong terms at hihingin ulit ang pagsang-ayon mo.'],
    ),
  ];
}
