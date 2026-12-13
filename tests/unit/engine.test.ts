import { describe, expect, it } from 'vitest';
import { estimateFromFamily, resolveString, setById, setSpecs, sets } from '../../src/core/catalog';
import { computeSetup, feelTargets, keepTargets, rankSets, suggestSingles, warningsFor, type Setup, type Tuned } from '../../src/core/engine';
import { frequency, midiFromName } from '../../src/core/notes';
import { tensionLbs } from '../../src/core/units';
import { TUNINGS, tuningMidi, tuningsFor } from '../../src/core/tunings';

const tuned = (notes: string, scale = 25.5, a4 = 440): Tuned => ({ scale, a4, tuning: notes.split(' ').map((n) => midiFromName(n)!) });
const E_STD = 'E4 B3 G3 D3 A2 E2';

describe('stroje', () => {
  it('wszystkie presety są poprawne i mają właściwą liczbę strun', () => {
    for (const t of TUNINGS) expect(tuningMidi(t)).toHaveLength(t.strings);
    expect(tuningsFor(6).map((t) => t.name)).toEqual(
      expect.arrayContaining(['E standard', 'D standard', 'C# standard', 'C standard', 'B standard', 'Drop D', 'Drop C#', 'Drop C', 'Drop B', 'Drop A', 'Open G', 'Open D', 'DADGAD']),
    );
    expect(tuningsFor(7).length).toBeGreaterThan(3);
    expect(tuningsFor(8).length).toBeGreaterThan(3);
  });
  it('struny w presetach są uporządkowane od najwyższej (poza strojami otwartymi)', () => {
    for (const t of TUNINGS.filter((x) => !/open|dadgad/i.test(x.id))) {
      const m = tuningMidi(t);
      for (let i = 1; i < m.length; i++) expect(m[i], t.id).toBeLessThan(m[i - 1]);
    }
  });
});

describe('docelowe naciągi z kompletów wzorcowych', () => {
  it('lżej < średnio < mocniej dla każdej z 8 strun', () => {
    const l = feelTargets('light', 8), m = feelTargets('medium', 8), h = feelTargets('heavy', 8);
    for (let i = 0; i < 8; i++) {
      expect(l[i].tension, `struna ${i + 1}`).toBeLessThan(m[i].tension);
      expect(m[i].tension, `struna ${i + 1}`).toBeLessThan(h[i].tension);
    }
  });
  it('średnio = naciągi EXL110 w E standard 25,5″ (zgodne z tabelą D\'Addario)', () => {
    const m = feelTargets('medium', 6).map((t) => t.tension);
    const official = setById('daddario-exl110')!.officialTensions!.tensionsLbs;
    m.forEach((t, i) => expect(Math.abs(t / official[i] - 1)).toBeLessThan(0.002));
  });
});

describe('podpowiedź grubości', () => {
  it('E standard, 25,5″, średnio → 10-13-17-26-36-46', () => {
    const s = suggestSingles(tuned(E_STD), feelTargets('medium', 6));
    expect(s.map((x) => x.spec.gauge)).toEqual([0.01, 0.013, 0.017, 0.026, 0.036, 0.046]);
    expect(s.map((x) => x.spec.construction)).toEqual(['plain', 'plain', 'plain', 'wound', 'wound', 'wound']);
    for (const x of s) expect(Math.abs(x.rel)).toBeLessThan(0.001);
  });
  it('lżej → 9-42, mocniej → 11-49 (E standard, 25,5″)', () => {
    expect(suggestSingles(tuned(E_STD), feelTargets('light', 6)).map((x) => x.spec.gauge)).toEqual([0.009, 0.011, 0.016, 0.024, 0.032, 0.042]);
    expect(suggestSingles(tuned(E_STD), feelTargets('heavy', 6)).map((x) => x.spec.gauge)).toEqual([0.011, 0.014, 0.018, 0.028, 0.038, 0.049]);
  });
  it('Drop C na 24,75″ wymaga grubszych strun, a niski strój zamienia gładką G na owijaną, gdy trzeba', () => {
    const s = suggestSingles(tuned('D4 A3 F3 C3 G2 C2', 24.75), feelTargets('medium', 6));
    expect(s[5].spec.gauge).toBeGreaterThan(0.056);
    const low = suggestSingles(tuned('A3 E3 C3 G2 D2 A1', 25.5), feelTargets('heavy', 6));
    expect(low[2].spec.construction).toBe('wound');
    expect(low[2].note).toMatch(/owijan/);
    for (const x of s) expect(Math.abs(x.rel)).toBeLessThan(0.06);
  });
  it('7 i 8 strun', () => {
    const s7 = suggestSingles(tuned(E_STD + ' B1'), feelTargets('medium', 7));
    expect(s7[6].spec.gauge).toBe(0.059);
    const s8 = suggestSingles(tuned(E_STD + ' B1 F#1', 26.5), feelTargets('light', 8));
    expect(s8[7].spec.gauge).toBe(0.065);
  });
  it('„zachowaj to, co lubię”: ta sama konfiguracja → te same grubości, krótsza menzura → grubsze', () => {
    const current: Setup = { ...tuned(E_STD), strings: setSpecs(setById('daddario-exl110')!) };
    const keep = keepTargets(current)!;
    expect(suggestSingles(tuned(E_STD), keep).map((x) => x.spec.gauge)).toEqual([0.01, 0.013, 0.017, 0.026, 0.036, 0.046]);
    const shorter = suggestSingles(tuned('D4 A3 F3 C3 G2 D2', 24.75), keep);
    expect(shorter[5].spec.gauge).toBeGreaterThan(0.046);
    shorter.forEach((x, i) => expect(Math.abs(x.tension - keep[i].tension) / keep[i].tension).toBeLessThan(0.06));
  });
});

describe('ranking gotowych kompletów', () => {
  it('E standard, średnio: na czele komplety 10-46 z zerowym odchyleniem', () => {
    const r = rankSets(tuned(E_STD), feelTargets('medium', 6));
    expect(r[0].set.gauges.map((g) => g.gauge)).toEqual([0.01, 0.013, 0.017, 0.026, 0.036, 0.046]);
    expect(r[0].fit).toBe('good');
    expect(r[0].rms).toBeLessThan(0.02);
    // posortowane rosnąco
    for (let i = 1; i < r.length; i++) expect(r[i].rms).toBeGreaterThanOrEqual(r[i - 1].rms);
  });
  it('bierze tylko komplety o właściwej liczbie strun i podaje odchylenie na każdej strunie', () => {
    const r = rankSets(tuned(E_STD + ' B1'), feelTargets('medium', 7));
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.set.strings).toBe(7);
      expect(x.strings).toHaveLength(7);
      for (const s of x.strings) expect(s.delta).toBeCloseTo((s.tension as number) - s.target, 9);
    }
  });
  it('bardzo niski strój na krótkiej menzurze: brak dobrze pasujących kompletów', () => {
    const r = rankSets(tuned('A3 E3 C3 G2 D2 G1', 24.75), feelTargets('heavy', 6));
    expect(r.every((x) => x.fit !== 'good')).toBe(true);
  });
  it('komplety Stringjoy liczone z mas Stringjoy (dane producenta)', () => {
    const sj = sets.filter((s) => s.brand === 'stringjoy');
    expect(sj.length).toBeGreaterThan(10);
    for (const s of sj) for (const spec of setSpecs(s)) expect(resolveString(spec).kind, `${s.id} ${spec.gauge}`).toBe('manufacturer');
  });
});

describe('masy: dane producenta, szacunki, własne', () => {
  it('dokładna grubość D\'Addario to dane producenta', () => {
    const r = resolveString({ gauge: 0.046, construction: 'wound', family: 'daddario:nps-round' });
    expect(r.kind).toBe('manufacturer');
    expect(r.item).toBe('NW046');
  });
  it('brakująca grubość jest interpolowana i oznaczona jako szacunek', () => {
    const r = resolveString({ gauge: 0.047, construction: 'wound', family: 'daddario:nps-round' });
    expect(r.kind).toBe('estimate');
    expect(r.label).toMatch(/interpolacja/);
    const a = resolveString({ gauge: 0.046, construction: 'wound', family: 'daddario:nps-round' }).unitWeight!;
    const b = resolveString({ gauge: 0.048, construction: 'wound', family: 'daddario:nps-round' }).unitWeight!;
    expect(r.unitWeight!).toBeGreaterThan(a);
    expect(r.unitWeight!).toBeLessThan(b);
  });
  it('producent bez danych: szacunek ze struny D\'Addario tej samej budowy', () => {
    const r = estimateFromFamily('daddario:plain-steel', 0.01);
    expect(r.kind).toBe('estimate');
    expect(r.unitWeight).toBeCloseTo(2.21639e-5, 9);
  });
  it('poza zakresem danych prosi o własną masę', () => {
    expect(resolveString({ gauge: 0.2, construction: 'wound', family: 'daddario:nps-round' }).kind).toBe('missing');
  });
  it('własna masa ma pierwszeństwo', () => {
    const r = resolveString({ gauge: 0.046, construction: 'wound', family: 'daddario:nps-round', unitWeight: 0.0004, unitWeightKind: 'custom' });
    expect(r).toMatchObject({ kind: 'custom', unitWeight: 0.0004 });
  });
});

describe('ostrzeżenia', () => {
  const base: Setup = { ...tuned(E_STD), strings: setSpecs(setById('daddario-exl120')!) };
  it('duża zmiana sumy naciągu (pręt, sprężyny tremolo) w obu jednostkach', () => {
    const heavier = computeSetup({ ...base, strings: setSpecs(setById('daddario-exl115')!) });
    const w = warningsFor(heavier, computeSetup(base));
    const total = w.find((x) => x.title.startsWith('Suma naciągu'))!;
    expect(total.level).toBe('danger');
    expect(total.title).toMatch(/lbs/);
    expect(total.title).toMatch(/kg/);
    expect(total.text).toMatch(/pręt/);
    expect(total.text).toMatch(/sprężyny/);
  });
  it('grubsze struny: siodełko i klucze', () => {
    const drop = computeSetup({ ...tuned('D4 A3 F3 C3 G2 C2'), strings: setSpecs(setById('daddario-exl148')!) });
    const w = warningsFor(drop, computeSetup(base));
    expect(w.some((x) => /siodełk/.test(x.text))).toBe(true);
    const eight = computeSetup({ ...tuned(E_STD + ' B1 F#1', 26.5), strings: setSpecs(setById('daddario-nyxl0980')!) });
    expect(warningsFor(eight, null).some((x) => /kluczu/.test(x.title))).toBe(true);
  });
  it('bez zmian: brak ostrzeżenia o sumie', () => {
    const r = computeSetup(base);
    expect(warningsFor(r, r).some((x) => x.title.startsWith('Suma'))).toBe(false);
  });
});

describe('producent bez danych o masach', () => {
  it('struny z jego kompletu to szacunki ze strun D\'Addario tej samej budowy, nigdy „dane producenta”', async () => {
    const { setGaugeToSpec } = await import('../../src/core/catalog');
    const fake = { id: 'x-1046', sku: null, name: '10–46', strings: 6, brand: 'dr', brandName: 'DR Strings', source: { url: 'https://example.com', accessed: '2026-12-12' }, gauges: [] };
    const plain = resolveString(setGaugeToSpec(fake, { gauge: 0.01, construction: 'plain', family: 'plain-steel' }));
    expect(plain.kind).toBe('estimate');
    expect(plain.unitWeight).toBeCloseTo(2.21639e-5, 9);
    expect(plain.label).toMatch(/szacunek wg D'Addario PL/);
    const wound = resolveString(setGaugeToSpec(fake, { gauge: 0.047, construction: 'wound', family: 'nps-round' }));
    expect(wound.kind).toBe('estimate');
    expect(wound.label).toMatch(/interpolacja/);
  });
});

describe('Ernie Ball', () => {
  it('Regular Slinky 10–46: masy z String Tension Guide, naciągi w obu jednostkach', async () => {
    const { sets, setSpecs } = await import('../../src/core/catalog');
    const rs = sets.find((s) => s.sku === 'P02221')!;
    expect(rs.name).toBe('Regular Slinky');
    const res = setSpecs(rs).map((sp) => resolveString(sp));
    expect(res.every((r) => r.kind === 'manufacturer')).toBe(true);
    expect(res.map((r) => r.item)).toEqual(['P01010', 'P01013', 'P01017', 'P01126', 'P01136', 'P01146']);
    // P01010 = 0,000024 lb/cal, E4 przy 25,5": T = UW·(2Lf)²/386,4
    const t = tensionLbs(res[0].unitWeight!, 25.5, frequency(midiFromName('E4')!, 440));
    expect(t).toBeCloseTo(17.55, 1);
    expect(t * 0.45359237).toBeCloseTo(7.96, 1);
  });
  it('Cobalt: owijane z tabeli Cobalt, gładkie oznaczone jako szacunek z Plain Steel tego producenta', async () => {
    const { sets, setSpecs } = await import('../../src/core/catalog');
    const res = setSpecs(sets.find((s) => s.sku === 'P02721')!).map((sp) => resolveString(sp));
    expect(res.slice(0, 3).every((r) => r.kind === 'estimate' && /szacunek wg Ernie Ball/.test(r.label))).toBe(true);
    expect(res[0].unitWeight).toBeCloseTo(0.000024, 9);
    expect(res.slice(3).map((r) => [r.kind, r.item])).toEqual([['manufacturer', 'P10426'], ['manufacturer', 'P10436'], ['manufacturer', 'P10446']]);
  });
  it('RPS: owijane to szacunek z Nickel Wound, gładkie to dane producenta', async () => {
    const { sets, setSpecs } = await import('../../src/core/catalog');
    const res = setSpecs(sets.find((s) => s.sku === 'P02240')!).map((sp) => resolveString(sp));
    expect(res.slice(0, 3).every((r) => r.kind === 'manufacturer')).toBe(true);
    expect(res.slice(3).every((r) => r.kind === 'estimate' && /P011/.test(r.label))).toBe(true);
  });
  it('komplety 7- i 8-strunowe Ernie Ball są w bazie', async () => {
    const { sets } = await import('../../src/core/catalog');
    const eb = sets.filter((s) => s.brand === 'ernie-ball');
    expect(eb.filter((s) => s.strings === 7).length).toBeGreaterThanOrEqual(6);
    expect(eb.filter((s) => s.strings === 8).length).toBeGreaterThanOrEqual(3);
  });
});
