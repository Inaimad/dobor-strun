#!/usr/bin/env node
// Importuje dane o strunach z przypiętych (commit SHA) kopii źródeł i zapisuje
// je do data/strings/*.json i data/sets/*.json. Uruchom: npm run data:import
//
// Dlaczego kopie, a nie strony producentów: w środowisku, w którym powstał
// projekt, strony producentów (daddario.com, stringjoy.com, ...) oraz
// web.archive.org były zablokowane przez politykę sieci. Szczegóły w docs/DATA.md.
// Każdy rekord dostaje adres oryginalnego źródła (url), adres kopii (via)
// i datę dostępu (accessed).

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importErnieBall } from './import-ernieball.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache', 'sources');
const ACCESSED = process.env.ACCESSED_DATE ?? '2026-12-12';

const PINS = {
  toolsandcalcs: { repo: 'rmolloy/toolsandcalcs', sha: '928beef133e88b46d357a4ce47d1eee68f582755' },
  stringcalc: { repo: 'zmoon/stringcalc', sha: 'e5b992e0ebbc4cad7ebb0a3903c76373c6887f88' },
};

const FILES = {
  stpCatalog: { pin: 'toolsandcalcs', path: 'tools/guitar_setup_calculator/tension_catalog.json', sha256: null },
  stringjoySets: { pin: 'toolsandcalcs', path: 'tools/guitar_setup_calculator/string_tension_matcher/stringjoy_sets.json', sha256: null },
  stringjoyCsv: { pin: 'stringcalc', path: 'stringcalc/data/stringjoy.csv', sha256: null },
  daddario13934: { pin: 'stringcalc', path: 'data/daddario-tension.txt', sha256: null },
};

const ORIGINAL = {
  stpStrings: 'https://embed.cartfulsolutions.com/daddario-string-tension-finder/data/strings_sample.json',
  stpSets: 'https://embed.cartfulsolutions.com/daddario-string-tension-finder/data/strings_dataset.json',
  stpTensionChart: 'https://embed.cartfulsolutions.com/daddario-string-tension-finder/data/sets_tensionchart.json',
  stpCalculator: 'https://www.daddario.com/pages/string-tension-pro-string-tension-calculator',
  stringjoyBundle: 'https://tension.stringjoy.com/static/js/main.4e22ff30.chunk.js',
  stringjoyPages: 'https://stringjoy.com/guitarstrings/strings/electric-guitar-strings/',
};

function rawUrl(key) {
  const f = FILES[key];
  const p = PINS[f.pin];
  return `https://raw.githubusercontent.com/${p.repo}/${p.sha}/${f.path}`;
}
function blobUrl(key) {
  const f = FILES[key];
  const p = PINS[f.pin];
  return `https://github.com/${p.repo}/blob/${p.sha}/${f.path}`;
}

async function fetchCached(key) {
  const file = join(CACHE, key + '-' + FILES[key].path.split('/').pop());
  try {
    await access(file);
  } catch {
    const res = await fetch(rawUrl(key));
    if (!res.ok) throw new Error(`Nie udało się pobrać ${rawUrl(key)}: HTTP ${res.status}`);
    await mkdir(CACHE, { recursive: true });
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  const buf = await readFile(file);
  return { text: buf.toString('utf8'), sha256: createHash('sha256').update(buf).digest('hex') };
}

const round = (x, d = 10) => Number(x.toPrecision(d));

// ---------- D'Addario (String Tension Pro) ----------

// Rodziny strun używane w aplikacji: (budowa, materiał) -> klucz rodziny.
const DA_FAMILY = [
  { label: 'Plain Steel', material: 'Tin Coated Steel', prefix: 'PL', family: 'plain-steel', construction: 'plain' },
  { label: 'Plain Steel', material: 'Tin Coated NY Steel', prefix: 'NYS', family: 'ny-plain-steel', construction: 'plain' },
  { label: 'Plain Steel', material: 'Nickel Plated NY Steel', prefix: null, family: 'ny-plain-steel', construction: 'plain' },
  { label: 'Round Wound', material: 'Nickel Plated Steel', prefix: 'NW', family: 'nps-round', construction: 'wound' },
  { label: 'Round Wound', material: 'NYXL', prefix: 'NYNW', family: 'nyxl-round', construction: 'wound' },
  { label: 'Round Wound', material: 'Pure Nickel', prefix: 'PNG', family: 'pure-nickel-round', construction: 'wound' },
  { label: 'Flat Wound', material: 'Stainless Steel', prefix: 'CG', family: 'stainless-flat', construction: 'wound' },
  { label: 'Half Round', material: 'Stainless Steel', prefix: null, family: 'stainless-half-round', construction: 'wound' },
];
function daFamily(r) {
  return DA_FAMILY.find((f) => f.label === r.constructionLabel && f.material === r.material);
}

const NOTE_ORDER = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiOf = (name, octave) => 12 * (octave + 1) + NOTE_ORDER.indexOf(name);
const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);
const tension = (uw, L, f) => (uw * (2 * L * f) ** 2) / 386.4;

// Konfiguracje, w których D'Addario podaje naciągi w tabeli kompletów
// (domyślne ustawienia kalkulatora dla danego instrumentu).
const STD = {
  6: { scale: 25.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'] },
  7: { scale: 25.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2', 'B1'] },
  8: { scale: 26.5, notes: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2', 'B1', 'F#1'] },
};
const parseNote = (s) => {
  const m = /^([A-G]#?)(-?\d)$/.exec(s);
  return midiOf(m[1], Number(m[2]));
};

function importDaddario(catalog) {
  const stpSource = { url: ORIGINAL.stpStrings, via: blobUrl('stpCatalog'), snapshot: catalog.generatedAt.slice(0, 10), accessed: ACCESSED };
  const setSource = { url: ORIGINAL.stpSets, via: blobUrl('stpCatalog'), snapshot: catalog.generatedAt.slice(0, 10), accessed: ACCESSED };
  const chartSource = { url: ORIGINAL.stpTensionChart, via: blobUrl('stpCatalog'), snapshot: catalog.generatedAt.slice(0, 10), accessed: ACCESSED };

  // --- pojedyncze struny ---
  const singles = new Map();
  const conflicts = [];
  for (const r of catalog.records) {
    if (r.sourceKind !== 'calculator-data' || r.manufacturer !== "D'Addario") continue;
    if (r.endType !== 'Small Ball End' || r.coating) continue;
    const fam = daFamily(r);
    if (!fam || !fam.prefix) continue;
    if (!r.productCode || !r.productCode.startsWith(fam.prefix) || !/^[A-Z]+\d+$/.test(r.productCode)) continue;
    if (r.gaugeIn > 0.09) continue; // struny basowe
    if (!(r.gaugeIn > 0) || !(r.unitWeightLbPerIn > 0)) continue;
    const key = `${fam.family}|${r.productCode}`;
    const prev = singles.get(key);
    if (prev) {
      if (Math.abs(prev.unitWeight - r.unitWeightLbPerIn) / prev.unitWeight > 1e-9) conflicts.push([key, prev.unitWeight, r.unitWeightLbPerIn, prev.source.record, r.sourceId]);
      continue;
    }
    singles.set(key, {
      id: `daddario-${r.productCode}`,
      item: r.productCode,
      family: fam.family,
      construction: fam.construction,
      material: r.material,
      gauge: round(r.gaugeIn, 6),
      unitWeight: round(r.unitWeightLbPerIn),
      data: 'manufacturer',
      source: { ...stpSource, record: r.sourceId },
    });
  }
  // Rozstrzyganie sprzeczności: wybieramy wartość, której D'Addario używa
  // w składzie swoich kompletów (tę samą, z której liczy tabelę naciągów).
  // Gdy żaden komplet jej nie używa, pomijamy strunę i zapisujemy to w raporcie.
  const setUW = new Map();
  for (const r of catalog.records) {
    if (r.sourceKind === 'calculator-set-data' && r.componentCode) {
      if (!setUW.has(r.componentCode)) setUW.set(r.componentCode, new Set());
      if (r.unitWeightLbPerIn > 0) setUW.get(r.componentCode).add(round(r.unitWeightLbPerIn));
    }
  }
  const resolved = [];
  const seen = new Set();
  for (const [key, a, b, recA, recB] of conflicts) {
    if (seen.has(key)) continue;
    seen.add(key);
    const entry = singles.get(key);
    if (!entry) continue;
    const used = setUW.get(entry.item) ?? new Set();
    const pick = [a, b].map((v) => round(v)).find((v) => [...used].some((u) => Math.abs(u - v) / v < 1e-6));
    if (pick) {
      entry.unitWeight = pick;
      const pickedRecord = round(a) === pick ? recA : recB;
      const otherRecord = pickedRecord === recA ? recB : recA;
      entry.source = { ...entry.source, record: pickedRecord };
      entry.note = `W danych źródłowych ta struna ma też inną masę (${[a, b].map((v) => round(v)).filter((v) => v !== pick).join(', ')}); przyjęto wartość używaną w kompletach D'Addario. Rekord z drugą wartością: ${otherRecord}.`;
      resolved.push({ item: entry.item, values: [round(a), round(b)], records: [recA, recB], chosen: pick, chosenRecord: pickedRecord });
    } else {
      singles.delete(key);
      resolved.push({ item: entry.item, values: [round(a), round(b)], chosen: null });
    }
  }
  const strings = [...singles.values()].sort((a, b) => a.family.localeCompare(b.family) || a.gauge - b.gauge);

  // --- komplety ---
  const setRows = new Map();
  for (const r of catalog.records) {
    if (r.sourceKind !== 'calculator-set-data') continue;
    if (!setRows.has(r.setCode)) setRows.set(r.setCode, []);
    setRows.get(r.setCode).push(r);
  }
  const chart = new Map();
  for (const c of catalog.supportingData.dAddario.tensionChart) {
    if (!chart.has(c.SetItemNumber)) chart.set(c.SetItemNumber, []);
    chart.get(c.SetItemNumber).push(c);
  }
  const sets = [];
  const skipped = [];
  for (const [code, rows] of setRows) {
    rows.sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    const n = rows.length;
    if (![6, 7, 8].includes(n)) continue;
    if (rows.some((r) => !(r.gaugeIn > 0))) {
      if (rows.every((r) => daFamily(r)) && rows.some((r) => r.gaugeIn > 0 && r.gaugeIn <= 0.02)) skipped.push({ code, reason: 'brak grubości przy co najmniej jednej strunie' });
      continue;
    }
    const fams = rows.map(daFamily);
    if (fams.some((f) => !f)) continue; // akustyczne, basowe itp.
    if (rows[0].gaugeIn > 0.02) continue; // basowe / Fender VI
    if (rows.some((r, i) => i > 0 && Math.abs(r.gaugeIn - rows[i - 1].gaugeIn) < 1e-9)) continue; // pary strun (mandolina, 12-strunowe)
    if (rows.some((r, i) => i > 0 && r.gaugeIn < rows[i - 1].gaugeIn - 1e-9)) {
      skipped.push({ code, reason: 'struny nie są uporządkowane od najcieńszej' });
      continue;
    }
    if (rows.some((r) => !(r.unitWeightLbPerIn > 0))) {
      skipped.push({ code, reason: 'brak masy jednostkowej przy co najmniej jednej strunie' });
      continue;
    }
    // Weryfikacja z oficjalną tabelą naciągów D'Addario.
    let check = null;
    const cr = (chart.get(code) ?? []).sort((a, b) => a.SequenceNumber - b.SequenceNumber);
    if (cr.length === n && STD[n]) {
      const cfg = STD[n];
      const devs = rows.map((r, i) => {
        const t = tension(r.unitWeightLbPerIn, cfg.scale, freq(parseNote(cfg.notes[i])));
        return { ours: t, official: cr[i].TensionInPounds, note: cr[i].Note };
      });
      const notesMatch = devs.every((d, i) => cfg.notes[i].replace(/-?\d$/, '') === d.note.replace('b', ''));
      const maxRel = Math.max(...devs.map((d) => Math.abs(d.ours - d.official) / d.official));
      if (notesMatch && maxRel < 0.002) {
        check = {
          scale: cfg.scale,
          notes: cfg.notes,
          tensionsLbs: cr.map((c) => c.TensionInPounds),
          tensionsKg: cr.map((c) => c.TensionInKilograms),
          source: { ...chartSource },
        };
      }
    }
    const lo = rows[0].gaugeIn;
    const hi = rows[n - 1].gaugeIn;
    const fmt = (g) => String(Math.round(g * 10000) / 10).replace(/\.0$/, '');
    sets.push({
      id: `daddario-${code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      sku: code,
      name: `${code} ${fmt(lo)}–${fmt(hi)}`,
      strings: n,
      woundMaterial: rows.find((r) => daFamily(r).construction === 'wound')?.material ?? null,
      source: { ...setSource, record: code },
      gauges: rows.map((r, i) => ({
        gauge: round(r.gaugeIn, 6),
        construction: fams[i].construction,
        family: fams[i].family,
        item: r.componentCode,
        unitWeight: round(r.unitWeightLbPerIn),
        data: 'manufacturer',
      })),
      ...(check ? { officialTensions: check } : {}),
    });
  }
  sets.sort((a, b) => a.strings - b.strings || a.sku.localeCompare(b.sku));
  return { strings, sets, skipped, resolved };
}

// ---------- Stringjoy ----------

function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
}

function importStringjoy(catalog, csvText, setsJson) {
  const bundleSource = { url: ORIGINAL.stringjoyBundle, via: blobUrl('stpCatalog'), snapshot: catalog.generatedAt.slice(0, 10), accessed: ACCESSED };
  // Dwa niezależne odczyty tego samego pliku Stringjoy: porównujemy je.
  const csv = parseCsv(csvText);
  const csvMap = new Map(csv.map((r) => [`${r.group_id}|${Number(r.gauge)}`, Number(r.uw)]));
  const famMap = { plain: ['plain-steel', 'plain', 'PL'], nickel: ['nickel-round', 'wound', 'N'], pure: ['pure-nickel-round', 'wound', 'PN'] };
  const strings = [];
  const mismatches = [];
  for (const r of catalog.records) {
    if (r.manufacturer !== 'Stringjoy') continue;
    const alloy = r.sourceId.split(':')[0];
    const fm = famMap[alloy];
    if (!fm) continue;
    const other = csvMap.get(`${fm[2]}|${r.gaugeIn}`);
    if (other === undefined || Math.abs(other - r.unitWeightLbPerIn) / other > 5e-4) {
      mismatches.push({ id: r.sourceId, a: r.unitWeightLbPerIn, b: other });
      continue;
    }
    strings.push({
      id: `stringjoy-${alloy}-${String(r.gaugeIn).replace('0.', '')}`,
      item: `${fm[2]}${String(Math.round(r.gaugeIn * 10000)).padStart(3, '0')}`,
      family: fm[0],
      construction: fm[1],
      material: alloy === 'plain' ? 'Plain steel' : alloy === 'nickel' ? 'Nickel wound' : 'Pure nickel wound',
      gauge: round(r.gaugeIn, 6),
      unitWeight: round(r.unitWeightLbPerIn),
      data: 'manufacturer',
      source: { ...bundleSource, record: r.sourceId, crossCheck: blobUrl('stringjoyCsv') },
    });
  }
  strings.sort((a, b) => a.family.localeCompare(b.family) || a.gauge - b.gauge);

  const sets = setsJson.sets.map((s) => {
    const n = s.gaugesIn.length;
    return {
      id: s.id.replace(/_/g, '-'),
      sku: null,
      name: s.label.replace(/^Stringjoy /, ''),
      strings: n,
      woundMaterial: 'Nickel wound',
      source: {
        url: setsJson.sourceUrlPrefix + s.page,
        via: blobUrl('stringjoySets'),
        snapshot: setsJson.readOn,
        accessed: ACCESSED,
      },
      gauges: s.gaugesIn.map((g, i) => {
        const wound = i >= 3 || (i === 2 && s.woundThird);
        return { gauge: g, construction: wound ? 'wound' : 'plain', family: wound ? 'nickel-round' : 'plain-steel' };
      }),
    };
  });
  return { strings, sets, mismatches };
}

// ---------- Starszy katalog D'Addario (PDF 13934) — tylko do porównania ----------

const HELM = { "g'": 'G4', "f'": 'F4', "e'": 'E4', "d'": 'D4', "c'": 'C4' };
function helmholtz(tok) {
  if (HELM[tok]) return HELM[tok];
  const m = /^([a-gA-G])(#?)('?)$/.exec(tok);
  if (!m) return null;
  const letter = m[1];
  const lower = letter === letter.toLowerCase();
  const oct = lower ? 3 : m[3] ? 1 : 2;
  return letter.toUpperCase() + m[2] + oct;
}
function importOld13934(text) {
  const rows = [];
  let header = null;
  let section = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('Item#')) {
      header = line.split(/\s+/).slice(3).map(helmholtz);
      continue;
    }
    const m = /^(PL|NW)(\d+)\s+\.(\d+)\s+(.*)$/.exec(line);
    if (!m) {
      if (line.trim()) section = line.trim();
      continue;
    }
    if (!/^(Plain Steel - Lock Twist|XL - Nickelplated Steel Round Wound)$/.test(section)) continue;
    const printed = m[4].split(/\s+/).map((v) => (v === '-' ? null : Number(v)));
    rows.push({ item: m[1] + m[2], unitWeight: Number('0.' + m[3]), notes: header, printedLbs: printed });
  }
  return rows;
}

// ---------- main ----------

const files = {};
for (const key of Object.keys(FILES)) files[key] = await fetchCached(key);
const catalog = JSON.parse(files.stpCatalog.text);

const da = importDaddario(catalog);
const sj = importStringjoy(catalog, files.stringjoyCsv.text, JSON.parse(files.stringjoySets.text));
const old = importOld13934(files.daddario13934.text);

const header = (manufacturer, notes) => ({
  $schema: '../schema/strings.schema.json',
  manufacturer,
  generatedBy: 'scripts/import-sources.mjs',
  notes,
});

await writeFile(
  join(ROOT, 'data/strings/daddario.json'),
  JSON.stringify(
    {
      ...header("D'Addario", 'Masy jednostkowe z danych kalkulatora D\'Addario String Tension Pro (' + ORIGINAL.stpCalculator + '). Tylko struny z małą kulką, bez powłok XT/XS.'),
      strings: da.strings,
    },
    null,
    1,
  ) + '\n',
);
await writeFile(
  join(ROOT, 'data/sets/daddario.json'),
  JSON.stringify(
    {
      $schema: '../schema/sets.schema.json',
      manufacturer: "D'Addario",
      generatedBy: 'scripts/import-sources.mjs',
      notes: 'Skład kompletów i masy jednostkowe strun w kompletach z danych kalkulatora String Tension Pro. officialTensions: naciągi podane przez D\'Addario w tabeli kompletów, używane w testach.',
      sets: da.sets,
    },
    null,
    1,
  ) + '\n',
);
await writeFile(
  join(ROOT, 'data/strings/stringjoy.json'),
  JSON.stringify(
    {
      ...header('Stringjoy', 'Masy jednostkowe z kalkulatora naciągu Stringjoy (tension.stringjoy.com), odczytane z dwóch niezależnych kopii tego samego pliku i porównane.'),
      strings: sj.strings,
    },
    null,
    1,
  ) + '\n',
);
await writeFile(
  join(ROOT, 'data/sets/stringjoy.json'),
  JSON.stringify(
    {
      $schema: '../schema/sets.schema.json',
      manufacturer: 'Stringjoy',
      generatedBy: 'scripts/import-sources.mjs',
      notes: 'Skład kompletów Signatures (6 strun, nickel wound) ze stron produktów Stringjoy w odczycie z dnia snapshot. Masy strun są dobierane z data/strings/stringjoy.json.',
      sets: sj.sets,
    },
    null,
    1,
  ) + '\n',
);
await mkdir(join(ROOT, 'docs'), { recursive: true });
await writeFile(join(ROOT, 'docs/daddario-13934-chart.json'), JSON.stringify({ source: { url: 'https://www.daddario.com/globalassets/pdfs/accessories/tension_chart_13934.pdf', via: blobUrl('daddario13934'), accessed: ACCESSED }, rows: old }, null, 1) + '\n');

const report = {
  accessed: ACCESSED,
  inputs: Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k, { url: rawUrl(k), sha256: files[k].sha256 }])),
  daddario: { strings: da.strings.length, sets: da.sets.length, setsWithOfficialTensions: da.sets.filter((s) => s.officialTensions).length, skipped: da.skipped, conflicts: da.resolved },
  stringjoy: { strings: sj.strings.length, sets: sj.sets.length, mismatches: sj.mismatches },
  old13934: { rows: old.length },
  ernieBall: await importErnieBall(),
};
await writeFile(join(ROOT, 'docs/import-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
