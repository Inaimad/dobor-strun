// Model stanu aplikacji, profile gitar, walidacja importu oraz zapis stanu w adresie (link).
import { type StringSpec, DEFAULT_FAMILY, familyByKey, setById, setSpecs } from './catalog';
import type { Feel } from './engine';
import { defaultTuning, tuningMidi } from './tunings';

export type StringCount = 6 | 7 | 8;

export interface Guitar {
  name: string;
  scale: number;
  count: StringCount;
  tuning: number[];
  strings: StringSpec[];
  setId: string | null;
}

export interface CompareConfig {
  id: string;
  name: string;
  scale: number;
  tuning: number[];
  strings: StringSpec[];
  setId: string | null;
}

export interface AppState {
  v: 1;
  a4: number;
  guitar: Guitar;
  target: { scale: number; tuning: number[] };
  mode: 'feel' | 'keep';
  feel: Feel;
  brands: string[];
  compare: CompareConfig[];
}

export interface Profile extends Guitar {
  id: string;
  a4: number;
  savedAt: string;
}

export const MAX_COMPARE = 4;

export const DEFAULT_SET: Record<StringCount, string> = { 6: 'daddario-exl110', 7: 'daddario-exl110-7', 8: 'daddario-exl120-8' };
export const DEFAULT_SCALE: Record<StringCount, number> = { 6: 25.5, 7: 25.5, 8: 26.5 };

let counter = 0;
export const newId = (prefix = 'c') => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function defaultGuitar(count: StringCount = 6): Guitar {
  const setId = DEFAULT_SET[count];
  return { name: 'Moja gitara', scale: DEFAULT_SCALE[count], count, tuning: tuningMidi(defaultTuning(count)), strings: setSpecs(setById(setId)!), setId };
}

export function defaultState(): AppState {
  const guitar = defaultGuitar(6);
  return {
    v: 1,
    a4: 440,
    guitar,
    target: { scale: guitar.scale, tuning: [...guitar.tuning] },
    mode: 'feel',
    feel: 'medium',
    brands: [],
    compare: [],
  };
}

// ---------- walidacja (import profili i link) ----------

const isNum = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;

export function cleanSpec(x: unknown): StringSpec | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (!isNum(o.gauge, 0.004, 0.2)) return null;
  if (o.construction !== 'plain' && o.construction !== 'wound') return null;
  const family = typeof o.family === 'string' && familyByKey(o.family) ? o.family : DEFAULT_FAMILY[o.construction];
  const spec: StringSpec = { gauge: o.gauge, construction: o.construction, family };
  if (isNum(o.unitWeight, 1e-7, 0.01) && (o.unitWeightKind === 'custom' || o.unitWeightKind === 'manufacturer')) {
    spec.unitWeight = o.unitWeight;
    spec.unitWeightKind = o.unitWeightKind;
  }
  if (typeof o.item === 'string') spec.item = o.item.slice(0, 40);
  if (typeof o.maker === 'string' && /^[a-z0-9-]{1,40}$/.test(o.maker)) spec.maker = o.maker;
  if (typeof o.label === 'string') spec.label = o.label.slice(0, 120);
  return spec;
}

function cleanTuning(x: unknown, count: number): number[] | null {
  if (!Array.isArray(x) || x.length !== count) return null;
  return x.every((m) => Number.isInteger(m) && m >= 12 && m <= 96) ? (x as number[]) : null;
}

export function cleanGuitar(x: unknown): Guitar | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const count = o.count;
  if (count !== 6 && count !== 7 && count !== 8) return null;
  if (!isNum(o.scale, 10, 40)) return null;
  const tuning = cleanTuning(o.tuning, count);
  if (!tuning) return null;
  if (!Array.isArray(o.strings) || o.strings.length !== count) return null;
  const strings = o.strings.map(cleanSpec);
  if (strings.some((s) => !s)) return null;
  return {
    name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 80) : 'Gitara',
    scale: o.scale,
    count,
    tuning,
    strings: strings as StringSpec[],
    setId: typeof o.setId === 'string' && setById(o.setId) ? o.setId : null,
  };
}

export function cleanProfile(x: unknown): Profile | null {
  const g = cleanGuitar(x);
  if (!g) return null;
  const o = x as Record<string, unknown>;
  return {
    ...g,
    id: typeof o.id === 'string' && /^[a-z0-9]{3,40}$/i.test(o.id) ? o.id : newId('p'),
    a4: isNum(o.a4, 400, 480) ? o.a4 : 440,
    savedAt: typeof o.savedAt === 'string' ? o.savedAt.slice(0, 30) : new Date().toISOString(),
  };
}

export const PROFILE_FORMAT = 'dobor-strun/profile-v1';

export function exportProfiles(profiles: Profile[]): string {
  return JSON.stringify({ format: PROFILE_FORMAT, exported: new Date().toISOString(), profiles }, null, 2);
}

export function importProfiles(text: string): { profiles: Profile[]; rejected: number; error?: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { profiles: [], rejected: 0, error: 'To nie jest poprawny plik JSON.' };
  }
  const list = Array.isArray(data) ? data : (data as { profiles?: unknown })?.profiles;
  if (!Array.isArray(list)) return { profiles: [], rejected: 0, error: 'Plik nie zawiera listy profili.' };
  const profiles = list.map(cleanProfile).filter((p): p is Profile => !!p);
  return { profiles, rejected: list.length - profiles.length };
}

export function cleanState(x: unknown): AppState | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1) return null;
  const guitar = cleanGuitar(o.guitar);
  if (!guitar) return null;
  const t = o.target as Record<string, unknown> | undefined;
  const tTuning = t ? cleanTuning(t.tuning, guitar.count) : null;
  const target = t && isNum(t.scale, 10, 40) && tTuning ? { scale: t.scale, tuning: tTuning } : { scale: guitar.scale, tuning: [...guitar.tuning] };
  const compare: CompareConfig[] = [];
  if (Array.isArray(o.compare)) {
    for (const c of o.compare.slice(0, MAX_COMPARE)) {
      const cc = c as Record<string, unknown>;
      if (!cc || !isNum(cc.scale, 10, 40) || !Array.isArray(cc.tuning) || !Array.isArray(cc.strings)) continue;
      const n = cc.tuning.length;
      if (n !== 6 && n !== 7 && n !== 8) continue;
      const tuning = cleanTuning(cc.tuning, n);
      const strings = cc.strings.map(cleanSpec);
      if (!tuning || strings.length !== n || strings.some((s) => !s)) continue;
      compare.push({
        id: newId(),
        name: typeof cc.name === 'string' ? cc.name.slice(0, 60) : 'Konfiguracja',
        scale: cc.scale,
        tuning,
        strings: strings as StringSpec[],
        setId: typeof cc.setId === 'string' && setById(cc.setId) ? cc.setId : null,
      });
    }
  }
  return {
    v: 1,
    a4: isNum(o.a4, 400, 480) ? o.a4 : 440,
    guitar,
    target,
    mode: o.mode === 'keep' ? 'keep' : 'feel',
    feel: o.feel === 'light' || o.feel === 'heavy' ? o.feel : 'medium',
    brands: Array.isArray(o.brands) ? o.brands.filter((b): b is string => typeof b === 'string').slice(0, 20) : [],
    compare,
  };
}

// ---------- link: stan w adresie (#s=...) ----------

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(s: string): string {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)));
}

/** Kompaktowy zapis struny w linku: [grubość, budowa, rodzina, masa?, rodzaj masy?, symbol?] */
type PackedSpec = [number, 0 | 1, string, (number | null)?, ('m' | 'c' | '')?, string?, string?];
const packSpec = (s: StringSpec): PackedSpec => {
  const p: PackedSpec = [s.gauge, s.construction === 'wound' ? 1 : 0, s.family];
  if (s.unitWeight !== undefined && s.unitWeightKind) p.push(s.unitWeight, s.unitWeightKind === 'custom' ? 'c' : 'm', s.item ?? '');
  if (s.maker) {
    while (p.length < 6) p.push(p.length === 3 ? null : '');
    p.push(s.maker);
  }
  return p;
};
const unpackSpec = (p: unknown): unknown => {
  if (!Array.isArray(p)) return null;
  const [gauge, w, family, unitWeight, kind, item, maker] = p as PackedSpec;
  return { gauge, construction: w ? 'wound' : 'plain', family, maker, unitWeight: unitWeight ?? undefined, unitWeightKind: kind === 'c' ? 'custom' : kind === 'm' ? 'manufacturer' : undefined, item: item || undefined, label: kind === 'm' && item ? `dane producenta ${item}` : undefined };
};

export function encodeState(s: AppState): string {
  const packed = {
    ...s,
    guitar: { ...s.guitar, strings: s.guitar.strings.map(packSpec) },
    compare: s.compare.map((c) => ({ name: c.name, scale: c.scale, tuning: c.tuning, setId: c.setId, strings: c.strings.map(packSpec) })),
  };
  return toBase64Url(JSON.stringify(packed));
}

export function decodeState(hash: string): AppState | null {
  const m = /(?:^#|&)s=([A-Za-z0-9_-]+)/.exec(hash);
  if (!m) return null;
  try {
    const raw = JSON.parse(fromBase64Url(m[1]));
    raw.guitar.strings = raw.guitar.strings.map(unpackSpec);
    raw.compare = (raw.compare ?? []).map((c: { strings: unknown[] }) => ({ ...c, strings: c.strings.map(unpackSpec) }));
    return cleanState(raw);
  } catch {
    return null;
  }
}
