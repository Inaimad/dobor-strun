// Walidacja plików danych: schemat JSON + kontrole merytoryczne.
import Ajv from 'ajv';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FAMILIES, setGaugeFamily } from '../../src/core/catalog';
import { frequency, midiFromName } from '../../src/core/notes';
import { tensionLbs } from '../../src/core/units';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
const DATA = join(ROOT, 'data');
const read = (p: string) => JSON.parse(readFileSync(join(DATA, p), 'utf8'));
const schema = (n: string) => read(`schema/${n}.schema.json`);

const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addSchema(schema('source'));
const validateStrings = ajv.compile(schema('strings'));
const validateSets = ajv.compile(schema('sets'));
const validateManufacturers = ajv.compile(schema('manufacturers'));

const stringFiles: string[] = readdirSync(join(DATA, 'strings')).filter((f: string) => f.endsWith('.json'));
const setFiles: string[] = readdirSync(join(DATA, 'sets')).filter((f: string) => f.endsWith('.json'));
const manufacturers = read('manufacturers.json');
const brandId = (name: string) => manufacturers.manufacturers.find((m: { name: string }) => m.name === name)?.id;
const TODAY = new Date().toISOString().slice(0, 10);
const STEEL_DENSITY = 0.2836; // lb/cal³; tylko do kontroli wiarygodności rzędu wielkości
const solidSteelUw = (g: number) => (Math.PI / 4) * g * g * STEEL_DENSITY;

describe('manufacturers.json', () => {
  it('jest zgodny ze schematem', () => {
    expect(validateManufacturers(manufacturers), JSON.stringify(validateManufacturers.errors)).toBe(true);
  });
  it('zawiera wszystkich wymaganych producentów, a pliki producentów z danymi istnieją', () => {
    const names = manufacturers.manufacturers.map((m: { name: string }) => m.name);
    for (const n of ["D'Addario", 'Ernie Ball', 'Elixir', 'DR Strings', 'Dunlop', 'Stringjoy']) expect(names).toContain(n);
    for (const m of manufacturers.manufacturers) for (const f of m.files ?? []) expect(existsSync(join(DATA, f)), f).toBe(true);
  });
});

describe.each(stringFiles)('strings/%s', (file: string) => {
  const d = read(`strings/${file}`);
  it('jest zgodny ze schematem', () => {
    expect(validateStrings(d), JSON.stringify(validateStrings.errors?.slice(0, 3))).toBe(true);
  });
  it('producent jest znany, a identyfikatory unikalne', () => {
    expect(brandId(d.manufacturer)).toBeTruthy();
    const ids = d.strings.map((s: { id: string }) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('każda rodzina strun jest zdefiniowana w aplikacji', () => {
    for (const s of d.strings) expect(FAMILIES.some((f) => f.key === `${brandId(d.manufacturer)}:${s.family}`), s.id).toBe(true);
  });
  it('każdy rekord ma adres źródła i datę dostępu nie z przyszłości', () => {
    for (const s of d.strings) {
      expect(s.source.url).toMatch(/^https?:\/\//);
      expect(s.source.accessed <= TODAY).toBe(true);
    }
  });
  it('masy są fizycznie wiarygodne (porównanie z pełnym prętem stalowym tej średnicy)', () => {
    for (const s of d.strings) {
      const ratio = s.unitWeight / solidSteelUw(s.gauge);
      // Stringjoy publikuje masy o 5–10% (gładkie: dokładnie 10%) wyższe niż D'Addario, a N018 o 31%;
      // dla nich dopuszczamy szerszy zakres i opisujemy rozbieżność w README.
      const woundMax = d.manufacturer === 'Stringjoy' ? 1.15 : 1.06; // płaska owijka (Chromes) nie ma szczelin: do ~1,03
      if (s.construction === 'plain') expect(ratio, s.id).toBeGreaterThan(0.95), expect(ratio, s.id).toBeLessThan(1.15);
      else expect(ratio, s.id).toBeGreaterThan(0.6), expect(ratio, s.id).toBeLessThan(woundMax);
    }
  });
  it('w obrębie rodziny masa rośnie z grubością', () => {
    const byFam = new Map<string, Array<{ gauge: number; unitWeight: number; id: string }>>();
    for (const s of d.strings) byFam.set(s.family, [...(byFam.get(s.family) ?? []), s]);
    for (const list of byFam.values()) {
      list.sort((a, b) => a.gauge - b.gauge);
      for (let i = 1; i < list.length; i++) expect(list[i].unitWeight, list[i].id).toBeGreaterThan(list[i - 1].unitWeight);
    }
  });
});

describe.each(setFiles)('sets/%s', (file: string) => {
  const d = read(`sets/${file}`);
  const brand = brandId(d.manufacturer);
  it('jest zgodny ze schematem', () => {
    expect(validateSets(d), JSON.stringify(validateSets.errors?.slice(0, 3))).toBe(true);
  });
  it('identyfikatory unikalne, liczba strun się zgadza, grubości rosną', () => {
    const ids = d.sets.map((s: { id: string }) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of d.sets) {
      expect(s.gauges.length, s.id).toBe(s.strings);
      for (let i = 1; i < s.gauges.length; i++) expect(s.gauges[i].gauge, s.id).toBeGreaterThan(s.gauges[i - 1].gauge);
    }
  });
  it('gładkie i owijane w sensownym zakresie, rodziny zdefiniowane', () => {
    for (const s of d.sets)
      for (const g of s.gauges) {
        if (g.construction === 'plain') expect(g.gauge, s.id).toBeLessThanOrEqual(0.026);
        else expect(g.gauge, s.id).toBeGreaterThanOrEqual(0.017);
        // rodzina producenta albo rodzina D'Addario tej samej budowy (do szacunku)
        const fam = setGaugeFamily(brand, g);
        expect(fam, `${s.id} ${g.family}`).toBeTruthy();
        expect(fam!.construction, `${s.id} ${g.family}`).toBe(g.construction);
      }
  });
  it('każdy komplet ma adres źródła i datę dostępu', () => {
    for (const s of d.sets) {
      expect(s.source.url).toMatch(/^https?:\/\//);
      expect(s.source.accessed <= TODAY).toBe(true);
    }
  });
  it('wzór odtwarza oficjalne naciągi producenta (tolerancja 0,2%)', () => {
    for (const s of d.sets.filter((x: { officialTensions?: unknown }) => x.officialTensions)) {
      const o = s.officialTensions;
      s.gauges.forEach((g: { unitWeight: number }, i: number) => {
        const t = tensionLbs(g.unitWeight, o.scale, frequency(midiFromName(o.notes[i])!, 440));
        expect(Math.abs(t / o.tensionsLbs[i] - 1), `${s.id} struna ${i + 1}`).toBeLessThan(0.002);
      });
    }
  });
});

describe("D'Addario: zgodność z danymi z zadania", () => {
  const sets = read('sets/daddario.json').sets;
  it('EXL110: NW036 ≈ 19,0 lbs (8,62 kg), NW046 ≈ 16,9 lbs (7,67 kg), jak na stronie produktu', () => {
    const exl = sets.find((s: { sku: string }) => s.sku === 'EXL110');
    const t36 = tensionLbs(exl.gauges[4].unitWeight, 25.5, frequency(midiFromName('A2')!));
    const t46 = tensionLbs(exl.gauges[5].unitWeight, 25.5, frequency(midiFromName('E2')!));
    expect(t36).toBeCloseTo(19.0, 1);
    expect(t46).toBeCloseTo(16.9, 1);
    expect(t36 * 0.45359237).toBeCloseTo(8.62, 1);
    expect(t46 * 0.45359237).toBeCloseTo(7.67, 1);
  });
  it('sprzeczne masy w źródle: rekord w cytacie to ten, z którego wzięto masę', () => {
    const strings = read('strings/daddario.json').strings;
    const report = JSON.parse(readFileSync(join(ROOT, 'docs/import-report.json'), 'utf8'));
    for (const c of report.daddario.conflicts) {
      const s = strings.find((x: { item: string }) => x.item === c.item);
      expect(s.unitWeight).toBe(c.chosen);
      expect(s.source.record).toBe(c.chosenRecord);
    }
  });
  it('starszy katalog (PDF 13934): transkrypcja jest spójna z wydrukowanymi naciągami', () => {
    const old = JSON.parse(readFileSync(join(ROOT, 'docs/daddario-13934-chart.json'), 'utf8'));
    let checked = 0;
    for (const r of old.rows)
      r.notes.forEach((n: string, i: number) => {
        const printed = r.printedLbs[i];
        if (printed === null) return;
        const t = tensionLbs(r.unitWeight, 25.5, frequency(midiFromName(n)!));
        expect(Math.abs(t - printed), `${r.item} ${n}`).toBeLessThanOrEqual(0.051 + printed * 0.002);
        checked++;
      });
    expect(checked).toBeGreaterThan(300);
  });
});
