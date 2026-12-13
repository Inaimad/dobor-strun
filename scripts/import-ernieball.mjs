#!/usr/bin/env node
// Importuje dane Ernie Ball:
//  - masy jednostkowe strun elektrycznych z oficjalnego "String Tension Guide" (PDF),
//  - skład kompletów z ręcznego odpisu nadruków z katalogu 2021 (scripts/sources/ernieball-catalog-2021.json).
// Wymaga programu pdftotext (pakiet poppler-utils). Uruchom: npm run data:import
//
// Oba pliki PDF leżą na serwerze producenta (static.ernieball.com, Amazon S3).
// Sumy SHA-256 są przypięte: gdy producent podmieni plik, import się zatrzyma
// i trzeba świadomie przejrzeć nową wersję.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache', 'sources');
const ACCESSED = process.env.ACCESSED_DATE_EB ?? '2026-12-13';

const GUIDE = {
  url: 'https://s3.us-west-2.amazonaws.com/static.ernieball.com/website/files/EB25_StringTensionGuide.pdf',
  sha256: '3c1180809bb952b04d9228303a5f1e4760f5ff43927e5fbeacf4f7c0651ef432',
  snapshot: '2026-03-10', // CreationDate z metadanych PDF
  file: 'ernieball-EB25_StringTensionGuide.pdf',
};

// Tabele strun elektrycznych: strona pliku PDF i kolejne kolumny "Product #" na tej stronie.
const GUIDE_TABLES = [
  { pdfPage: 3, printedPages: '4–5', columns: ['plain-steel', 'nickel-wound', 'nickel-wound'] },
  { pdfPage: 4, printedPages: '6–7', columns: ['cobalt', 'pure-nickel', 'm-steel', 'stainless'] },
];

export const EB_FAMILIES = {
  'plain-steel': { construction: 'plain', material: 'Plain Steel (tin plated high carbon steel)', table: 'Plain Steel' },
  'nickel-wound': { construction: 'wound', material: 'Nickel Wound', table: 'Nickel Wound' },
  cobalt: { construction: 'wound', material: 'Cobalt', table: 'Cobalt' },
  'pure-nickel': { construction: 'wound', material: 'Pure Nickel Wound', table: 'Pure Nickel Wound' },
  'm-steel': { construction: 'wound', material: 'M-Steel', table: 'M-Steel' },
  stainless: { construction: 'wound', material: 'Stainless Steel', table: 'Stainless Steel' },
};

const MAX_GAUGE = 0.09; // struny basowe pomijamy, jak w danych D'Addario

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function fetchPinned(src) {
  const file = join(CACHE, src.file);
  try {
    await access(file);
  } catch {
    const res = await fetch(src.url);
    if (!res.ok) throw new Error(`Nie udało się pobrać ${src.url}: HTTP ${res.status}`);
    await mkdir(CACHE, { recursive: true });
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  const buf = await readFile(file);
  const got = sha256(buf);
  if (got !== src.sha256) {
    throw new Error(`Plik ${src.url} ma inną sumę SHA-256 (${got}) niż przypięta (${src.sha256}). Producent mógł go podmienić – przejrzyj nową wersję i zaktualizuj sumę.`);
  }
  return file;
}

function pdfPageText(file, page) {
  try {
    return execFileSync('pdftotext', ['-layout', '-f', String(page), '-l', String(page), file, '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    throw new Error(`Nie udało się uruchomić pdftotext (zainstaluj poppler-utils): ${e.message}`);
  }
}

const round = (x, d = 10) => Number(x.toPrecision(d));

/** Grubość z tabeli Ernie Ball ("8.5", "10", "105") w calach. */
const gaugeIn = (s) => round(Number(s) / 1000, 6);

/**
 * Czyta tabele masy jednostkowej. Kolumnę rozpoznaje po położeniu nagłówka "Product #",
 * więc kod produktu z cudzej serii (np. P01256 w tabeli Stainless Steel) da się wykryć.
 */
export function parseGuideTables(pages) {
  const rows = [];
  for (const { text, table } of pages) {
    const lines = text.split('\n');
    const header = lines.find((l) => (l.match(/Product #/g) ?? []).length === table.columns.length);
    if (!header) throw new Error(`Na stronie PDF ${table.pdfPage} nie znaleziono nagłówków tabel`);
    const starts = [...header.matchAll(/Product #/g)].map((m) => m.index);
    for (const line of lines) {
      for (const m of line.matchAll(/\b(P?\d{4,7})\s+(\d+(?:\.\d)?)\s+(0\.\d+)\b/g)) {
        let col = 0;
        for (let i = 0; i < starts.length; i++) if (m.index >= starts[i] - 4) col = i;
        rows.push({ code: m[1], gaugeText: m[2], unitWeight: Number(m[3]), family: table.columns[col], pdfPage: table.pdfPage, printedPages: table.printedPages });
      }
    }
  }
  return rows;
}

/** Wybiera rekordy do bazy; kod, który występuje w dwóch tabelach, zostaje tylko w tej o pasującym przedrostku. */
export function selectStrings(rows) {
  const skipped = [];
  const prefixes = new Map();
  for (const r of rows) {
    const p = r.code.slice(0, 4);
    const m = prefixes.get(r.family) ?? new Map();
    m.set(p, (m.get(p) ?? 0) + 1);
    prefixes.set(r.family, m);
  }
  const majority = (fam) => [...prefixes.get(fam).entries()].sort((a, b) => b[1] - a[1])[0][0];
  const byCode = new Map();
  for (const r of rows) byCode.set(r.code, [...(byCode.get(r.code) ?? []), r]);
  const out = [];
  for (const r of rows) {
    const g = gaugeIn(r.gaugeText);
    if (g > MAX_GAUGE) {
      skipped.push({ code: r.code, table: EB_FAMILIES[r.family].table, reason: `grubość .${r.gaugeText} poza zakresem gitary (struna basowa)` });
      continue;
    }
    const dups = byCode.get(r.code);
    if (dups.length > 1 && r.code.slice(0, 4) !== majority(r.family)) {
      const other = dups.find((d) => d !== r);
      skipped.push({
        code: r.code,
        table: EB_FAMILIES[r.family].table,
        reason: `kod z serii ${EB_FAMILIES[other.family].table} (${r.code}, .${r.gaugeText}, ${r.unitWeight}) powtórzony w tabeli ${EB_FAMILIES[r.family].table} – prawdopodobnie błąd składu w PDF; rekord pominięty`,
      });
      continue;
    }
    out.push({ ...r, gauge: g });
  }
  return { strings: out, skipped };
}

/** Zamienia zapis z opakowania ("11 14 18p 28 38 48") na listę strun. */
export function parsePrinted(printed, { thirdWound = false } = {}) {
  return printed.trim().split(/\s+/).map((tok, i) => {
    const m = tok.match(/^(\d+(?:\.\d)?)([pPwW]?)$/);
    if (!m) throw new Error(`Nieczytelny zapis grubości: "${tok}" w "${printed}"`);
    const gauge = gaugeIn(m[1]);
    const mark = m[2].toLowerCase();
    let construction;
    if (mark === 'p') construction = 'plain';
    else if (mark === 'w') construction = 'wound';
    else if (thirdWound && i === 2) construction = 'wound';
    else if (gauge <= 0.018) construction = 'plain';
    else if (gauge >= 0.026) construction = 'wound';
    else if (i >= 3) construction = 'wound';
    else throw new Error(`Niejednoznaczna budowa struny ${i + 1} (.${m[1]}) w "${printed}" – brak dopisku p/w`);
    return { gauge, construction };
  });
}

const slug = (s) => s.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function importErnieBall() {
  const guideFile = await fetchPinned(GUIDE);
  const pages = GUIDE_TABLES.map((table) => ({ table, text: pdfPageText(guideFile, table.pdfPage) }));
  const rows = parseGuideTables(pages);
  const { strings: selected, skipped } = selectStrings(rows);

  const guideSource = (r) => ({ url: GUIDE.url, snapshot: GUIDE.snapshot, accessed: ACCESSED, record: `${r.code} (tabela ${EB_FAMILIES[r.family].table}, s. ${r.printedPages})` });
  const strings = selected
    .map((r) => ({
      id: `ernie-ball-${r.code}`,
      item: r.code,
      family: r.family,
      construction: EB_FAMILIES[r.family].construction,
      material: EB_FAMILIES[r.family].material,
      gauge: r.gauge,
      unitWeight: r.unitWeight,
      data: 'manufacturer',
      source: guideSource(r),
    }))
    .sort((a, b) => a.family.localeCompare(b.family) || a.gauge - b.gauge);

  const byFamilyGauge = new Map(strings.map((s) => [`${s.family}|${s.gauge}`, s]));

  // --- komplety z odpisu katalogu ---
  const cat = JSON.parse(await readFile(join(ROOT, 'scripts', 'sources', 'ernieball-catalog-2021.json'), 'utf8'));
  const sets = [];
  const setProblems = [];
  for (const line of cat.lines) {
    for (const s of line.sets) {
      const parsed = parsePrinted(s.printed, { thirdWound: !!line.thirdWound });
      const gauges = parsed.map((p) => {
        const family = p.construction === 'plain' ? line.plain : line.wound;
        const known = byFamilyGauge.get(`${family}|${p.gauge}`);
        const g = { gauge: p.gauge, construction: p.construction, family };
        if (known) Object.assign(g, { item: known.item, unitWeight: known.unitWeight, data: 'manufacturer' });
        else if (EB_FAMILIES[family]) setProblems.push(`${s.sku}: brak .${Math.round(p.gauge * 1e4) / 10} w tabeli ${EB_FAMILIES[family].table}`);
        return g;
      });
      for (let i = 1; i < gauges.length; i++) {
        if (!(gauges[i].gauge > gauges[i - 1].gauge)) setProblems.push(`${s.sku}: grubości nie rosną`);
      }
      if (![6, 7, 8].includes(gauges.length)) setProblems.push(`${s.sku}: ${gauges.length} strun`);
      sets.push({
        id: `ernie-ball-${s.sku.toLowerCase()}-${slug(s.name)}`,
        sku: s.sku,
        name: s.name,
        strings: gauges.length,
        woundMaterial: line.label,
        source: { url: cat.source.url, snapshot: cat.source.snapshot, accessed: cat.source.accessed, record: `${s.sku}, nadruk na opakowaniu: ${s.printed} (s. ${s.catalogPage} katalogu, strona PDF ${s.pdfPage})` },
        gauges,
      });
    }
  }
  if (setProblems.length) throw new Error('Problemy w kompletach Ernie Ball:\n' + setProblems.join('\n'));

  await writeFile(
    join(ROOT, 'data', 'strings', 'ernie-ball.json'),
    JSON.stringify(
      {
        $schema: '../schema/strings.schema.json',
        manufacturer: 'Ernie Ball',
        generatedBy: 'scripts/import-ernieball.mjs',
        notes: 'Masy jednostkowe strun elektrycznych z oficjalnego Ernie Ball String Tension Guide (PDF z serwera producenta). Producent podaje masy z dokładnością do 0,000001 lb/cal, więc dla najcieńszych strun gładkich zaokrąglenie to kilka procent masy.',
        strings,
      },
      null,
      1,
    ) + '\n',
  );
  await writeFile(
    join(ROOT, 'data', 'sets', 'ernie-ball.json'),
    JSON.stringify(
      {
        $schema: '../schema/sets.schema.json',
        manufacturer: 'Ernie Ball',
        generatedBy: 'scripts/import-ernieball.mjs',
        notes: 'Skład kompletów przepisany z nadruków na opakowaniach w katalogu Ernie Ball 2021 (scripts/sources/ernieball-catalog-2021.json). Masy z String Tension Guide; struny gładkie linii Cobalt i Classic Rock\'n\'Roll oraz owijane RPS nie mają osobnych mas w przewodniku i są szacowane.',
        sets,
      },
      null,
      1,
    ) + '\n',
  );

  return {
    guide: { url: GUIDE.url, sha256: GUIDE.sha256, snapshot: GUIDE.snapshot },
    catalog: cat.source,
    strings: strings.length,
    stringsByFamily: Object.fromEntries(Object.keys(EB_FAMILIES).map((f) => [f, strings.filter((s) => s.family === f).length])),
    sets: sets.length,
    setsByLine: Object.fromEntries(cat.lines.map((l) => [l.id, l.sets.length])),
    skippedStrings: skipped,
    skippedSets: cat.skipped,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  importErnieBall().then((r) => console.log(JSON.stringify(r, null, 1)));
}
