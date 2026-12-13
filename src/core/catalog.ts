// Katalog strun i kompletów: wczytuje pliki JSON z /data i odpowiada na pytanie
// "jaka jest masa jednostkowa tej struny i skąd ją wiemy".
import manufacturersFile from '../../data/manufacturers.json';

// Wszystkie pliki z /data/strings i /data/sets są wczytywane automatycznie:
// nowy producent = wpis w manufacturers.json + plik JSON, bez zmian w kodzie.
const stringModules = import.meta.glob('../../data/strings/*.json', { eager: true, import: 'default' });
const setModules = import.meta.glob('../../data/sets/*.json', { eager: true, import: 'default' });

export type Construction = 'plain' | 'wound';
export type DataKind = 'manufacturer' | 'estimate' | 'custom' | 'missing';

export interface Source {
  url: string;
  via?: string;
  snapshot?: string;
  accessed: string;
  record?: string;
  crossCheck?: string;
}

export interface CatalogString {
  id: string;
  item: string;
  family: string;
  construction: Construction;
  material?: string;
  gauge: number;
  unitWeight: number;
  data: 'manufacturer';
  note?: string;
  source: Source;
}

export interface SetGauge {
  gauge: number;
  construction: Construction;
  family: string;
  item?: string;
  unitWeight?: number;
  data?: 'manufacturer';
}

export interface StringSet {
  id: string;
  sku: string | null;
  name: string;
  strings: number;
  woundMaterial?: string | null;
  source: Source;
  gauges: SetGauge[];
  officialTensions?: { scale: number; notes: string[]; tensionsLbs: number[]; tensionsKg?: number[]; source: Source };
}

export interface CatalogSet extends StringSet {
  brand: string; // id producenta
  brandName: string;
}

export interface Manufacturer {
  id: string;
  name: string;
  status: 'ok' | 'partial' | 'unavailable';
  summary: string;
  unitWeights?: 'manufacturer' | 'estimate' | 'none';
  files?: string[];
  attempts?: { url: string; date: string; result: string }[];
}

interface StringsFile {
  manufacturer: string;
  strings: CatalogString[];
}
interface SetsFile {
  manufacturer: string;
  sets: StringSet[];
}

export interface Family {
  /** klucz: "<producent>:<rodzina>" */
  key: string;
  brand: string;
  family: string;
  construction: Construction;
  label: string;
  /** krótka nazwa do list wyboru */
  short: string;
  /** Rodzina tej samej budowy (zwykle D'Addario), z której szacujemy brakujące masy. */
  estimateFrom: string;
}

// Rodziny strun. estimateFrom wskazuje rodzinę tej samej budowy (zwykle D'Addario),
// z której szacujemy masę, gdy producent jej nie publikuje.
export const FAMILIES: Family[] = [
  { key: 'daddario:plain-steel', short: "D'Addario PL", brand: 'daddario', family: 'plain-steel', construction: 'plain', label: "D'Addario PL – stal gładka", estimateFrom: 'daddario:plain-steel' },
  { key: 'daddario:nps-round', short: "D'Addario NW (nikl. stal)", brand: 'daddario', family: 'nps-round', construction: 'wound', label: "D'Addario NW – owijka niklowana stal (Nickel Plated Steel)", estimateFrom: 'daddario:nps-round' },
  { key: 'daddario:ny-plain-steel', short: "D'Addario NYS", brand: 'daddario', family: 'ny-plain-steel', construction: 'plain', label: "D'Addario NYS – stal gładka NY", estimateFrom: 'daddario:ny-plain-steel' },
  { key: 'daddario:nyxl-round', short: "D'Addario NYXL", brand: 'daddario', family: 'nyxl-round', construction: 'wound', label: "D'Addario NYNW – owijka NYXL", estimateFrom: 'daddario:nyxl-round' },
  { key: 'daddario:pure-nickel-round', short: "D'Addario Pure Nickel", brand: 'daddario', family: 'pure-nickel-round', construction: 'wound', label: "D'Addario PNG – owijka czysty nikiel (Pure Nickel)", estimateFrom: 'daddario:pure-nickel-round' },
  { key: 'daddario:stainless-flat', short: "D'Addario Flat (stal nierdz.)", brand: 'daddario', family: 'stainless-flat', construction: 'wound', label: "D'Addario CG – owijka płaska, stal nierdzewna (Flat Wound)", estimateFrom: 'daddario:stainless-flat' },
  { key: 'daddario:stainless-half-round', short: "D'Addario Half Round", brand: 'daddario', family: 'stainless-half-round', construction: 'wound', label: "D'Addario – owijka półokrągła, stal nierdzewna (Half Round)", estimateFrom: 'daddario:nps-round' },
  { key: 'stringjoy:plain-steel', short: "Stringjoy", brand: 'stringjoy', family: 'plain-steel', construction: 'plain', label: 'Stringjoy – stal gładka', estimateFrom: 'daddario:plain-steel' },
  { key: 'stringjoy:nickel-round', short: "Stringjoy Nickel", brand: 'stringjoy', family: 'nickel-round', construction: 'wound', label: 'Stringjoy – owijka niklowa (Nickel Wound)', estimateFrom: 'daddario:nps-round' },
  { key: 'stringjoy:pure-nickel-round', short: "Stringjoy Pure Nickel", brand: 'stringjoy', family: 'pure-nickel-round', construction: 'wound', label: 'Stringjoy – owijka czysty nikiel (Pure Nickel)', estimateFrom: 'daddario:pure-nickel-round' },
  { key: 'ernie-ball:plain-steel', short: 'Ernie Ball', brand: 'ernie-ball', family: 'plain-steel', construction: 'plain', label: 'Ernie Ball – stal gładka (Plain Steel)', estimateFrom: 'daddario:plain-steel' },
  { key: 'ernie-ball:nickel-wound', short: 'Ernie Ball Nickel', brand: 'ernie-ball', family: 'nickel-wound', construction: 'wound', label: 'Ernie Ball – owijka niklowana stal (Nickel Wound)', estimateFrom: 'daddario:nps-round' },
  { key: 'ernie-ball:cobalt', short: 'Ernie Ball Cobalt', brand: 'ernie-ball', family: 'cobalt', construction: 'wound', label: 'Ernie Ball – owijka kobaltowa (Cobalt)', estimateFrom: 'daddario:nps-round' },
  { key: 'ernie-ball:pure-nickel', short: 'Ernie Ball Pure Nickel', brand: 'ernie-ball', family: 'pure-nickel', construction: 'wound', label: 'Ernie Ball – owijka czysty nikiel (Pure Nickel Wound)', estimateFrom: 'daddario:pure-nickel-round' },
  { key: 'ernie-ball:m-steel', short: 'Ernie Ball M-Steel', brand: 'ernie-ball', family: 'm-steel', construction: 'wound', label: 'Ernie Ball – M-Steel', estimateFrom: 'daddario:nps-round' },
  { key: 'ernie-ball:stainless', short: 'Ernie Ball Stainless', brand: 'ernie-ball', family: 'stainless', construction: 'wound', label: 'Ernie Ball – owijka ze stali nierdzewnej (Stainless Steel)', estimateFrom: 'daddario:nps-round' },
  // Struny, dla których przewodnik Ernie Ball nie podaje osobnych mas: szacunek z najbliższej tabeli tego samego producenta.
  { key: 'ernie-ball:plain-unlisted', short: 'Ernie Ball (gładka, szacunek)', brand: 'ernie-ball', family: 'plain-unlisted', construction: 'plain', label: 'Ernie Ball – stal gładka bez osobnej tabeli mas', estimateFrom: 'ernie-ball:plain-steel' },
  { key: 'ernie-ball:rps-wound', short: 'Ernie Ball RPS (szacunek)', brand: 'ernie-ball', family: 'rps-wound', construction: 'wound', label: 'Ernie Ball – owijka RPS bez osobnej tabeli mas', estimateFrom: 'ernie-ball:nickel-wound' },
];

export const DEFAULT_FAMILY: Record<Construction, string> = {
  plain: 'daddario:plain-steel',
  wound: 'daddario:nps-round',
};

export const manufacturers: Manufacturer[] = (manufacturersFile as { manufacturers: Manufacturer[] }).manufacturers;

const BRAND_BY_NAME: Record<string, string> = Object.fromEntries(manufacturers.map((m) => [m.name, m.id]));
export const brandId = (name: string) => BRAND_BY_NAME[name] ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const byPath = (m: Record<string, unknown>) => Object.keys(m).sort().map((k) => m[k]);
const stringFiles = byPath(stringModules) as StringsFile[];
const setFiles = byPath(setModules) as SetsFile[];

/** Wszystkie pojedyncze struny, pogrupowane według rodziny i posortowane po grubości. */
export const familyStrings = new Map<string, CatalogString[]>();
for (const file of stringFiles) {
  const b = brandId(file.manufacturer);
  for (const s of file.strings) {
    const key = `${b}:${s.family}`;
    if (!familyStrings.has(key)) familyStrings.set(key, []);
    familyStrings.get(key)!.push(s);
  }
}
for (const list of familyStrings.values()) list.sort((a, b) => a.gauge - b.gauge);

export const sets: CatalogSet[] = setFiles.flatMap((file) =>
  file.sets.map((s) => ({ ...s, brand: brandId(file.manufacturer), brandName: file.manufacturer })),
);

export function familyByKey(key: string): Family | undefined {
  return FAMILIES.find((f) => f.key === key);
}

export function familiesFor(construction: Construction): Family[] {
  return FAMILIES.filter((f) => f.construction === construction && (familyStrings.get(f.key)?.length ?? 0) > 0);
}

const EPS = 1e-7;

/** Struna danej rodziny o dokładnie tej grubości. */
export function findString(familyKey: string, gauge: number): CatalogString | undefined {
  return familyStrings.get(familyKey)?.find((s) => Math.abs(s.gauge - gauge) < EPS);
}

export interface Resolved {
  unitWeight: number | null;
  kind: DataKind;
  /** Krótki opis pochodzenia wartości, pokazywany w interfejsie. */
  label: string;
  item?: string;
  source?: Source;
}

/**
 * Szacunek masy z rodziny D'Addario: ta sama grubość albo interpolacja
 * log-log między sąsiednimi grubościami (masa rośnie mniej więcej z kwadratem średnicy).
 * Ekstrapolacja dopuszczalna tylko do 15% poza zakresem danych.
 */
export function estimateFromFamily(familyKey: string, gauge: number): Resolved {
  const list = familyStrings.get(familyKey) ?? [];
  const fam = familyByKey(familyKey);
  const famLabel = fam ? fam.label.split(' – ')[0] : familyKey;
  if (list.length === 0) return { unitWeight: null, kind: 'missing', label: 'brak danych o masie' };
  const exact = list.find((s) => Math.abs(s.gauge - gauge) < EPS);
  if (exact) return { unitWeight: exact.unitWeight, kind: 'estimate', label: `szacunek wg ${famLabel} ${exact.item}`, item: exact.item, source: exact.source };
  let lo = list[0];
  let hi = list[list.length - 1];
  if (gauge < lo.gauge) {
    if (gauge < lo.gauge / 1.15) return { unitWeight: null, kind: 'missing', label: 'poza zakresem danych – podaj własną masę' };
    hi = list[1] ?? lo;
  } else if (gauge > hi.gauge) {
    if (gauge > hi.gauge * 1.15) return { unitWeight: null, kind: 'missing', label: 'poza zakresem danych – podaj własną masę' };
    lo = list[list.length - 2] ?? hi;
  } else {
    for (let i = 1; i < list.length; i++) {
      if (list[i].gauge > gauge) {
        lo = list[i - 1];
        hi = list[i];
        break;
      }
    }
  }
  if (lo === hi) return { unitWeight: lo.unitWeight * (gauge / lo.gauge) ** 2, kind: 'estimate', label: `szacunek (skalowanie ${famLabel} ${lo.item})` };
  const t = (Math.log(gauge) - Math.log(lo.gauge)) / (Math.log(hi.gauge) - Math.log(lo.gauge));
  const uw = Math.exp(Math.log(lo.unitWeight) + t * (Math.log(hi.unitWeight) - Math.log(lo.unitWeight)));
  const between = gauge > lo.gauge && gauge < hi.gauge;
  return {
    unitWeight: uw,
    kind: 'estimate',
    label: `szacunek (${between ? 'interpolacja' : 'ekstrapolacja'} ${famLabel} ${lo.item}–${hi.item})`,
  };
}

export interface StringSpec {
  gauge: number;
  construction: Construction;
  /** klucz rodziny "<producent>:<rodzina>" */
  family: string;
  /** Masa podana ręcznie przez użytkownika albo zapisana w komplecie producenta. */
  unitWeight?: number;
  unitWeightKind?: 'manufacturer' | 'custom';
  item?: string;
  label?: string;
  /** Producent struny (id), gdy rodzina pochodzi od innego producenta – wtedy masa jest szacunkiem. */
  maker?: string;
}

/** Ustala masę jednostkową struny i jej pochodzenie. */
export function resolveString(spec: StringSpec): Resolved {
  if (spec.unitWeight !== undefined && spec.unitWeight > 0) {
    if (spec.unitWeightKind === 'custom') return { unitWeight: spec.unitWeight, kind: 'custom', label: 'własna masa jednostkowa' };
    return { unitWeight: spec.unitWeight, kind: 'manufacturer', label: spec.label ?? `dane producenta${spec.item ? ' ' + spec.item : ''}`, item: spec.item };
  }
  const fam = familyByKey(spec.family) ?? familyByKey(DEFAULT_FAMILY[spec.construction])!;
  if (spec.maker && spec.maker !== fam.brand) {
    // Producent struny nie publikuje masy: szacunek ze struny D'Addario tej samej budowy.
    const est = estimateFromFamily(fam.key, spec.gauge);
    if (est.kind === 'missing') return est;
    const makerName = manufacturers.find((m) => m.id === spec.maker)?.name ?? spec.maker;
    return { ...est, kind: 'estimate', label: est.label.startsWith('szacunek wg') ? `${est.label} (brak danych ${makerName})` : est.label };
  }
  const exact = findString(fam.key, spec.gauge);
  if (exact) {
    const brand = manufacturers.find((m) => m.id === fam.brand)?.name ?? fam.brand;
    return { unitWeight: exact.unitWeight, kind: 'manufacturer', label: `dane producenta: ${brand} ${exact.item}`, item: exact.item, source: exact.source };
  }
  // Brak tej grubości u producenta: najpierw interpolacja w danych tego samego producenta,
  // a gdy ich nie ma – struna D'Addario o tej samej budowie.
  const own = familyStrings.get(fam.key);
  if (own && own.length >= 2 && spec.gauge >= own[0].gauge && spec.gauge <= own[own.length - 1].gauge) {
    return estimateFromFamily(fam.key, spec.gauge);
  }
  return estimateFromFamily(fam.estimateFrom, spec.gauge);
}

/** Zamienia strunę z kompletu na specyfikację z masą (dane producenta lub szacunek). */
export function setGaugeToSpec(set: CatalogSet, g: SetGauge): StringSpec {
  const family = `${set.brand}:${g.family}`;
  if (g.unitWeight !== undefined) {
    return { gauge: g.gauge, construction: g.construction, family, unitWeight: g.unitWeight, unitWeightKind: 'manufacturer', item: g.item, label: `dane producenta: ${set.brandName} ${g.item ?? ''}`.trim() };
  }
  if (familyByKey(family)) return { gauge: g.gauge, construction: g.construction, family, item: g.item };
  // Producent bez własnych danych: rodzina D'Addario o tej samej budowie, oznaczona jako szacunek.
  const da = familyByKey(`daddario:${g.family}`);
  const fallback = da && da.construction === g.construction ? da.key : DEFAULT_FAMILY[g.construction];
  return { gauge: g.gauge, construction: g.construction, family: fallback, item: g.item, maker: set.brand };
}

/** Klucz rodziny używany do ustalenia masy struny z kompletu (do walidacji danych). */
export function setGaugeFamily(brand: string, g: SetGauge): Family | undefined {
  return familyByKey(`${brand}:${g.family}`) ?? familyByKey(`daddario:${g.family}`);
}

export function setSpecs(set: CatalogSet): StringSpec[] {
  return set.gauges.map((g) => setGaugeToSpec(set, g));
}

export function setById(id: string): CatalogSet | undefined {
  return sets.find((s) => s.id === id);
}

export function setLabel(set: CatalogSet): string {
  return `${set.brandName} ${set.name}`;
}
