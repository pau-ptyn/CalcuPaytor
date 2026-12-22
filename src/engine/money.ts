/**
 * Round to centavos, half away from zero, so a deduction rounds like the same positive amount.
 * The relative nudge undoes binary float artifacts such as 1.005 * 100 = 100.49999999999999.
 */
export function round2(value: number): number {
  const cents = Math.round(Math.abs(value) * 100 * (1 + 4 * Number.EPSILON));
  return cents === 0 ? 0 : (Math.sign(value) * cents) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function nonNegative(value: number | undefined): number {
  return value && value > 0 && Number.isFinite(value) ? value : 0;
}

export function sum(values: number[]): number {
  return round2(values.reduce((a, b) => a + b, 0));
}

/** Groups thousands by hand: Intl is not reliably complete on every Android JS engine. */
export function formatPeso(value: number): string {
  const rounded = round2(Math.abs(value));
  const [whole, cents] = rounded.toFixed(2).split('.');
  const sign = value < 0 && rounded > 0 ? '-' : '';
  return `${sign}₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
}
