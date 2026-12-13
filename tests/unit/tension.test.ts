import { describe, expect, it } from 'vitest';
import { frequency, midiFromName, nameFromMidi } from '../../src/core/notes';
import { LB_TO_KG, lbsToKg, tensionLbs, unitWeightFor } from '../../src/core/units';

// Wartości kontrolne ze specyfikacji: 25,5″, A4 = 440 Hz, masy ze starszego katalogu D'Addario.
const TABLE: Array<[string, number, string, number, number]> = [
  ['PL010', 0.00002215, 'E4', 16.2, 7.35],
  ['PL013', 0.00003744, 'B3', 15.4, 6.97],
  ['PL017', 0.00006402, 'G3', 16.6, 7.51],
  ['NW026', 0.00012671, 'D3', 18.4, 8.34],
  ['NW036', 0.00023964, 'A2', 19.5, 8.85],
  ['NW046', 0.00038216, 'E2', 17.5, 7.92],
];

describe('naciąg: tabela kontrolna', () => {
  for (const [item, uw, note, lbs, kg] of TABLE) {
    it(`${item} na ${note}: ${lbs} lbs / ${kg} kg`, () => {
      const t = tensionLbs(uw, 25.5, frequency(midiFromName(note)!, 440));
      expect(Math.abs(t - lbs)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(lbsToKg(t) - kg)).toBeLessThanOrEqual(0.05);
    });
  }
});

describe('wzory', () => {
  it('przelicznik funtów na kilogramy', () => {
    expect(LB_TO_KG).toBe(0.45359237);
    expect(lbsToKg(100)).toBeCloseTo(45.359237, 9);
  });
  it('częstotliwość: A4 = 440, E2 ≈ 82,41 Hz, A4 regulowane', () => {
    expect(frequency(69)).toBe(440);
    expect(frequency(midiFromName('E2')!)).toBeCloseTo(82.4069, 3);
    expect(frequency(69, 432)).toBe(432);
    expect(frequency(81, 440)).toBeCloseTo(880, 9);
  });
  it('naciąg rośnie z kwadratem częstotliwości i menzury', () => {
    const t = tensionLbs(0.0001, 25.5, 100);
    expect(tensionLbs(0.0001, 25.5, 200)).toBeCloseTo(4 * t, 9);
    expect(tensionLbs(0.0001, 51, 100)).toBeCloseTo(4 * t, 9);
  });
  it('odwrotność wzoru: masa jednostkowa dla zadanego naciągu', () => {
    const f = frequency(midiFromName('A2')!);
    const uw = unitWeightFor(19.5, 25.5, f);
    expect(tensionLbs(uw, 25.5, f)).toBeCloseTo(19.5, 9);
  });
});

describe('nuty', () => {
  it('parsuje nuty z oktawą, krzyżyki i bemole', () => {
    expect(midiFromName('A4')).toBe(69);
    expect(midiFromName('E2')).toBe(40);
    expect(midiFromName('F#1')).toBe(30);
    expect(midiFromName('Gb1')).toBe(30);
    expect(midiFromName('eb3')).toBe(51);
    expect(midiFromName('Cb4')).toBe(59);
    expect(midiFromName('B#3')).toBe(60);
    expect(midiFromName('H2')).toBeNull();
    expect(midiFromName('E')).toBeNull();
  });
  it('nazwa z numeru MIDI', () => {
    expect(nameFromMidi(40)).toBe('E2');
    expect(nameFromMidi(30)).toBe('F#1');
    expect(nameFromMidi(midiFromName('C-1')!)).toBe('C-1');
  });
});
