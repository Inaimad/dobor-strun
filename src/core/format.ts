// Formatowanie liczb po polsku. Naciąg zawsze w obu jednostkach, liczony z wartości niezaokrąglonych.
import { inchToMm, lbsToKg } from './units';

const nf = (digits: number) => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
const NF = [nf(0), nf(1), nf(2), nf(3), nf(4)];

export function num(x: number, digits = 1): string {
  // Unikamy "-0,0".
  const s = NF[digits].format(x);
  return /^-0(,0*)?$/.test(s) ? s.slice(1) : s;
}
export function signed(x: number, digits = 1): string {
  const s = num(x, digits);
  if (s.startsWith('-')) return '−' + s.slice(1);
  return /^0(,0*)?$/.test(s) ? '±' + s : '+' + s;
}

export const fmtLbs = (lbs: number) => `${num(lbs, 1)} lbs`;
export const fmtKg = (lbs: number) => `${num(lbsToKg(lbs), 2)} kg`;
/** "16,2 lbs / 7,35 kg" */
export const fmtTension = (lbs: number) => `${fmtLbs(lbs)} / ${fmtKg(lbs)}`;
/** "+1,2 lbs / +0,54 kg" */
export const fmtDelta = (lbs: number) => `${signed(lbs, 1)} lbs / ${signed(lbsToKg(lbs), 2)} kg`;
export const fmtPct = (ratio: number) => `${signed(ratio * 100, 1)}%`;

/** Grubość w calach w zapisie gitarowym: .010, .0105 */
export function fmtGauge(g: number): string {
  const tenThou = Math.round(g * 10000);
  return '.' + (tenThou % 10 === 0 ? String(tenThou / 10).padStart(3, '0') : String(tenThou).padStart(4, '0'));
}
export const fmtGaugeMm = (g: number) => `${num(inchToMm(g), 2)} mm`;
export function fmtInches(inch: number): string {
  const d = Number.isInteger(inch) ? 0 : Number.isInteger(Math.round(inch * 1e6) / 1e5) ? 1 : 2;
  return `${num(inch, d)}″`;
}
export const fmtScale = (inch: number) => `${fmtInches(inch)} (${num(inchToMm(inch), 1)} mm)`;
export const fmtHz = (f: number) => `${num(f, 2)} Hz`;
