import { useEffect, useId, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  type CatalogSet,
  type Construction,
  type DataKind,
  type StringSpec,
  DEFAULT_FAMILY,
  familiesFor,
  familyByKey,
  sets as allSets,
  setLabel,
} from '../core/catalog';
import type { SetupResult } from '../core/engine';
import { fmtDelta, fmtGauge, fmtGaugeMm, fmtHz, fmtKg, fmtLbs, fmtPct, num } from '../core/format';
import { NOTE_NAMES, nameFromMidi, noteName, noteOctave } from '../core/notes';
import { SCALES, matchTuning, tuningMidi, tuningsFor } from '../core/tunings';
import { inchToMm, lbsToKg } from '../core/units';

// ---------- naciąg zawsze w lbs i kg ----------

export function Tension({ lbs, strong }: { lbs: number | null; strong?: boolean }) {
  if (lbs === null) return <span class="tension missing">brak masy</span>;
  const T = strong ? 'strong' : 'span';
  return (
    <T class="tension">
      <span class="lbs">{fmtLbs(lbs)}</span>
      <span class="kg">{fmtKg(lbs)}</span>
    </T>
  );
}

export function Delta({ lbs, rel }: { lbs: number | null; rel?: number | null }) {
  if (lbs === null) return <span class="delta missing">—</span>;
  const [l, k] = fmtDelta(lbs).split(' / ');
  const cls = rel === undefined || rel === null ? '' : Math.abs(rel) <= 0.08 ? 'ok' : Math.abs(rel) <= 0.15 ? 'mid' : 'bad';
  return (
    <span class={`delta ${cls}`}>
      <span class="lbs">{l}</span>
      <span class="kg">{k}</span>
      {rel !== undefined && rel !== null && <span class="pct">{fmtPct(rel)}</span>}
    </span>
  );
}

const KIND: Record<DataKind, { text: string; icon: string; title: string }> = {
  manufacturer: { text: 'producent', icon: '✓', title: 'Masa jednostkowa opublikowana przez producenta' },
  estimate: { text: 'szacunek', icon: '≈', title: "Szacunek na podstawie struny D'Addario o tej samej budowie (lub interpolacja)" },
  custom: { text: 'własna', icon: '✎', title: 'Masa jednostkowa wpisana przez Ciebie' },
  missing: { text: 'brak danych', icon: '!', title: 'Nie znamy masy jednostkowej tej struny – wpisz własną' },
};

export function KindBadge({ kind, label }: { kind: DataKind; label?: string }) {
  const k = KIND[kind];
  return (
    <span class={`badge kind-${kind}`} title={label ? `${k.title}. ${label}` : k.title}>
      <span aria-hidden="true">{k.icon}</span> {k.text}
    </span>
  );
}

export function Gauge({ spec }: { spec: StringSpec }) {
  return (
    <span class="gauge" title={`${fmtGaugeMm(spec.gauge)}, ${spec.construction === 'plain' ? 'gładka' : 'owijana'}`}>
      <strong>{fmtGauge(spec.gauge)}</strong>
      <span class="muted">{spec.construction === 'plain' ? ' gł.' : ' ow.'}</span>
    </span>
  );
}

export function Section({ id, title, step, children, intro }: { id: string; title: string; step?: string; children: ComponentChildren; intro?: ComponentChildren }) {
  return (
    <section id={id} class="card" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>
        {step && <span class="step">{step}</span>}
        {title}
      </h2>
      {intro && <p class="intro">{intro}</p>}
      {children}
    </section>
  );
}

// ---------- pola wprowadzania ----------

export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.').replace(/[″"]/g, '');
  if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** Grubość: ".010", "0,010" (cale) albo "10", "9,5" (tysięczne cala). */
export function parseGauge(s: string): number | null {
  const v = parseDecimal(s);
  if (v === null || v <= 0) return null;
  const g = v < 1 ? v : v / 1000;
  return g >= 0.005 && g <= 0.15 ? Math.round(g * 1e5) / 1e5 : null;
}

export function TextNumber({
  value,
  format,
  parse,
  onCommit,
  label,
  hint,
  class: cls,
  placeholder,
  invalidText = 'Niepoprawna wartość',
  allowEmpty,
}: {
  value: number | undefined;
  format: (v: number) => string;
  parse: (s: string) => number | null;
  onCommit: (v: number | undefined) => void;
  label: string;
  hint?: string;
  class?: string;
  placeholder?: string;
  invalidText?: string;
  allowEmpty?: boolean;
}) {
  const [text, setText] = useState(value === undefined ? '' : format(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(value === undefined ? '' : format(value));
    setBad(false);
  }, [value]);
  const commit = () => {
    if (allowEmpty && text.trim() === '') {
      setBad(false);
      if (value !== undefined) onCommit(undefined);
      return;
    }
    const v = parse(text);
    if (v === null) {
      setBad(true);
      return;
    }
    setBad(false);
    if (v !== value) onCommit(v);
  };
  return (
    <input
      class={`num ${cls ?? ''} ${bad ? 'invalid' : ''}`}
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={bad}
      title={bad ? invalidText : hint}
      placeholder={placeholder}
      value={text}
      onInput={(e) => setText((e.target as HTMLInputElement).value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
    />
  );
}

export function ScaleField({ value, onChange, label = 'Menzura' }: { value: number; onChange: (v: number) => void; label?: string }) {
  const id = useId();
  const preset = SCALES.find((s) => Math.abs(s.inches - value) < 1e-6);
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <div class="row">
        <select
          id={id}
          value={preset ? String(preset.inches) : 'custom'}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            if (v !== 'custom') onChange(Number(v));
          }}
        >
          {SCALES.map((s) => (
            <option value={String(s.inches)}>{s.label}</option>
          ))}
          <option value="custom">Własna…</option>
        </select>
        <span class="input-unit">
          <TextNumber
            value={value}
            format={(v) => num(v, Number.isInteger(v * 100) ? (Number.isInteger(v) ? 0 : Number.isInteger(v * 10) ? 1 : 2) : 3)}
            parse={(s) => {
              const v = parseDecimal(s);
              return v !== null && v >= 15 && v <= 36 ? v : null;
            }}
            onCommit={(v) => v !== undefined && onChange(v)}
            label={`${label} w calach`}
            invalidText="Podaj menzurę w calach, od 15 do 36"
            class="w-scale"
          />
          <span aria-hidden="true">″</span>
        </span>
        <output class="muted" aria-label={`${label} w milimetrach`}>
          = {num(inchToMm(value), 1)} mm
        </output>
      </div>
    </div>
  );
}

export function NoteSelect({ midi, onChange, label }: { midi: number; onChange: (m: number) => void; label: string }) {
  const n = NOTE_NAMES.indexOf(noteName(midi) as (typeof NOTE_NAMES)[number]);
  const o = noteOctave(midi);
  return (
    <span class="note-select" role="group" aria-label={label}>
      <select aria-label={`${label}: nuta`} value={String(n)} onChange={(e) => onChange(12 * (o + 1) + Number((e.target as HTMLSelectElement).value))}>
        {NOTE_NAMES.map((nm, i) => (
          <option value={String(i)}>{nm}</option>
        ))}
      </select>
      <select aria-label={`${label}: oktawa`} value={String(o)} onChange={(e) => onChange(12 * (Number((e.target as HTMLSelectElement).value) + 1) + n)}>
        {[0, 1, 2, 3, 4, 5, 6].map((oc) => (
          <option value={String(oc)}>{oc}</option>
        ))}
      </select>
    </span>
  );
}

export function TuningField({ tuning, onChange, label = 'Strój', a4 }: { tuning: number[]; onChange: (t: number[]) => void; label?: string; a4: number }) {
  const id = useId();
  const preset = matchTuning(tuning);
  const [open, setOpen] = useState(false);
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <div class="row">
        <select
          id={id}
          value={preset?.id ?? 'custom'}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            const t = tuningsFor(tuning.length).find((x) => x.id === v);
            if (t) onChange(tuningMidi(t));
            else setOpen(true);
          }}
        >
          {tuningsFor(tuning.length).map((t) => (
            <option value={t.id}>{t.name}</option>
          ))}
          <option value="custom">Własny…</option>
        </select>
        <button type="button" class="btn small ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Zwiń nuty' : 'Edytuj nuty'}
        </button>
      </div>
      <p class="notes-line" aria-label="Nuty od najgrubszej struny">
        {[...tuning].reverse().map((m) => (
          <span class="note-chip">{nameFromMidi(m)}</span>
        ))}
      </p>
      {open && (
        <ol class="note-editor">
          {tuning.map((m, i) => (
            <li>
              <span class="sn">Struna {i + 1}</span>
              <NoteSelect
                midi={m}
                label={`Struna ${i + 1}`}
                onChange={(v) => {
                  const t = [...tuning];
                  t[i] = v;
                  onChange(t);
                }}
              />
              <span class="muted">{fmtHz(a4 * 2 ** ((m - 69) / 12))}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function CountField({ value, onChange }: { value: number; onChange: (n: 6 | 7 | 8) => void }) {
  return (
    <fieldset class="field segmented-field">
      <legend>Liczba strun</legend>
      <div class="segmented">
        {([6, 7, 8] as const).map((n) => (
          <label class={value === n ? 'on' : ''}>
            <input type="radio" name="count" value={n} checked={value === n} onChange={() => onChange(n)} />
            {n}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SetSelect({ count, value, onPick, label = 'Komplet' }: { count: number; value: string | null; onPick: (s: CatalogSet | null) => void; label?: string }) {
  const id = useId();
  const groups = new Map<string, CatalogSet[]>();
  for (const s of allSets.filter((x) => x.strings === count)) {
    if (!groups.has(s.brandName)) groups.set(s.brandName, []);
    groups.get(s.brandName)!.push(s);
  }
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => {
          const v = (e.target as HTMLSelectElement).value;
          onPick(allSets.find((s) => s.id === v) ?? null);
        }}
      >
        <option value="">Własny (pojedyncze struny)</option>
        {[...groups].map(([brand, list]) => (
          <optgroup label={brand}>
            {list.map((s) => (
              <option value={s.id}>{setLabel(s)}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

// ---------- edytor strun (własny komplet) ----------

export function StringsEditor({
  specs,
  result,
  onChange,
  caption,
}: {
  specs: StringSpec[];
  result: SetupResult;
  onChange: (specs: StringSpec[]) => void;
  caption: string;
}) {
  const update = (i: number, patch: Partial<StringSpec>, keepWeight = false) => {
    const next = specs.map((s, j) => {
      if (j !== i) return s;
      const merged: StringSpec = { ...s, ...patch };
      if (!keepWeight && merged.unitWeightKind) {
        // zmiana grubości/budowy: masę (z kompletu lub własną) trzeba ustalić na nowo
        delete merged.unitWeight;
        delete merged.unitWeightKind;
        delete merged.item;
        delete merged.label;
      }
      return merged;
    });
    onChange(next);
  };
  return (
    <div class="table-wrap">
      <table class="strings-table">
        <caption class="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Struna</th>
            <th scope="col">Grubość (cale)</th>
            <th scope="col">Budowa · rodzina</th>
            <th scope="col">Własna masa (lb/cal)</th>
            <th scope="col">Naciąg</th>
          </tr>
        </thead>
        <tbody>
          {result.strings.map((r, i) => {
            const s = specs[i];
            const fam = familyByKey(s.family);
            return (
              <tr>
                <th scope="row" data-label="Struna">
                  {i + 1} <span class="muted">{nameFromMidi(r.midi)}</span>
                </th>
                <td data-label="Grubość">
                  <TextNumber
                    value={s.gauge}
                    format={(g) => fmtGauge(g)}
                    parse={parseGauge}
                    onCommit={(g) => g !== undefined && update(i, { gauge: g })}
                    label={`Struna ${i + 1}: grubość w calach`}
                    hint="Np. .010, 0,046 albo 10, 46 (tysięczne cala)"
                    invalidText="Podaj grubość, np. .010 albo 10"
                    class="w-gauge"
                  />
                  <span class="muted small gauge-mm"> {fmtGaugeMm(s.gauge)}</span>
                </td>
                <td data-label="Budowa">
                  <select
                    class="family"
                    aria-label={`Struna ${i + 1}: budowa (gładka lub owijana) i rodzina strun`}
                    value={fam ? s.family : DEFAULT_FAMILY[s.construction]}
                    onChange={(e) => {
                      const key = (e.target as HTMLSelectElement).value;
                      const f = familyByKey(key);
                      if (f) update(i, { family: key, construction: f.construction, maker: undefined });
                    }}
                  >
                    {(['plain', 'wound'] as Construction[]).map((c) => (
                      <optgroup label={c === 'plain' ? 'Gładka' : 'Owijana'}>
                        {familiesFor(c).map((f) => (
                          <option value={f.key}>{(c === 'plain' ? 'gładka · ' : 'owijana · ') + f.short}</option>
                        ))}
                        {fam && fam.construction === c && !familiesFor(c).some((f) => f.key === fam.key) && <option value={fam.key}>{(c === 'plain' ? 'gładka · ' : 'owijana · ') + fam.short}</option>}
                      </optgroup>
                    ))}
                  </select>
                </td>
                <td data-label="Własna masa (lb/cal)" class="uw-cell">
                  <TextNumber
                    value={s.unitWeightKind === 'custom' ? s.unitWeight : undefined}
                    format={(v) => String(v)}
                    parse={(t) => {
                      const v = parseDecimal(t);
                      return v !== null && v > 0 && v < 0.01 ? v : null;
                    }}
                    onCommit={(v) => {
                      if (v === undefined) update(i, { unitWeight: undefined, unitWeightKind: undefined }, false);
                      else update(i, { unitWeight: v, unitWeightKind: 'custom' }, true);
                    }}
                    allowEmpty
                    label={`Struna ${i + 1}: własna masa jednostkowa w lb/cal (opcjonalnie)`}
                    placeholder={r.resolved.unitWeight ? 'z bazy' : 'wpisz'}
                    hint="Zostaw puste, żeby użyć danych z bazy"
                    invalidText="Podaj masę w lb/cal, np. 0,00002215"
                    class="w-uw"
                  />
                  <div class="uw-line">
                    <KindBadge kind={r.resolved.kind} label={r.resolved.label} />
                    {r.resolved.unitWeight !== null && s.unitWeightKind !== 'custom' && <span class="muted small">{String(Number(r.resolved.unitWeight.toPrecision(4))).replace('.', ',')}</span>}
                  </div>
                </td>
                <td data-label="Naciąg">
                  <Tension lbs={r.tension} />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={4}>
              Suma
            </th>
            <td>
              <Tension lbs={result.total} strong />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function KgOnly({ lbs }: { lbs: number }) {
  return <>{num(lbsToKg(lbs), 2)} kg</>;
}
