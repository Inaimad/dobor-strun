import { describe, expect, it } from 'vitest';
import { fmtDelta, fmtGauge, fmtInches, fmtPct, fmtScale, fmtTension } from '../../src/core/format';

describe('formatowanie', () => {
  it('naciąg w obu jednostkach, z wartości niezaokrąglonej', () => {
    // 16,24 lbs = 7,366 kg; zaokrąglenie 16,2 lbs × 0,4536 dałoby 7,35 kg
    expect(fmtTension(16.24)).toBe('16,2 lbs / 7,37 kg');
  });
  it('różnice ze znakiem', () => {
    expect(fmtDelta(1.2)).toBe('+1,2 lbs / +0,54 kg');
    expect(fmtDelta(-1.2)).toBe('−1,2 lbs / −0,54 kg');
    expect(fmtDelta(0.01)).toBe('±0,0 lbs / ±0,00 kg');
    expect(fmtPct(-0.034)).toBe('−3,4%');
  });
  it('grubości', () => {
    expect(fmtGauge(0.01)).toBe('.010');
    expect(fmtGauge(0.0105)).toBe('.0105');
    expect(fmtGauge(0.0095)).toBe('.0095');
    expect(fmtGauge(0.046)).toBe('.046');
    expect(fmtGauge(0.08)).toBe('.080');
  });
  it('menzura w calach i mm', () => {
    expect(fmtInches(24.75)).toBe('24,75″');
    expect(fmtInches(25.5)).toBe('25,5″');
    expect(fmtInches(25)).toBe('25″');
    expect(fmtScale(25.5)).toBe('25,5″ (647,7 mm)');
  });
});
