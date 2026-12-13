// Obliczenia: naciągi konfiguracji, docelowe naciągi, podpowiedź grubości, ranking kompletów, ostrzeżenia.
import {
  type CatalogSet,
  type Construction,
  type Resolved,
  type StringSpec,
  familyStrings,
  resolveString,
  setById,
  setSpecs,
  sets as allSets,
} from './catalog';
import { frequency, midiFromName } from './notes';
import { tensionLbs, unitWeightFor } from './units';
import { fmtDelta, fmtGauge as fmtG, fmtTension } from './format';

export interface Tuned {
  scale: number; // cale
  tuning: number[]; // MIDI, od struny 1 (najcieńszej)
  a4: number;
}
export interface Setup extends Tuned {
  strings: StringSpec[];
}

export interface StringResult {
  index: number;
  midi: number;
  freq: number;
  spec: StringSpec;
  resolved: Resolved;
  /** lbs; null, gdy brak masy jednostkowej */
  tension: number | null;
}
export interface SetupResult {
  strings: StringResult[];
  total: number | null;
  complete: boolean;
}

export function computeSetup(setup: Setup): SetupResult {
  const strings = setup.tuning.map((midi, i) => {
    const spec = setup.strings[i];
    const freq = frequency(midi, setup.a4);
    const resolved: Resolved = spec ? resolveString(spec) : { unitWeight: null, kind: 'missing', label: 'brak struny' };
    const tension = resolved.unitWeight ? tensionLbs(resolved.unitWeight, setup.scale, freq) : null;
    return { index: i, midi, freq, spec, resolved, tension };
  });
  const complete = strings.every((s) => s.tension !== null);
  const total = complete ? strings.reduce((a, s) => a + (s.tension as number), 0) : null;
  return { strings, total, complete };
}

// ---------------- Docelowe naciągi ----------------

export type Feel = 'light' | 'medium' | 'heavy';
export const FEEL_LABEL: Record<Feel, string> = { light: 'Lżej', medium: 'Średnio', heavy: 'Mocniej' };

/**
 * Komplety wzorcowe. Naciągi docelowe to naciągi tych kompletów w ich stroju i menzurze
 * (liczone z mas D'Addario, zgodne z tabelą naciągów D'Addario):
 *  - struny 1–6: komplety 6-strunowe 9–42 / 10–46 / 11–49 w E standard, 25,5″,
 *  - struna 7: komplety 7-strunowe w B standard, 25,5″,
 *  - struna 8: komplety 8-strunowe w F# standard, 26,5″ (domyślna menzura D'Addario dla 8 strun).
 */
export const REFERENCE: Record<Feel, { six: string; seven: string; eight: string }> = {
  light: { six: 'daddario-exl120', seven: 'daddario-exl120-7', eight: 'daddario-exl120-8' },
  medium: { six: 'daddario-exl110', seven: 'daddario-exl110-7', eight: 'daddario-exl140-8' },
  heavy: { six: 'daddario-exl115', seven: 'daddario-nyxl1164', eight: 'daddario-nyxl0980' },
};
const REF_CONFIG = {
  six: { scale: 25.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'] },
  seven: { scale: 25.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2', 'B1'] },
  eight: { scale: 26.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2', 'B1', 'F#1'] },
};

export interface TargetString {
  tension: number;
  construction: Construction;
  /** skąd wzięła się wartość docelowa */
  from: string;
}

function refString(setId: string, index: number, cfgKey: keyof typeof REF_CONFIG): TargetString {
  const set = setById(setId);
  if (!set) throw new Error('Brak kompletu wzorcowego ' + setId);
  const cfg = REF_CONFIG[cfgKey];
  const spec = setSpecs(set)[index];
  const r = resolveString(spec);
  const tension = tensionLbs(r.unitWeight as number, cfg.scale, frequency(midiFromName(cfg.notes[index]) as number, 440));
  return { tension, construction: spec.construction, from: `${set.brandName} ${set.name}, struna ${index + 1} (${cfg.notes[index]}, ${String(cfg.scale).replace('.', ',')}″)` };
}

export function feelTargets(feel: Feel, count: number): TargetString[] {
  const ref = REFERENCE[feel];
  const out: TargetString[] = [];
  for (let i = 0; i < count; i++) {
    if (i < 6) out.push(refString(ref.six, i, 'six'));
    else if (i === 6) out.push(refString(ref.seven, 6, 'seven'));
    else out.push(refString(ref.eight, 7, 'eight'));
  }
  return out;
}

/** Tryb „zachowaj to, co lubię”: naciągi obecnego ustawienia. null, gdy któraś struna nie ma masy. */
export function keepTargets(current: Setup): TargetString[] | null {
  const r = computeSetup(current);
  if (!r.complete) return null;
  return r.strings.map((s) => ({ tension: s.tension as number, construction: s.spec.construction, from: 'obecne ustawienie' }));
}

// ---------------- Podpowiedź grubości z pojedynczych strun ----------------

export interface Suggestion {
  index: number;
  midi: number;
  target: number;
  spec: StringSpec;
  uw: number;
  tension: number;
  /** względne odchylenie od celu */
  rel: number;
  note?: string;
}

/** Najgrubsza gładka struna, jaką proponujemy, zanim przejdziemy na owijaną (i odwrotnie). */
export const MAX_PLAIN_SUGGESTED = 0.022;

function bestIn(familyKey: string, needUw: number, scale: number, freq: number) {
  const list = familyStrings.get(familyKey) ?? [];
  let best = null as null | { s: (typeof list)[number]; t: number; err: number };
  for (const s of list) {
    const t = tensionLbs(s.unitWeight, scale, freq);
    const err = Math.abs(Math.log(s.unitWeight / needUw));
    if (!best || err < best.err) best = { s, t, err };
  }
  return best;
}

export function suggestSingles(
  tuned: Tuned,
  targets: TargetString[],
  families: { plain: string; wound: string } = { plain: 'daddario:plain-steel', wound: 'daddario:nps-round' },
): Suggestion[] {
  return tuned.tuning.map((midi, i) => {
    const target = targets[i];
    const freq = frequency(midi, tuned.a4);
    const need = unitWeightFor(target.tension, tuned.scale, freq);
    const plain = bestIn(families.plain, need, tuned.scale, freq);
    const wound = bestIn(families.wound, need, tuned.scale, freq);
    let use: 'plain' | 'wound' = target.construction;
    let note: string | undefined;
    if (use === 'plain' && plain && plain.s.gauge > MAX_PLAIN_SUGGESTED && wound) {
      use = 'wound';
      note = `gładka musiałaby mieć ${plain.s.gauge.toFixed(4).replace(/0$/, '')}″, więc proponuję owijaną`;
    } else if (use === 'wound' && wound && plain && wound.err > 0.03 && wound.s === (familyStrings.get(families.wound) ?? [])[0] && plain.err < wound.err) {
      use = 'plain';
      note = 'owijana byłaby cieńsza niż najcieńsza dostępna, więc proponuję gładką';
    }
    const pick = (use === 'plain' ? plain : wound) ?? plain ?? wound;
    if (!pick) throw new Error('Brak strun w katalogu');
    return {
      index: i,
      midi,
      target: target.tension,
      spec: {
        gauge: pick.s.gauge,
        construction: pick.s.construction,
        family: use === 'plain' ? families.plain : families.wound,
        unitWeight: pick.s.unitWeight,
        unitWeightKind: 'manufacturer',
        item: pick.s.item,
        label: `dane producenta: D'Addario ${pick.s.item}`,
      },
      uw: pick.s.unitWeight,
      tension: pick.t,
      rel: pick.t / target.tension - 1,
      note,
    };
  });
}

// ---------------- Ranking gotowych kompletów ----------------

export type Fit = 'good' | 'fair' | 'poor';
/** Progi dopasowania (względne odchylenie na najgorszej strunie). */
export const FIT_GOOD = 0.08;
export const FIT_FAIR = 0.15;

export interface RankedString {
  index: number;
  spec: StringSpec;
  resolved: Resolved;
  tension: number | null;
  target: number;
  delta: number | null;
  rel: number | null;
}
export interface RankedSet {
  set: CatalogSet;
  strings: RankedString[];
  rms: number;
  maxAbsRel: number;
  fit: Fit;
  estimated: boolean;
  total: number | null;
}

export function fitOf(maxAbsRel: number): Fit {
  return maxAbsRel <= FIT_GOOD ? 'good' : maxAbsRel <= FIT_FAIR ? 'fair' : 'poor';
}

export function rankSets(tuned: Tuned, targets: TargetString[], candidates: CatalogSet[] = allSets): RankedSet[] {
  const out: RankedSet[] = [];
  for (const set of candidates) {
    if (set.strings !== tuned.tuning.length) continue;
    const specs = setSpecs(set);
    const r = computeSetup({ ...tuned, strings: specs });
    if (!r.complete) continue;
    const strings: RankedString[] = r.strings.map((s, i) => {
      const target = targets[i].tension;
      const t = s.tension as number;
      return { index: i, spec: s.spec, resolved: s.resolved, tension: t, target, delta: t - target, rel: t / target - 1 };
    });
    const rels = strings.map((s) => s.rel as number);
    const rms = Math.sqrt(rels.reduce((a, x) => a + x * x, 0) / rels.length);
    const maxAbsRel = Math.max(...rels.map(Math.abs));
    out.push({ set, strings, rms, maxAbsRel, fit: fitOf(maxAbsRel), estimated: strings.some((s) => s.resolved.kind === 'estimate'), total: r.total });
  }
  out.sort((a, b) => a.rms - b.rms || a.maxAbsRel - b.maxAbsRel);
  return out;
}

// ---------------- Ostrzeżenia ----------------

export interface Warning {
  level: 'info' | 'warn' | 'danger';
  title: string;
  text: string;
  /** zmiana naciągu w lbs, gdy dotyczy (UI pokazuje lbs i kg) */
  deltaLbs?: number;
}

/** Progi ostrzeżeń: orientacyjne, opisane w README. */
export const TOTAL_CHANGE_WARN = 0.05;
export const TOTAL_CHANGE_DANGER = 0.1;
export const NUT_GAUGE_STEP = 0.004;
export const THICK_GAUGE = { 6: 0.06, 7: 0.07, 8: 0.08 } as Record<number, number>;
export const TUNER_GAUGE = 0.07;
export const LOW_TENSION = 10;
export const HIGH_TENSION = 30;

export function warningsFor(next: SetupResult, current: SetupResult | null): Warning[] {
  const w: Warning[] = [];
  const n = next.strings.length;
  if (current && current.total !== null && next.total !== null) {
    const d = next.total - current.total;
    const rel = d / current.total;
    if (Math.abs(rel) >= TOTAL_CHANGE_WARN) {
      const up = d > 0;
      w.push({
        level: Math.abs(rel) >= TOTAL_CHANGE_DANGER ? 'danger' : 'warn',
        title: `Suma naciągu ${up ? 'wzrośnie' : 'spadnie'} o ${Math.abs(rel * 100).toFixed(0)}% (${fmtDelta(d)})`,
        text: up
          ? `Z ${fmtTension(current.total)} na ${fmtTension(next.total)}. ` + 'Gryf mocniej się wygnie: sprawdź ugięcie i w razie potrzeby wyreguluj pręt. W tremolo pływającym trzeba będzie dokręcić sprężyny (mostek się podniesie). Na koniec skoryguj akcję i menzurowanie.'
          : `Z ${fmtTension(current.total)} na ${fmtTension(next.total)}. ` + 'Gryf się wyprostuje (możliwe brzęczenie): sprawdź ugięcie i wyreguluj pręt. W tremolo pływającym trzeba będzie poluzować sprężyny (mostek opadnie). Na koniec skoryguj akcję i menzurowanie.',
        deltaLbs: d,
      });
    }
  }
  next.strings.forEach((s, i) => {
    const g = s.spec?.gauge;
    if (!g) return;
    const cur = current?.strings[i]?.spec?.gauge;
    if (cur && g - cur >= NUT_GAUGE_STEP - 1e-9) {
      w.push({
        level: 'warn',
        title: `Struna ${i + 1}: grubsza o ${((g - cur) * 1000).toFixed(1).replace('.', ',')} tys. cala`,
        text: `Nowa ${fmtG(g)} zamiast ${fmtG(cur)}. Rowek w siodełku może być za wąski: struna będzie się zakleszczać i rozstrajać. Może być potrzebne poszerzenie rowka.`,
      });
    } else if (!cur && g >= (THICK_GAUGE[n] ?? 0.06)) {
      w.push({
        level: 'warn',
        title: `Struna ${i + 1}: gruba struna ${fmtG(g)}`,
        text: 'Sprawdź, czy mieści się w rowku siodełka. Może być potrzebne poszerzenie rowka.',
      });
    }
    if (g >= TUNER_GAUGE && (!cur || cur < TUNER_GAUGE)) {
      w.push({
        level: 'warn',
        title: `Struna ${i + 1}: ${fmtG(g)} może nie zmieścić się w kluczu`,
        text: 'Bardzo grube struny nie zawsze przechodzą przez otwór w trzpieniu klucza. Zmierz otwór przed zakupem.',
      });
    }
    if (s.tension !== null && s.tension < LOW_TENSION) {
      w.push({ level: 'info', title: `Struna ${i + 1}: niski naciąg`, text: `Naciąg ${fmtTension(s.tension)}. Struna może być wiotka, brzęczeć i stroić niestabilnie przy mocnym uderzeniu.` });
    }
    if (s.tension !== null && s.tension > HIGH_TENSION) {
      w.push({ level: 'info', title: `Struna ${i + 1}: wysoki naciąg`, text: `Naciąg ${fmtTension(s.tension)}. Struna będzie twarda pod palcami; trudniej o podciągnięcia.` });
    }
  });
  return w;
}

export const STRING_TENSION_LIMITS = { LOW_TENSION, HIGH_TENSION };
