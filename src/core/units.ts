// Jednostki i wzór na naciąg.

/** 1 lb (funt-siła w kontekście naciągu strun) = 0,45359237 kg. */
export const LB_TO_KG = 0.45359237;
export const INCH_TO_MM = 25.4;
/** Stała we wzorze D'Addario: T = UW × (2 × L × f)² / 386,4 (przyspieszenie ziemskie w cal/s²). */
export const G_IN_PER_S2 = 386.4;

export const lbsToKg = (lbs: number): number => lbs * LB_TO_KG;
export const inchToMm = (inch: number): number => inch * INCH_TO_MM;
export const mmToInch = (mm: number): number => mm / INCH_TO_MM;

/**
 * Naciąg w funtach.
 * @param unitWeight masa jednostkowa (lb/cal)
 * @param scale menzura (cale)
 * @param freq częstotliwość (Hz)
 */
export function tensionLbs(unitWeight: number, scale: number, freq: number): number {
  return (unitWeight * (2 * scale * freq) ** 2) / G_IN_PER_S2;
}

/** Masa jednostkowa potrzebna do uzyskania naciągu `tension` (lbs). */
export function unitWeightFor(tension: number, scale: number, freq: number): number {
  return (tension * G_IN_PER_S2) / (2 * scale * freq) ** 2;
}
