import { describe, expect, it } from 'vitest';
import { setById, setSpecs } from '../../src/core/catalog';
import { cleanProfile, decodeState, defaultState, encodeState, exportProfiles, importProfiles } from '../../src/core/model';
import { createStorage } from '../../src/core/storage';

describe('localStorage', () => {
  it('działa na pamięci, gdy localStorage rzuca wyjątek', () => {
    const s = createStorage(() => {
      throw new Error('SecurityError');
    });
    expect(s.available).toBe(false);
    expect(s.set('a', '1')).toBe(false);
    expect(s.get('a')).toBe('1');
    s.remove('a');
    expect(s.get('a')).toBeNull();
  });
  it('działa na pamięci, gdy zapis jest zablokowany', () => {
    const broken = { setItem() { throw new Error('QuotaExceededError'); }, getItem() { return null; }, removeItem() {} } as unknown as Storage;
    const s = createStorage(() => broken);
    expect(s.available).toBe(false);
    s.set('k', 'v');
    expect(s.get('k')).toBe('v');
  });
  it('używa localStorage, gdy jest dostępny', () => {
    const m = new Map<string, string>();
    const ls = { setItem: (k: string, v: string) => m.set(k, v), getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k) } as unknown as Storage;
    const s = createStorage(() => ls);
    expect(s.available).toBe(true);
    s.set('x', 'y');
    expect(m.get('x')).toBe('y');
  });
});

describe('profile: eksport i import JSON', () => {
  const p = cleanProfile({ name: 'Les Paul', scale: 24.75, count: 6, tuning: [62, 57, 53, 48, 43, 38], strings: setSpecs(setById('daddario-exl115')!), setId: 'daddario-exl115', a4: 440 })!;
  it('profil przechodzi eksport → import bez zmian', () => {
    const r = importProfiles(exportProfiles([p]));
    expect(r.error).toBeUndefined();
    expect(r.profiles).toHaveLength(1);
    expect(r.profiles[0]).toEqual(p);
  });
  it('odrzuca niepoprawne profile i zły JSON', () => {
    expect(importProfiles('{nie json').error).toBeTruthy();
    expect(importProfiles('{"a":1}').error).toBeTruthy();
    const r = importProfiles(JSON.stringify({ profiles: [p, { name: 'zła', scale: 'x' }, { ...p, count: 9 }, { ...p, tuning: [1, 2] }] }));
    expect(r.profiles).toHaveLength(1);
    expect(r.rejected).toBe(3);
  });
  it('przyjmuje też gołą tablicę profili i własne masy jednostkowe', () => {
    const custom = { ...p, strings: p.strings.map((s, i) => (i === 0 ? { gauge: 0.0105, construction: 'plain', family: 'daddario:plain-steel', unitWeight: 0.0000245, unitWeightKind: 'custom' } : s)) };
    const r = importProfiles(JSON.stringify([custom]));
    expect(r.profiles[0].strings[0]).toMatchObject({ gauge: 0.0105, unitWeight: 0.0000245, unitWeightKind: 'custom' });
  });
});

describe('link: stan w adresie', () => {
  it('stan przechodzi zakodowanie → odkodowanie', () => {
    const s = defaultState();
    s.mode = 'keep';
    s.target = { scale: 24.75, tuning: [62, 57, 53, 48, 43, 36] };
    s.compare = [{ id: 'x1', name: 'Mój ąęś', scale: 25.5, tuning: s.guitar.tuning, strings: s.guitar.strings, setId: 'daddario-exl110' }];
    const back = decodeState('#s=' + encodeState(s))!;
    expect(back.mode).toBe('keep');
    expect(back.target).toEqual(s.target);
    expect(back.guitar.strings.map((x) => x.gauge)).toEqual(s.guitar.strings.map((x) => x.gauge));
    expect(back.guitar.strings[0].unitWeight).toBe(s.guitar.strings[0].unitWeight);
    expect(back.compare[0].name).toBe('Mój ąęś');
  });
  it('ignoruje uszkodzony link', () => {
    expect(decodeState('#s=!!!')).toBeNull();
    expect(decodeState('#s=eyJ2Ijo5fQ')).toBeNull();
    expect(decodeState('')).toBeNull();
  });
});
