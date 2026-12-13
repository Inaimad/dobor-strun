import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  type CatalogSet,
  type StringSpec,
  familyStrings,
  manufacturers,
  setById,
  setLabel,
  setSpecs,
  sets as allSets,
} from '../core/catalog';
import {
  type Feel,
  type RankedSet,
  type SetupResult,
  type TargetString,
  FEEL_LABEL,
  FIT_FAIR,
  FIT_GOOD,
  REFERENCE,
  computeSetup,
  feelTargets,
  keepTargets,
  rankSets,
  suggestSingles,
  warningsFor,
  type Warning,
} from '../core/engine';
import { fmtGauge, fmtHz, fmtScale, num } from '../core/format';
import {
  type AppState,
  type CompareConfig,
  type Profile,
  MAX_COMPARE,
  cleanState,
  decodeState,
  defaultGuitar,
  defaultState,
  encodeState,
  exportProfiles,
  importProfiles,
  newId,
  cleanProfile,
} from '../core/model';
import { frequency, nameFromMidi } from '../core/notes';
import { createStorage } from '../core/storage';
import { matchTuning } from '../core/tunings';
import { TensionChart } from './Chart';
import { CountField, Delta, Gauge, KindBadge, ScaleField, Section, SetSelect, StringsEditor, Tension, TextNumber, TuningField, parseDecimal } from './components';

const storage = createStorage();
const KEY_STATE = 'dobor-strun:state';
const KEY_PROFILES = 'dobor-strun:profiles';
const KEY_THEME = 'dobor-strun:theme';
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];
const LETTERS = ['A', 'B', 'C', 'D'];

type Theme = 'auto' | 'light' | 'dark';

function tuningLabel(t: number[]): string {
  const p = matchTuning(t);
  return p ? p.name : 'Własny: ' + [...t].reverse().map(nameFromMidi).join(' ');
}

function configFromGuitar(s: AppState, name = 'Obecne ustawienie'): CompareConfig {
  return { id: newId(), name, scale: s.guitar.scale, tuning: [...s.guitar.tuning], strings: s.guitar.strings.map((x) => ({ ...x })), setId: s.guitar.setId };
}

function loadInitial(): { state: AppState; from: 'link' | 'saved' | 'default' } {
  const fromHash = typeof location !== 'undefined' ? decodeState(location.hash) : null;
  if (fromHash) return { state: fromHash, from: 'link' };
  try {
    const raw = storage.get(KEY_STATE);
    const saved = raw ? cleanState(JSON.parse(raw)) : null;
    if (saved) return { state: saved, from: 'saved' };
  } catch {
    /* uszkodzony zapis: zaczynamy od nowa */
  }
  return { state: defaultState(), from: 'default' };
}

function loadProfiles(): Profile[] {
  try {
    const raw = storage.get(KEY_PROFILES);
    if (!raw) return [];
    const r = importProfiles(raw);
    return r.profiles;
  } catch {
    return [];
  }
}

export function App() {
  const initial = useMemo(loadInitial, []);
  const [state, setState] = useState<AppState>(initial.state);
  const [profiles, setProfiles] = useState<Profile[]>(loadProfiles);
  const [theme, setTheme] = useState<Theme>(() => (storage.get(KEY_THEME) as Theme) || 'auto');
  const [toast, setToast] = useState<string | null>(initial.from === 'link' ? 'Wczytano konfigurację z linku.' : null);
  const set = (patch: Partial<AppState> | ((s: AppState) => AppState)) => setState((s) => (typeof patch === 'function' ? patch(s) : { ...s, ...patch }));

  // --- motyw ---
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    storage.set(KEY_THEME, theme);
  }, [theme]);

  // --- obliczenia ---
  const { a4, guitar, target } = state;
  const currentSetup = { scale: guitar.scale, tuning: guitar.tuning, a4, strings: guitar.strings };
  const current = useMemo(() => computeSetup(currentSetup), [state.guitar, a4]);
  const tuned = { scale: target.scale, tuning: target.tuning, a4 };
  const targets: TargetString[] | null = useMemo(
    () => (state.mode === 'feel' ? feelTargets(state.feel, guitar.count) : keepTargets(currentSetup)),
    [state.mode, state.feel, state.guitar, a4],
  );
  const suggestion = useMemo(() => (targets ? suggestSingles(tuned, targets) : null), [targets, target, a4]);
  const suggestionSpecs: StringSpec[] | null = suggestion ? suggestion.map((s) => s.spec) : null;
  const suggestionResult = useMemo(() => (suggestionSpecs ? computeSetup({ ...tuned, strings: suggestionSpecs }) : null), [suggestion]);
  const candidates = useMemo(() => allSets.filter((s) => state.brands.length === 0 || state.brands.includes(s.brand)), [state.brands]);
  const ranked = useMemo(() => (targets ? rankSets(tuned, targets, candidates) : []), [targets, target, a4, candidates]);

  // Pierwsze uruchomienie: porównanie "obecne" vs "propozycja".
  useEffect(() => {
    if (state.compare.length === 0 && suggestionSpecs) {
      set((s) => ({
        ...s,
        compare: [configFromGuitar(s), { id: newId(), name: 'Propozycja (pojedyncze struny)', scale: s.target.scale, tuning: [...s.target.tuning], strings: suggestionSpecs.map((x) => ({ ...x })), setId: null }],
      }));
    }
  }, []);

  // --- zapis stanu: localStorage + adres ---
  const first = useRef(true);
  useEffect(() => {
    storage.set(KEY_STATE, JSON.stringify(state));
    if (first.current && initial.from !== 'link') {
      first.current = false;
      return;
    }
    first.current = false;
    const t = setTimeout(() => {
      try {
        history.replaceState(null, '', `#s=${encodeState(state)}`);
      } catch {
        /* np. ograniczenia file:// w niektórych przeglądarkach */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // --- akcje ---
  const setGuitar = (patch: Partial<AppState['guitar']>) => set((s) => ({ ...s, guitar: { ...s.guitar, ...patch } }));
  const changeCount = (count: 6 | 7 | 8) =>
    set((s) => {
      const g = { ...defaultGuitar(count), name: s.guitar.name };
      return { ...s, guitar: g, target: { scale: g.scale, tuning: [...g.tuning] } };
    });
  const addCompare = (c: Omit<CompareConfig, 'id'>) =>
    set((s) => {
      if (s.compare.length >= MAX_COMPARE) {
        setToast(`Porównujesz już ${MAX_COMPARE} konfiguracje. Usuń jedną, aby dodać kolejną.`);
        return s;
      }
      setToast(`Dodano do porównania: ${c.name}`);
      return { ...s, compare: [...s.compare, { ...c, id: newId() }] };
    });
  const addSetToCompare = (rs: CatalogSet) => addCompare({ name: setLabel(rs), scale: target.scale, tuning: [...target.tuning], strings: setSpecs(rs), setId: rs.id });
  const useAsCurrent = (rs: CatalogSet) => {
    setGuitar({ strings: setSpecs(rs), setId: rs.id });
    setToast(`Ustawiono jako obecny komplet: ${setLabel(rs)}`);
  };

  const share = async () => {
    const url = `${location.href.split('#')[0]}#s=${encodeState(state)}`;
    try {
      history.replaceState(null, '', url);
    } catch {
      /* nic */
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast('Skopiowano link do schowka.');
    } catch {
      setToast('Link jest w pasku adresu – skopiuj go stamtąd.');
    }
  };

  const best = ranked[0];
  const anyGood = ranked.some((r) => r.fit === 'good');

  return (
    <>
      <a class="skip" href="#main">
        Przejdź do treści
      </a>
      <header class="topbar">
        <div class="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true" class="logo">
            <path d="M4 20 L20 4 M7 20 L20 7 M10 20 L20 10" />
          </svg>
          <span>Dobór strun</span>
        </div>
        <nav aria-label="Sekcje">
          <a href="#gitara">Gitara</a>
          <a href="#cel">Cel</a>
          <a href="#podpowiedz">Podpowiedź</a>
          <a href="#komplety">Komplety</a>
          <a href="#porownanie">Porównanie</a>
          <a href="#profile">Moje gitary</a>
          <a href="#dane">Dane</a>
        </nav>
        <div class="actions">
          <button type="button" class="btn small" onClick={share}>
            Udostępnij link
          </button>
          <label class="theme">
            <span class="sr-only">Motyw</span>
            <select value={theme} onChange={(e) => setTheme((e.target as HTMLSelectElement).value as Theme)} aria-label="Motyw">
              <option value="auto">Motyw: systemowy</option>
              <option value="light">Motyw: jasny</option>
              <option value="dark">Motyw: ciemny</option>
            </select>
          </label>
        </div>
      </header>

      <div class="toast" role="status" aria-live="polite">
        {toast}
      </div>

      <main id="main">
        <div class="grid-2">
          {/* 1. Gitara */}
          <Section id="gitara" step="1" title="Twoja gitara" intro="Menzura, strój i komplet, który masz teraz. To punkt odniesienia dla trybu „zachowaj to, co lubię” i dla ostrzeżeń.">
            {profiles.length > 0 && (
              <div class="field">
                <label for="profile-pick">Wczytaj profil</label>
                <select
                  id="profile-pick"
                  value=""
                  onChange={(e) => {
                    const p = profiles.find((x) => x.id === (e.target as HTMLSelectElement).value);
                    if (p) loadProfile(p);
                  }}
                >
                  <option value="">— wybierz gitarę —</option>
                  {profiles.map((p) => (
                    <option value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div class="field">
              <label for="g-name">Nazwa</label>
              <input id="g-name" type="text" value={guitar.name} maxLength={80} onInput={(e) => setGuitar({ name: (e.target as HTMLInputElement).value })} />
            </div>
            <div class="row wrap">
              <CountField value={guitar.count} onChange={changeCount} />
              <div class="field">
                <label for="a4">Strojenie A4</label>
                <span class="input-unit">
                  <TextNumber
                    value={a4}
                    format={(v) => num(v, Number.isInteger(v) ? 0 : 1)}
                    parse={(t) => {
                      const v = parseDecimal(t);
                      return v !== null && v >= 400 && v <= 480 ? v : null;
                    }}
                    onCommit={(v) => v !== undefined && set({ a4: v })}
                    label="Częstotliwość A4 w Hz"
                    invalidText="Podaj A4 od 400 do 480 Hz"
                    class="w-a4"
                  />
                  <span>Hz</span>
                </span>
              </div>
            </div>
            <ScaleField value={guitar.scale} onChange={(v) => setGuitar({ scale: v })} />
            <TuningField tuning={guitar.tuning} a4={a4} onChange={(t) => setGuitar({ tuning: t })} />
            <SetSelect
              count={guitar.count}
              value={guitar.setId}
              label="Obecny komplet"
              onPick={(s) => (s ? setGuitar({ strings: setSpecs(s), setId: s.id }) : setGuitar({ setId: null }))}
            />
            <details class="editor" open={!guitar.setId}>
              <summary>Struny obecnego kompletu ({[...guitar.strings].map((s) => fmtGauge(s.gauge)).join(' ')})</summary>
              <StringsEditor specs={guitar.strings} result={current} caption="Obecny komplet" onChange={(strings) => setGuitar({ strings, setId: null })} />
            </details>
            <p class="total-line">
              Suma naciągu teraz: <Tension lbs={current.total} strong />
            </p>
          </Section>

          {/* 2. Cel */}
          <Section id="cel" step="2" title="Nowa konfiguracja i docelowy naciąg" intro="Na jaki strój (i ewentualnie inną menzurę) dobierasz struny i jak mają się czuć.">
            <ScaleField value={target.scale} label="Menzura docelowa" onChange={(v) => set((s) => ({ ...s, target: { ...s.target, scale: v } }))} />
            <TuningField tuning={target.tuning} a4={a4} label="Strój docelowy" onChange={(t) => set((s) => ({ ...s, target: { ...s.target, tuning: t } }))} />
            <button type="button" class="btn small ghost" onClick={() => set((s) => ({ ...s, target: { scale: s.guitar.scale, tuning: [...s.guitar.tuning] } }))}>
              Jak w gitarze
            </button>
            <fieldset class="field mode">
              <legend>Docelowy naciąg</legend>
              <label class={`option ${state.mode === 'feel' ? 'on' : ''}`}>
                <input type="radio" name="mode" checked={state.mode === 'feel'} onChange={() => set({ mode: 'feel' })} />
                <span>
                  <strong>Wybrane odczucie</strong>
                  <span class="muted">naciągi zwykłych kompletów 9–42, 10–46, 11–49</span>
                </span>
              </label>
              {state.mode === 'feel' && (
                <div class="segmented feel" role="radiogroup" aria-label="Odczucie">
                  {(['light', 'medium', 'heavy'] as Feel[]).map((f) => (
                    <label class={state.feel === f ? 'on' : ''}>
                      <input type="radio" name="feel" checked={state.feel === f} onChange={() => set({ feel: f })} />
                      {FEEL_LABEL[f]}
                    </label>
                  ))}
                </div>
              )}
              <label class={`option ${state.mode === 'keep' ? 'on' : ''}`}>
                <input type="radio" name="mode" checked={state.mode === 'keep'} onChange={() => set({ mode: 'keep' })} />
                <span>
                  <strong>Zachowaj to, co lubię</strong>
                  <span class="muted">te same naciągi co w obecnym ustawieniu (sekcja 1)</span>
                </span>
              </label>
            </fieldset>
            <p class="muted small">
              {state.mode === 'feel'
                ? `Wzorzec: naciągi kompletu ${setById(REFERENCE[state.feel].six)?.name} (D'Addario) w E standard na 25,5″${guitar.count > 6 ? '; niższe struny z kompletów 7- i 8-strunowych D\'Addario' : ''}.`
                : `Wzorzec: ${tuningLabel(guitar.tuning)}, ${fmtScale(guitar.scale)}, obecny komplet.`}
            </p>
          </Section>
        </div>

        {/* 3. Podpowiedź */}
        <Section id="podpowiedz" step="3" title="Podpowiedź grubości" intro={`Dla stroju ${tuningLabel(target.tuning)} i menzury ${fmtScale(target.scale)}: pojedyncze struny D'Addario o naciągu najbliższym docelowemu.`}>
          {!targets || !suggestion || !suggestionResult ? (
            <p class="alert warn" role="alert">
              Obecny komplet ma struny bez znanej masy jednostkowej. Uzupełnij masę w sekcji 1, żeby policzyć docelowe naciągi.
            </p>
          ) : (
            <>
              <div class="table-wrap">
                <table class="result-table" aria-label="Podpowiedź grubości strun">
                  <thead>
                    <tr>
                      <th scope="col">Struna</th>
                      <th scope="col">Nuta</th>
                      <th scope="col">Cel</th>
                      <th scope="col">Propozycja</th>
                      <th scope="col">Naciąg</th>
                      <th scope="col">Odchylenie</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suggestion.map((s, i) => (
                      <tr>
                        <th scope="row" data-label="Struna">
                          {i + 1}
                        </th>
                        <td data-label="Nuta">
                          {nameFromMidi(s.midi)} <span class="muted small">{fmtHz(frequency(s.midi, a4))}</span>
                        </td>
                        <td data-label="Cel">
                          <Tension lbs={s.target} />
                        </td>
                        <td data-label="Propozycja">
                          <Gauge spec={s.spec} /> <span class="muted">{s.spec.item}</span> <KindBadge kind="manufacturer" label={s.spec.label} />
                          {s.note && <div class="small note">{s.note}</div>}
                        </td>
                        <td data-label="Naciąg">
                          <Tension lbs={s.tension} />
                        </td>
                        <td data-label="Odchylenie">
                          <Delta lbs={s.tension - s.target} rel={s.rel} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={2}>
                        Suma
                      </th>
                      <td data-label="Cel">
                        <Tension lbs={targets.reduce((a, t) => a + t.tension, 0)} />
                      </td>
                      <td />
                      <td data-label="Naciąg">
                        <Tension lbs={suggestionResult.total} strong />
                      </td>
                      <td data-label="Odchylenie">
                        <Delta lbs={(suggestionResult.total ?? 0) - targets.reduce((a, t) => a + t.tension, 0)} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div class="row wrap">
                <button
                  type="button"
                  class="btn primary"
                  onClick={() => addCompare({ name: 'Propozycja (pojedyncze struny)', scale: target.scale, tuning: [...target.tuning], strings: suggestion.map((x) => ({ ...x.spec })), setId: null })}
                >
                  Dodaj do porównania
                </button>
                <span class="muted small">Grubości: {suggestion.map((s) => fmtGauge(s.spec.gauge)).join(' · ')}</span>
              </div>
              <Warnings list={warningsFor(suggestionResult, current)} title="Ostrzeżenia dla propozycji względem obecnego ustawienia" />
            </>
          )}
        </Section>

        {/* 4. Komplety */}
        <Section id="komplety" step="4" title="Gotowe komplety producentów" intro="Uszeregowane według zgodności z docelowym naciągiem (średnie odchylenie kwadratowe na strunach).">
          <BrandFilter value={state.brands} onChange={(b) => set({ brands: b })} />
          {targets && ranked.length === 0 && (
            <p class="alert warn" role="status">
              W bazie nie ma kompletów {guitar.count}-strunowych dla wybranych producentów.
            </p>
          )}
          {targets && best && (
            <div class={`alert ${anyGood ? 'good' : 'warn'}`} role="status">
              {anyGood ? (
                <>
                  <strong>Najlepiej pasuje: {setLabel(best.set)}</strong> – największe odchylenie {num(best.maxAbsRel * 100, 1)}% (struna {worstString(best) + 1}).
                </>
              ) : (
                <>
                  <strong>Żaden gotowy komplet nie pasuje dobrze.</strong> Najbliższy, {setLabel(best.set)}, odbiega o {num(best.maxAbsRel * 100, 1)}% na strunie {worstString(best) + 1}. Proponuję komplet z pojedynczych strun:{' '}
                  {suggestion?.map((s) => fmtGauge(s.spec.gauge)).join(' · ')} (szczegóły w sekcji 3).{' '}
                  {suggestion && (
                    <button
                      type="button"
                      class="btn small"
                      onClick={() => addCompare({ name: 'Propozycja (pojedyncze struny)', scale: target.scale, tuning: [...target.tuning], strings: suggestion.map((x) => ({ ...x.spec })), setId: null })}
                    >
                      Dodaj komplet z pojedynczych strun do porównania
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          <p class="muted small">
            Dopasowanie: <span class="badge fit-good">✓ dobre</span> gdy każda struna mieści się w ±{num(FIT_GOOD * 100, 0)}%, <span class="badge fit-fair">! częściowe</span> do ±{num(FIT_FAIR * 100, 0)}%,{' '}
            <span class="badge fit-poor">✕ słabe</span> powyżej. Brak danych: {manufacturers.filter((m) => m.status === 'unavailable').map((m) => m.name).join(', ')} (zob. „Dane”).
          </p>
          <RankedList ranked={ranked} onCompare={addSetToCompare} onUse={useAsCurrent} />
        </Section>

        {/* 5. Porównanie */}
        <CompareSection state={state} set={set} current={current} suggestion={suggestionSpecs} addCompare={addCompare} />

        <div class="grid-2">
          <ProfilesSection
            profiles={profiles}
            setProfiles={(p) => {
              setProfiles(p);
              storage.set(KEY_PROFILES, exportProfiles(p));
            }}
            state={state}
            onLoad={loadProfile}
            toast={setToast}
          />
          <DataSection />
        </div>
      </main>
      <footer class="footer">
        <p>
          Naciąg: T = UW × (2 × L × f)² / 386,4 (lbs); 1 lb = 0,45359237 kg; f = A4 × 2<sup>(n − 69)/12</sup>. Aplikacja działa offline, nie wysyła żadnych danych.
        </p>
      </footer>
    </>
  );

  function loadProfile(p: Profile) {
    set((s) => ({
      ...s,
      a4: p.a4,
      guitar: { name: p.name, scale: p.scale, count: p.count, tuning: [...p.tuning], strings: p.strings.map((x) => ({ ...x })), setId: p.setId },
      target: { scale: p.scale, tuning: [...p.tuning] },
    }));
    setToast(`Wczytano profil: ${p.name}`);
  }
}

function worstString(r: RankedSet): number {
  let w = 0;
  r.strings.forEach((s, i) => {
    if (Math.abs(s.rel ?? 0) > Math.abs(r.strings[w].rel ?? 0)) w = i;
  });
  return w;
}

function Warnings({ list, title }: { list: Warning[]; title: string }) {
  if (list.length === 0) return null;
  return (
    <div class="warnings">
      <h3>{title}</h3>
      <ul>
        {list.map((w) => (
          <li class={`warning ${w.level}`}>
            <span class="wicon" aria-hidden="true">
              {w.level === 'danger' ? '⚠' : w.level === 'warn' ? '!' : 'i'}
            </span>
            <span>
              <strong>{w.title}</strong>
              <span class="sr-only"> ({w.level === 'danger' ? 'ważne' : w.level === 'warn' ? 'uwaga' : 'informacja'})</span>
              <br />
              {w.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BrandFilter({ value, onChange }: { value: string[]; onChange: (b: string[]) => void }) {
  const brands = manufacturers.filter((m) => allSets.some((s) => s.brand === m.id));
  return (
    <fieldset class="chips">
      <legend class="sr-only">Producenci</legend>
      <label class={value.length === 0 ? 'on' : ''}>
        <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} />
        Wszyscy
      </label>
      {brands.map((m) => (
        <label class={value.includes(m.id) ? 'on' : ''}>
          <input
            type="checkbox"
            checked={value.includes(m.id)}
            onChange={() => onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id])}
          />
          {m.name} <span class="muted">({allSets.filter((s) => s.brand === m.id).length})</span>
        </label>
      ))}
      {manufacturers
        .filter((m) => m.status === 'unavailable')
        .map((m) => (
          <label class="disabled" title={m.summary}>
            <input type="checkbox" disabled />
            {m.name} <span class="muted">(brak danych)</span>
          </label>
        ))}
    </fieldset>
  );
}

const FIT_TEXT = { good: '✓ dobre dopasowanie', fair: '! częściowe dopasowanie', poor: '✕ słabe dopasowanie' };

function RankedList({ ranked, onCompare, onUse }: { ranked: RankedSet[]; onCompare: (s: CatalogSet) => void; onUse: (s: CatalogSet) => void }) {
  const [limit, setLimit] = useState(6);
  return (
    <>
      <ol class="ranked">
        {ranked.slice(0, limit).map((r, idx) => (
          <li class="set-card">
            <div class="set-head">
              <span class="rank">#{idx + 1}</span>
              <h3>{setLabel(r.set)}</h3>
              <span class={`badge fit-${r.fit}`}>{FIT_TEXT[r.fit]}</span>
              {r.estimated && <KindBadge kind="estimate" label="Część mas to szacunki" />}
            </div>
            <p class="small muted">
              Średnie odchylenie {num(r.rms * 100, 1)}%, największe {num(r.maxAbsRel * 100, 1)}%. Suma: <Tension lbs={r.total} />.{' '}
              <a href={r.set.source.url} target="_blank" rel="noopener noreferrer">
                źródło
              </a>
              {r.set.brand === 'stringjoy' && ' · Masy Stringjoy są wyższe niż D\'Addario (zob. „Dane”).'}
            </p>
            <div class="table-wrap">
              <table class="dev-table">
                <caption class="sr-only">Odchylenia na strunach: {setLabel(r.set)}</caption>
                <thead>
                  <tr>
                    <th scope="col">Struna</th>
                    <th scope="col">Grubość</th>
                    <th scope="col">Naciąg</th>
                    <th scope="col">Odchylenie od celu</th>
                    <th scope="col">Masa</th>
                  </tr>
                </thead>
                <tbody>
                  {r.strings.map((s) => (
                    <tr>
                      <th scope="row" data-label="Struna">
                        {s.index + 1}
                      </th>
                      <td data-label="Grubość">
                        <Gauge spec={s.spec} />
                      </td>
                      <td data-label="Naciąg">
                        <Tension lbs={s.tension} />
                      </td>
                      <td data-label="Odchylenie">
                        <Delta lbs={s.delta} rel={s.rel} />
                      </td>
                      <td data-label="Masa">
                        <KindBadge kind={s.resolved.kind} label={s.resolved.label} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div class="row wrap">
              <button type="button" class="btn small" onClick={() => onCompare(r.set)}>
                Porównaj
              </button>
              <button type="button" class="btn small ghost" onClick={() => onUse(r.set)}>
                Ustaw jako obecny komplet
              </button>
            </div>
          </li>
        ))}
      </ol>
      {ranked.length > limit && (
        <button type="button" class="btn ghost" onClick={() => setLimit(limit + 10)}>
          Pokaż więcej ({ranked.length - limit})
        </button>
      )}
    </>
  );
}

function CompareSection({
  state,
  set,
  current,
  suggestion,
  addCompare,
}: {
  state: AppState;
  set: (p: Partial<AppState> | ((s: AppState) => AppState)) => void;
  current: SetupResult;
  suggestion: StringSpec[] | null;
  addCompare: (c: Omit<CompareConfig, 'id'>) => void;
}) {
  const { a4 } = state;
  const results = state.compare.map((c) => computeSetup({ scale: c.scale, tuning: c.tuning, a4, strings: c.strings }));
  const upd = (id: string, patch: Partial<CompareConfig>) => set((s) => ({ ...s, compare: s.compare.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const remove = (id: string) => set((s) => ({ ...s, compare: s.compare.filter((c) => c.id !== id) }));
  const full = state.compare.length >= MAX_COMPARE;
  const maxN = Math.max(0, ...state.compare.map((c) => c.tuning.length));
  const base = results[0];
  void current;

  return (
    <Section id="porownanie" step="5" title="Kalkulator i porównanie" intro="Naciąg każdej struny i suma dla dowolnych grubości. Edytuj struny, żeby zbudować własny komplet (gładka lub owijana, z własną masą jednostkową). Różnice liczone względem konfiguracji A.">
      <div class="row wrap">
        <button type="button" class="btn small" disabled={full} onClick={() => addCompare({ name: 'Obecne ustawienie', scale: state.guitar.scale, tuning: [...state.guitar.tuning], strings: state.guitar.strings.map((x) => ({ ...x })), setId: state.guitar.setId })}>
          + Obecne ustawienie
        </button>
        <button type="button" class="btn small" disabled={full || !suggestion} onClick={() => suggestion && addCompare({ name: 'Propozycja (pojedyncze struny)', scale: state.target.scale, tuning: [...state.target.tuning], strings: suggestion.map((x) => ({ ...x })), setId: null })}>
          + Propozycja
        </button>
        <button
          type="button"
          class="btn small"
          disabled={full}
          onClick={() => {
            const g = defaultGuitar(state.guitar.count);
            addCompare({ name: 'Własny komplet', scale: state.target.scale, tuning: [...state.target.tuning], strings: g.strings.map((s) => ({ gauge: s.gauge, construction: s.construction, family: s.family })), setId: null });
          }}
        >
          + Własny komplet
        </button>
        <span class="muted small">
          {state.compare.length}/{MAX_COMPARE} konfiguracji
        </span>
      </div>

      {state.compare.length === 0 && <p class="muted">Dodaj konfiguracje do porównania.</p>}

      <div class="compare-grid">
        {state.compare.map((c, ci) => (
          <article class="config" aria-labelledby={`cfg-${c.id}`}>
            <header class="config-head">
              <span class="swatch big" aria-hidden="true" style={{ background: SERIES[ci] }} />
              <span class="letter" id={`cfg-${c.id}`}>
                {LETTERS[ci]}
              </span>
              <input type="text" class="config-name" aria-label={`Nazwa konfiguracji ${LETTERS[ci]}`} value={c.name} maxLength={60} onInput={(e) => upd(c.id, { name: (e.target as HTMLInputElement).value })} />
              <button type="button" class="btn small ghost" aria-label={`Usuń konfigurację ${LETTERS[ci]}`} onClick={() => remove(c.id)}>
                ✕
              </button>
            </header>
            <ScaleField value={c.scale} onChange={(v) => upd(c.id, { scale: v })} />
            <TuningField
              tuning={c.tuning}
              a4={a4}
              onChange={(t) => upd(c.id, { tuning: t })}
            />
            <SetSelect
              count={c.tuning.length}
              value={c.setId}
              label="Wczytaj komplet"
              onPick={(s) => (s ? upd(c.id, { strings: setSpecs(s), setId: s.id, name: setLabel(s) }) : upd(c.id, { setId: null }))}
            />
            <StringsEditor specs={c.strings} result={results[ci]} caption={`Struny konfiguracji ${LETTERS[ci]}`} onChange={(strings) => upd(c.id, { strings, setId: null })} />
          </article>
        ))}
      </div>

      {state.compare.length > 0 && (
        <>
          <h3>Różnice względem A</h3>
          <div class="table-wrap">
            <table class="diff-table">
              <thead>
                <tr>
                  <th scope="col">Struna</th>
                  {state.compare.map((c, ci) => (
                    <th scope="col">
                      <span class="swatch" aria-hidden="true" style={{ background: SERIES[ci] }} /> {LETTERS[ci]}: {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: maxN }, (_, i) => (
                  <tr>
                    <th scope="row">{i + 1}</th>
                    {results.map((r, ci) => {
                      const s = r.strings[i];
                      if (!s) return <td>—</td>;
                      const b = base.strings[i];
                      return (
                        <td>
                          <Gauge spec={s.spec} /> <span class="muted small">{nameFromMidi(s.midi)}</span>
                          <br />
                          <Tension lbs={s.tension} />
                          {ci > 0 && b && s.tension !== null && b.tension !== null && (
                            <div>
                              <Delta lbs={s.tension - b.tension} rel={s.tension / b.tension - 1} />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Suma</th>
                  {results.map((r, ci) => (
                    <td>
                      <Tension lbs={r.total} strong />
                      {ci > 0 && r.total !== null && base.total !== null && (
                        <div>
                          <Delta lbs={r.total - base.total} rel={r.total / base.total - 1} />
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
          <TensionChart
            title="Równowaga naciągu między strunami"
            series={state.compare.map((c, ci) => ({ name: `${LETTERS[ci]}: ${c.name}`, color: SERIES[ci], tensions: results[ci].strings.map((s) => s.tension), notes: c.tuning }))}
          />
          {results.slice(1).map((r, i) => (
            <Warnings list={warningsFor(r, base)} title={`Ostrzeżenia: ${LETTERS[i + 1]} względem A`} />
          ))}
        </>
      )}
    </Section>
  );
}

function ProfilesSection({
  profiles,
  setProfiles,
  state,
  onLoad,
  toast,
}: {
  profiles: Profile[];
  setProfiles: (p: Profile[]) => void;
  state: AppState;
  onLoad: (p: Profile) => void;
  toast: (s: string) => void;
}) {
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const save = () => {
    const g = state.guitar;
    const existing = profiles.find((p) => p.name === g.name);
    const p = cleanProfile({ ...g, id: existing?.id, a4: state.a4, savedAt: new Date().toISOString() });
    if (!p) return;
    setProfiles(existing ? profiles.map((x) => (x.id === existing.id ? p : x)) : [...profiles, p]);
    toast(existing ? `Zaktualizowano profil: ${p.name}` : `Zapisano profil: ${p.name}`);
  };
  const doImport = (text: string) => {
    const r = importProfiles(text);
    if (r.error) {
      toast(r.error);
      return;
    }
    const byId = new Map(profiles.map((p) => [p.id, p]));
    for (const p of r.profiles) byId.set(p.id, p);
    setProfiles([...byId.values()]);
    toast(`Zaimportowano profile: ${r.profiles.length}${r.rejected ? `, odrzucono niepoprawne: ${r.rejected}` : ''}.`);
    setImportText('');
    setShowImport(false);
  };
  const download = () => {
    const blob = new Blob([exportProfiles(profiles)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'moje-gitary.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <Section id="profile" title="Moje gitary" intro="Profile: nazwa, menzura, liczba strun, strój i komplet.">
      {!storage.available && (
        <p class="alert warn" role="status">
          Pamięć przeglądarki (localStorage) jest niedostępna. Profile działają do zamknięcia karty – zapisz je eksportem do pliku JSON.
        </p>
      )}
      <div class="row wrap">
        <button type="button" class="btn primary" onClick={save}>
          Zapisz „{state.guitar.name}”
        </button>
        <button type="button" class="btn" onClick={download} disabled={profiles.length === 0}>
          Eksportuj JSON
        </button>
        <button type="button" class="btn" onClick={() => fileRef.current?.click()}>
          Importuj plik
        </button>
        <button type="button" class="btn ghost" aria-expanded={showImport} onClick={() => setShowImport(!showImport)}>
          Wklej JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          class="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={async (e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) doImport(await f.text());
            (e.target as HTMLInputElement).value = '';
          }}
        />
      </div>
      {showImport && (
        <div class="field">
          <label for="import-text">JSON z profilami</label>
          <textarea id="import-text" rows={5} value={importText} onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)} />
          <button type="button" class="btn small" onClick={() => doImport(importText)}>
            Importuj
          </button>
        </div>
      )}
      {profiles.length === 0 ? (
        <p class="muted">Nie masz jeszcze zapisanych gitar.</p>
      ) : (
        <ul class="profiles">
          {profiles.map((p) => (
            <li>
              <div>
                <strong>{p.name}</strong>
                <div class="small muted">
                  {fmtScale(p.scale)} · {p.count} strun · {tuningLabel(p.tuning)} · {p.setId ? setLabel(setById(p.setId)!) : p.strings.map((s) => fmtGauge(s.gauge)).join(' ')}
                </div>
              </div>
              <div class="row">
                <button type="button" class="btn small" onClick={() => onLoad(p)}>
                  Wczytaj
                </button>
                <button
                  type="button"
                  class="btn small ghost"
                  aria-label={`Usuń profil ${p.name}`}
                  onClick={() => {
                    if (confirm(`Usunąć profil „${p.name}”?`)) setProfiles(profiles.filter((x) => x.id !== p.id));
                  }}
                >
                  Usuń
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function DataSection() {
  const countStrings = (brand: string) => [...familyStrings.entries()].filter(([k]) => k.startsWith(brand + ':')).reduce((a, [, v]) => a + v.length, 0);
  return (
    <Section id="dane" title="Dane i źródła" intro="Co jest danymi producenta, a co szacunkiem.">
      <ul class="legend-list">
        <li>
          <KindBadge kind="manufacturer" /> masa jednostkowa opublikowana przez producenta tej struny
        </li>
        <li>
          <KindBadge kind="estimate" /> szacunek: struna D'Addario o tej samej budowie i grubości albo interpolacja między grubościami
        </li>
        <li>
          <KindBadge kind="custom" /> masa wpisana przez Ciebie
        </li>
      </ul>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Producent</th>
              <th scope="col">Komplety</th>
              <th scope="col">Struny z masą</th>
              <th scope="col">Stan</th>
            </tr>
          </thead>
          <tbody>
            {manufacturers.map((m) => (
              <tr>
                <th scope="row">{m.name}</th>
                <td>{allSets.filter((s) => s.brand === m.id).length}</td>
                <td>{countStrings(m.id)}</td>
                <td class="small">
                  <span class={`badge ${m.status === 'ok' ? 'fit-good' : 'fit-poor'}`}>{m.status === 'ok' ? '✓ dane' : '✕ brak danych'}</span> {m.summary}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Uwagi o źródłach</summary>
        <ul class="small">
          <li>
            D'Addario: używane są dane z obecnego kalkulatora String Tension Pro (te same, z których D'Addario liczy naciągi na stronach produktów). Starszy katalog PDF podaje dla strun owijanych masy o ok. 2–3% wyższe; szczegóły w README.
          </li>
          <li>Stringjoy: masy gładkich strun są dokładnie o 10% wyższe niż D'Addario, a owijanych o 5–10% (N018 o 31%). Pokazujemy je jako dane producenta, ale naciągi kompletów Stringjoy mogą być przez to zawyżone.</li>
          <li>
            Ernie Ball: masy z oficjalnego String Tension Guide (2026), skład kompletów z nadruków na opakowaniach w katalogu 2021. Producent podaje masy z dokładnością do 0,000001 lb/cal, więc dla cienkich strun gładkich zaokrąglenie to do kilku procent. Owijane Nickel Wound są o 0–9% cięższe niż D'Addario NW tej samej grubości. Gładkie struny Cobalt i Classic Rock'n'Roll oraz owijane RPS to szacunki z tabel tego samego producenta.
          </li>
          <li>Elixir, DR i Dunlop: strony producentów były niedostępne podczas zbierania danych, a nie znaleziono ich plików na dostępnych serwerach, więc nie ma ich kompletów (nic nie wpisano z pamięci).</li>
          <li>Docelowe naciągi w trybie „odczucie” to naciągi kompletów D'Addario 9–42, 10–46, 11–49 (E standard, 25,5″), dla strun 7 i 8 – kompletów 7- i 8-strunowych.</li>
        </ul>
      </details>
    </Section>
  );
}

