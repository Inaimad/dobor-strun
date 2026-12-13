# Dobór strun do gitary elektrycznej

Statyczna aplikacja (jedna strona, bez backendu, kont i analityki), która dobiera grubości strun do menzury i stroju, liczy naciąg każdej struny i sumę (zawsze jednocześnie w **lbs i kg**), szereguje gotowe komplety producentów i porównuje konfiguracje obok siebie.

Wynik builda to **jeden samodzielny plik `dist/index.html`** (ok. 360 kB, 46 kB po gzip). Działa po otwarciu z dysku (offline) i na dowolnym hostingu statycznym.

## Funkcje

1. **Menzura:** 24,75″, 25″, 25,5″, 26,5″, barytonowe 27″, 28″, 29,75″, 30″ albo dowolna własna w calach, z przeliczeniem na mm.
2. **Strój:** E, E♭, D, C#, C, B standard, Drop D, Drop C#, Drop C, Drop B, Drop A, Open G, Open D, DADGAD, a dla 7 i 8 strun odpowiednie stroje standardowe i drop. Własny strój ustawiasz nutą z oktawą dla każdej struny. 6, 7 i 8 strun. Regulowane A4 (domyślnie 440 Hz).
3. **Podpowiedź grubości** dla każdej struny, w dwóch trybach:
   - **odczucie** lżej / średnio / mocniej. Naciągi docelowe to naciągi kompletów D'Addario 9–42 (EXL120), 10–46 (EXL110) i 11–49 (EXL115) w E standard na 25,5″. Dla 7. struny: EXL120-7, EXL110-7, NYXL1164 (B standard, 25,5″). Dla 8. struny: EXL120-8, EXL140-8, NYXL0980 (F# standard, 26,5″, domyślna menzura D'Addario dla gitary 8-strunowej). Liczone z mas D'Addario i zgodne z ich tabelą naciągów;
   - **„zachowaj to, co lubię”**: naciągi Twojego obecnego ustawienia (menzura, strój, komplet), przeniesione na nową menzurę i strój.
   Podpowiedź wybiera pojedyncze struny D'Addario (PL/NW). Gdy gładka struna musiałaby być grubsza niż .022, aplikacja proponuje owijaną (i mówi to).
4. **Kalkulator i porównanie** do 4 konfiguracji obok siebie: naciąg każdej struny i suma, różnice względem konfiguracji A (lbs, kg, %), wykres równowagi naciągu z dymkami. Wykres ma jedną oś, a każda kreska podziałki jest opisana w lbs i w kg.
5. **Gotowe komplety** uszeregowane według zgodności z docelowym naciągiem (średnie odchylenie kwadratowe), z odchyleniem na każdej strunie. Ocena: „dobre” do ±8% na każdej strunie, „częściowe” do ±15%, potem „słabe”. Gdy żaden komplet nie pasuje dobrze, aplikacja mówi to wprost i proponuje komplet z pojedynczych strun.
6. **Własny komplet:** dowolna grubość, gładka lub owijana, z wyborem rodziny strun i opcjonalną własną masą jednostkową.
7. **Profile gitar** w `localStorage` z eksportem i importem JSON. Bez `localStorage` aplikacja działa dalej (profile żyją do zamknięcia karty) i o tym informuje.
8. **Ostrzeżenia:** zmiana sumy naciągu o ≥5% (≥10%: ważne) z radą dotyczącą pręta i sprężyn tremolo; struna grubsza o ≥.004 niż dotychczas na tej samej pozycji (rowek siodełka); bez obecnego ustawienia: struna od .060 w gitarze 6-strunowej (.070 w 7-, .080 w 8-strunowej); od .070 możliwy problem z otworem w kluczu; naciąg struny poniżej 10 lbs lub powyżej 30 lbs. Progi są orientacyjne (praktyka lutnicza, nie dane producentów) i siedzą w `src/core/engine.ts`.
9. **Link do udostępnienia:** cały stan jest zapisany w adresie (`#s=…`), przycisk „Udostępnij link” kopiuje go do schowka.
10. Jasny i ciemny motyw (systemowy albo wybrany ręcznie). Układ działa na telefonie i komputerze, a całość obsłużysz klawiaturą (także słupki wykresu).

Każda masa jednostkowa w interfejsie ma oznaczenie: **producent** (dane producenta tej struny), **szacunek** (struna D'Addario o tej samej budowie i grubości albo interpolacja), **własna** (wpisana przez Ciebie).

## Uruchomienie

Wymagany Node.js 20+.

```bash
npm install
```

```bash
npm run dev
```

Serwer deweloperski: http://localhost:5173

## Budowanie

```bash
npm run build
```

Wynik: `dist/index.html`, jeden plik z wbudowanym JS, CSS i danymi. Możesz go otworzyć dwuklikiem albo wrzucić na dowolny hosting. Podgląd zbudowanej wersji:

```bash
npm run preview
```

## Testy

```bash
npm run typecheck
```

```bash
npm test
```

Testy jednostkowe (Vitest): tabela kontrolna ze specyfikacji w lbs i kg (tolerancje 0,1 lbs i 0,05 kg), wzory, nuty, formatowanie, silnik doboru, profile, link, praca bez `localStorage` oraz walidacja danych (schematy JSON, kompletność źródeł, fizyczna wiarygodność mas, odtworzenie oficjalnych naciągów D'Addario dla 70 kompletów z dokładnością 0,2%).

```bash
npx playwright install chromium firefox webkit
```

```bash
npm run build && npm run test:e2e
```

Testy Playwright działają na zbudowanym pliku, w Chromium, Firefox, WebKit oraz w widokach mobilnych (Pixel 7, iPhone 14). Obejmują główny scenariusz (gitara i strój → podpowiedź → gotowy komplet → porównanie → własny komplet), tryb „zachowaj”, 7 i 8 strun, profile, link, brak `localStorage`, otwarcie pliku z dysku (`file://`) bez sieci oraz ręczny ciemny motyw.

## Darmowe wystawienie w sieci

**GitHub Pages (automatycznie).** W repozytorium jest workflow `.github/workflows/pages.yml`.

1. Utwórz repozytorium na GitHubie i wypchnij kod do gałęzi `main`.
2. W repozytorium: Settings → Pages → Source: **GitHub Actions**.
3. Po każdym pushu workflow uruchamia testy jednostkowe, buduje `dist/index.html` i publikuje stronę pod adresem `https://<użytkownik>.github.io/<repozytorium>/`.

**Ręcznie.** Wystarczy wgrać plik `dist/index.html`, na przykład do Netlify Drop (przeciągnij folder `dist` na app.netlify.com/drop), Cloudflare Pages albo do gałęzi `gh-pages`. Aplikacja nie potrzebuje żadnych innych plików ani przekierowań.

## Obliczenia

- Naciąg w funtach: `T = UW × (2 × L × f)² / 386,4`, gdzie `UW` to masa jednostkowa (lb/cal), `L` menzura (cale), `f` częstotliwość (Hz).
- Częstotliwość: `f = A4 × 2^((midi − 69) / 12)`.
- `1 lb = 0,45359237 kg`. Kilogramy są zawsze liczone z niezaokrąglonych funtów. Zaokrąglamy dopiero do wyświetlenia: lbs do 0,1, kg do 0,01.
- Szacunek masy dla brakującej grubości to interpolacja log-log między sąsiednimi grubościami tej samej rodziny D'Addario (masa rośnie w przybliżeniu z kwadratem średnicy). Ekstrapolacja jest dopuszczona najwyżej 15% poza zakres danych. Dalej aplikacja prosi o własną masę.

## Dane o strunach

### Skąd są dane

| Producent | Komplety | Struny z masą | Źródło |
|---|---|---|---|
| D'Addario | 83 (6/7/8 strun) | 179 | dane oficjalnego kalkulatora **String Tension Pro** (`embed.cartfulsolutions.com/daddario-string-tension-finder/data/…`, używane przez daddario.com) |
| Stringjoy | 25 (6 strun, Signatures) | 70 | masy z kalkulatora `tension.stringjoy.com` (plik `main.4e22ff30.chunk.js`), skład kompletów ze stron produktów |
| Ernie Ball, Elixir, DR, Dunlop | 0 | 0 | **brak danych**, patrz niżej |

**Ważne zastrzeżenie dotyczące pobierania.** W środowisku, w którym powstał projekt (12.12.2026), polityka sieci blokowała strony producentów (daddario.com, ernieball.com, elixirstrings.com, drstrings.com, jimdunlop.com, stringjoy.com), web.archive.org oraz hosty plików kalkulatorów. Dane pobrano więc z publicznych kopii na GitHubie, przypiętych do konkretnych commitów:

- `rmolloy/toolsandcalcs@928beef`: `tension_catalog.json` (zrzut danych String Tension Pro i Stringjoy z 2026-08-08) oraz `stringjoy_sets.json` (skład kompletów Stringjoy odczytany ze stron produktów 2026-11-19);
- `zmoon/stringcalc@e5b992e`: niezależny odczyt mas Stringjoy (`stringjoy.csv`, zgodny z pierwszym co do wartości) i transkrypcja starego katalogu D'Addario 13934 (`daddario-tension.txt`).

Każdy rekord w `data/` ma pole `source` z adresem oryginału (`url`), adresem kopii (`via`), datą kopii (`snapshot`) i datą dostępu (`accessed`). Skrypt `npm run data:import` odtwarza pliki danych z tych kopii i zapisuje sumy SHA-256 pobranych plików w `docs/import-report.json`.

Jak sprawdzano kopie:
- naciągi policzone z mas D'Addario zgadzają się z naciągami, które D'Addario sam podaje w tabeli kompletów (70 kompletów, każda struna, tolerancja 0,2%);
- masy NW036 i NW046 z kompletu EXL110 dają 19,0 lbs / 8,62 kg i 16,9 lbs / 7,67 kg, czyli dokładnie wartości ze strony produktu EXL110;
- obie kopie mas Stringjoy są zgodne;
- transkrypcja starego katalogu jest spójna z wydrukowanymi w nim naciągami (ponad 300 komórek, w granicach zaokrąglenia).

### Dlaczego nowe dane D'Addario, a nie katalog PDF (różnica ~3%)

Starszy katalog `tension_chart_13934.pdf` i obecny kalkulator String Tension Pro różnią się masami **strun owijanych**. Masy strun gładkich są praktycznie identyczne (różnica +0,02…+0,1%). Struny owijane w obecnych danych są lżejsze, a różnica rośnie z grubością:

| Struna | Katalog PDF 13934 | String Tension Pro | Różnica |
|---|---|---|---|
| NW026 | 0,00012671 | 0,00012658 | −0,1% |
| NW036 | 0,00023964 | 0,00023359 | −2,5% |
| NW046 | 0,00038216 | 0,00036969 | −3,3% |
| NW056 | 0,00057598 | 0,00055129 | −4,3% |
| NW080 | 0,00115011 | 0,00110556 | −3,9% |

Strona EXL110 podaje 19,0 lbs dla NW036 i 16,9 lbs dla NW046, czyli wartości z nowych danych. Różnica wynika więc ze zmiany mas jednostkowych w bazie D'Addario (prawdopodobnie zmiana konstrukcji lub ponowny pomiar strun owijanych; D'Addario nie podaje powodu w dostępnych danych). **Wybór:** aplikacja używa wyłącznie danych String Tension Pro, bo to jedno spójne źródło z masami pojedynczych strun, składem kompletów i oficjalnymi naciągami, zgodne z obecnymi stronami produktów. Stary katalog służy tylko do porównania (`docs/daddario-13934-chart.json`) i do tabeli kontrolnej w testach, która zgodnie ze specyfikacją używa starych mas.

Inne decyzje dotyczące danych D'Addario:
- W danych źródłowych NW059 i NW065 mają po dwie różne masy (jedna z wartości NW059 jest identyczna z NW056, co wygląda na błąd w bazie). Przyjęto wartość, której D'Addario używa w składzie kompletów i w tabeli naciągów (opis w `docs/import-report.json`).
- Pominięto struny z powłoką XT/XS jako pojedyncze (komplety XT/XS są w bazie z własnymi masami), końcówki inne niż mała kulka oraz struny basowe.
- Pominięto komplety: basowe, 12-strunowe, mandolinowe (pary strun) i EXL150H (struny nie są ułożone od najcieńszej).

### Stringjoy: uwaga o masach

Masy gładkich strun w kalkulatorze Stringjoy są **dokładnie o 10,0% wyższe** niż masy D'Addario tej samej grubości. Są też o ok. 9,5% wyższe niż masa pełnego pręta stalowego tej średnicy, co jest fizycznie mało prawdopodobne. Masy strun owijanych są wyższe o 5–10%, a N018 aż o 31%. Zgodnie z zasadą „dane producenta mają pierwszeństwo” aplikacja pokazuje je jako dane producenta, ale naciągi kompletów Stringjoy mogą być przez to zawyżone o kilka procent. Informacja jest widoczna w interfejsie przy każdym komplecie Stringjoy i w sekcji „Dane”.

### Szacunki

W obecnej bazie wszystkie struny kompletów mają dane producenta. Szacunki pojawiają się:
- przy grubościach, których producent nie ma w tabeli mas (interpolacja; oznaczenie „szacunek”);
- przy kompletach producentów, którzy nie publikują mas (np. gdy dopiszesz Ernie Ball): masa jest brana ze struny D'Addario o tej samej budowie i grubości;
- w kalkulatorze, gdy wpiszesz grubość spoza katalogu.

### Czego brakuje

**Ernie Ball, Elixir, DR i Dunlop**: ich strony były niedostępne, a nie znaleziono kopii z udokumentowanym źródłem. Zgodnie z zasadami nie wpisano składu kompletów z pamięci. Próby pobrania są zapisane w `data/manufacturers.json`, a w aplikacji ci producenci mają oznaczenie „brak danych”. Stringjoy: brak kompletów 7- i 8-strunowych.

### Niezależna weryfikacja próbki

Osobny agent, uruchomiony bez kontekstu tej pracy, wylosował 28 rekordów (ziarno `1797115523`): 9 strun i 9 kompletów D'Addario oraz 5 strun i 5 kompletów Stringjoy, razem 86 strun w kompletach. Sam pobrał przypięte kopie źródeł (sumy SHA-256 zgodne z `docs/import-report.json`) i porównał je z rekordami. Pełny raport jest w `docs/weryfikacja-danych.md`.

- Próbka: **28 z 28 rekordów zgodnych** ze źródłem, 0 niezgodnych. Naciągi oficjalne D'Addario zgadzają się co do wartości. Naciągi przeliczone wzorem są o około 0,08% niższe, co pasuje do tego, że D'Addario przyjmuje g ≈ 386,09 zamiast 386,4.
- Przegląd wszystkich 357 rekordów: 355 zgodnych. Struny **NW059** i **NW065** miały przy masie wskazany zły rekord źródłowy. Źródło podaje dla nich dwie różne masy, a do strun dopisano numer rekordu z drugą masą. **Poprawione**: importer wpisuje teraz rekord, z którego naprawdę pochodzi masa (X1AGFNP059, X1AGFNP065), a test to sprawdza.
- Strony producentów były zablokowane także dla weryfikatora. Zgodność dotyczy więc kopii w serwisie GitHub, a nie oryginałów.
- Inne uwagi weryfikatora:
  - 47 strun w 13 kompletach D'Addario ma w źródle kod „MISC” zamiast numeru katalogowego. Masy i grubości tych strun są poprawne.
  - Kody strun Stringjoy (np. PL070) nadała aplikacja, a nie producent.
  - Obie kopie danych Stringjoy pochodzą z tego samego kalkulatora, więc nie są od siebie niezależne.

## Dodawanie kompletu lub producenta

Pliki danych są wczytywane automatycznie z `data/strings/*.json` i `data/sets/*.json`. Schematy: `data/schema/*.schema.json`.

**Nowy komplet istniejącego producenta:** dopisz obiekt do tablicy `sets` w `data/sets/<producent>.json`.

**Nowy producent** (przykład dla Ernie Ball):

1. W `data/manufacturers.json` zmień jego `status` na `"ok"` i dopisz `"files": ["sets/ernie-ball.json"]`.
2. Utwórz `data/sets/ernie-ball.json`:

```json
{
  "$schema": "../schema/sets.schema.json",
  "manufacturer": "Ernie Ball",
  "sets": [
    {
      "id": "ernie-ball-przyklad-10-46",
      "sku": "NUMER-KATALOGOWY",
      "name": "Nazwa kompletu 10–46",
      "strings": 6,
      "source": { "url": "https://adres-strony-produktu", "accessed": "2026-12-12" },
      "gauges": [
        { "gauge": 0.010, "construction": "plain", "family": "plain-steel" },
        { "gauge": 0.013, "construction": "plain", "family": "plain-steel" },
        { "gauge": 0.017, "construction": "plain", "family": "plain-steel" },
        { "gauge": 0.026, "construction": "wound", "family": "nps-round" },
        { "gauge": 0.036, "construction": "wound", "family": "nps-round" },
        { "gauge": 0.046, "construction": "wound", "family": "nps-round" }
      ]
    }
  ]
}
```

(To przykład formatu, nie prawdziwy komplet: wpisz dane ze strony producenta.)

- `gauges` podajesz od najcieńszej struny, grubości w calach.
- `family` wskazuje rodzinę strun. Jeśli producent nie ma własnego pliku z masami, podaj rodzinę D'Addario o tej samej budowie (`plain-steel`, `nps-round`, `pure-nickel-round`, `nyxl-round`, `stainless-flat`), a aplikacja oznaczy masy jako szacunek.
- Jeśli producent publikuje masę struny, dopisz `"unitWeight": 0.0000221, "data": "manufacturer"`. Pojedyncze struny z masami możesz też dodać w `data/strings/<producent>.json` (schemat `strings.schema.json`). Wtedy nowe rodziny trzeba dopisać w tablicy `FAMILIES` w `src/core/catalog.ts`.

3. Uruchom `npm test`. Test walidujący sprawdzi schemat, unikalność identyfikatorów, kolejność grubości, zakresy, rodziny i obecność źródła z datą.

## Struktura

```
data/                 dane (JSON) + schematy
  strings/            pojedyncze struny z masami jednostkowymi
  sets/               gotowe komplety
  manufacturers.json  producenci, stan danych, próby pobrania
scripts/import-sources.mjs   import danych z przypiętych źródeł
src/core/             obliczenia, katalog, silnik, model, zapis
src/ui/               interfejs (Preact)
tests/unit/           Vitest
tests/e2e/            Playwright
docs/                 raport importu, stary katalog do porównania, raport weryfikacji
```

## Decyzje projektowe

- **Stos:** TypeScript, Vite, Preact (~4 kB, wygodny stan i komponenty) i `vite-plugin-singlefile` (jeden plik). Wykres to własne SVG, bez biblioteki. Narzędzia deweloperskie: Vitest, Playwright, Ajv (walidacja schematów w testach).
- **Kolejność strun:** struna 1 jest najcieńsza. W edytorach i tabelach zaczynamy od niej, a w podglądzie stroju nuty są wypisane od najgrubszej (E2 A2 D3 G3 B3 E4).
- **Zapis grubości:** w calach w zapisie gitarowym (.010, .0105). Pole przyjmuje też „10”, „9,5” (tysięczne cala) i „0,010”.
- **Ranking kompletów:** średnie odchylenie kwadratowe względnych różnic naciągu na strunach. Przy remisie decyduje największe odchylenie.
- **Wykres:** jedna oś Y opisana jednocześnie w lbs i kg (to ta sama wielkość, więc nie jest to wykres z dwiema osiami). Kolory serii pochodzą z palety sprawdzonej pod kątem daltonizmu, a tożsamość serii pokazują też litera i legenda. Każdy słupek przyjmuje fokus z klawiatury i ma dymek.
- **Stan w adresie:** zapisywany w `#s=` (base64url z JSON). Pełny stan jest też w `localStorage`, ale link ma pierwszeństwo.
