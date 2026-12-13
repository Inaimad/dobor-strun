// Reguły odczytu danych Ernie Ball (scripts/import-ernieball.mjs).
import { describe, expect, it } from 'vitest';
// @ts-expect-error – moduł .mjs bez typów
import { parsePrinted, selectStrings } from '../../scripts/import-ernieball.mjs';

describe('odczyt nadruku z opakowania', () => {
  it('dopiski p/w rozstrzygają budowę struny', () => {
    expect(parsePrinted('11 14 18p 28 38 48').map((s: { construction: string }) => s.construction)).toEqual(['plain', 'plain', 'plain', 'wound', 'wound', 'wound']);
    expect(parsePrinted('12 16 24w 34 48 62')[2]).toEqual({ gauge: 0.024, construction: 'wound' });
    expect(parsePrinted('12 16 24P 32 44 56')[2]).toEqual({ gauge: 0.024, construction: 'plain' });
  });
  it('grubości z ułamkiem i zerem wiodącym', () => {
    expect(parsePrinted('8.5 11 15 22w 30 40')[0].gauge).toBe(0.0085);
    expect(parsePrinted('08 11 14 22 30 38')[0].gauge).toBe(0.008);
  });
  it('bez dopisku: .022 na 4. pozycji jest owijana, a na 3. pozycji to błąd', () => {
    expect(parsePrinted('8 11 14 22 30 38')[3].construction).toBe('wound');
    expect(() => parsePrinted('11 15 22 30 42 52')).toThrow(/Niejednoznaczna/);
    expect(parsePrinted('11 15 22 30 42 52', { thirdWound: true })[2].construction).toBe('wound');
  });
});

describe('tabele mas', () => {
  it('kod z innej serii powtórzony w tabeli jest pomijany i zgłaszany', () => {
    const rows = [
      { code: 'P01254', gaugeText: '54', unitWeight: 0.000601, family: 'pure-nickel' },
      { code: 'P01256', gaugeText: '56', unitWeight: 0.000658, family: 'pure-nickel' },
      { code: 'P01954', gaugeText: '54', unitWeight: 0.000522, family: 'stainless' },
      { code: 'P01956', gaugeText: '56', unitWeight: 0.000561, family: 'stainless' },
      { code: 'P01256', gaugeText: '56', unitWeight: 0.000658, family: 'stainless' },
    ];
    const { strings, skipped } = selectStrings(rows);
    expect(strings.map((s: { code: string; family: string }) => `${s.family}:${s.code}`)).toEqual(['pure-nickel:P01254', 'pure-nickel:P01256', 'stainless:P01954', 'stainless:P01956']);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].table).toBe('Stainless Steel');
  });
});
