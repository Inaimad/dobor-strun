# Weryfikacja danych Ernie Ball (niezależny audyt)

Data audytu: 2026-12-13. Audytor pracował w katalogu roboczym
`/tmp/claude-0/s/347614136631/scratchpad/audit-eb/`. Tam są wszystkie wycinki, skrypty i surowe wyniki.
Poza tym raportem nie zmieniono w repozytorium żadnego pliku.

## 1. Źródła i sumy kontrolne

| Plik | Oczekiwany SHA-256 | Wynik |
|---|---|---|
| `ernieball-EB-2021-Catalog.pdf` | `79a19b94…218744f8` | zgodny |
| `ernieball-EB25_StringTensionGuide.pdf` | `3c118080…0651ef432` | zgodny |

## 2. Metoda

**Część A: skład kompletów, odczyt na ślepo.**

1. Strony PDF 5, 6, 8, 9 i 10 katalogu wyrenderowano poleceniem `pdftoppm -r 400`. Każda strona to rozkładówka o wymiarach 6800×3400 px.
   - Według `pdfimages -list` zdjęcia opakowań mają w PDF natywnie około 300 ppi, więc 400 dpi nie traci żadnych szczegółów.
2. Każde opakowanie wycięto osobno, zwykle po dwa na obraz, w powiększeniu 1,45–1,6×. Wycinki mają do około 1470 px szerokości. Grubości odczytano wzrokowo.
   - Kolumny grubości z kompletów 7- i 8-strunowych oraz z serii Custom Gauge, gdzie napisy są bardzo drobne, odczytano z dodatkowych zbliżeń w powiększeniu 4,5–5×.
3. Odczyty zapisano w `readings.txt` przed otwarciem plików projektu. Sumę SHA-256 odczytów zapisano w `readings.sha256`.
   - Pominięto komplety 3-pak, 12- i 9-strunowe, basowe oraz takie, na których opakowaniu widać tylko zakres.
   - Komplet P02837 („6 String Bass Guitar Slinky”, 6 strun) zapisano osobno jako przypadek graniczny.
4. Dopiero potem otwarto `scripts/sources/ernieball-catalog-2021.json`. Pole `printed` porównano z odczytami SKU po SKU (skrypt `compare.py`).
   - Sprawdzono też, czy numer strony PDF i zakres z etykiety pasują do pierwszej i ostatniej grubości.
   - Każdą rozbieżność sprawdzono jeszcze raz w powiększeniu 7×.

**Część B: masy jednostkowe.**

1. Strony 3 i 4 przewodnika wyciągnięto poleceniem `pdftotext -layout`.
2. Wiersze `kod  grubość  masa` sparsowano wyrażeniem regularnym. Rodzinę (tabelę) przypisano według położenia kolumny w linii tekstu. Wyszło 132 wiersze.
3. Ostatni wiersz tabeli Stainless Steel sprawdzono też na obrazie strony (`crops/guide4_stainless_bottom.png`).
4. Próbę wylosowano generatorem `random.Random(seed)`.
   - **Seed: `1797184022`** (wzięty z `int(time.time())` w chwili uruchomienia).
   - Wylosowano 30 rekordów z `data/strings/ernie-ball.json` i 12 kompletów z `data/sets/ernie-ball.json`.
5. Następnie przejrzano w ten sam sposób wszystkie rekordy i wszystkie komplety.

**Część C.** Naciągi policzono ze wzoru T = UW·(2·L·f)²/386,4 dla L = 25,5″ i A4 = 440 Hz w równym stroju.

## 3. Podsumowanie liczbowe

| Zakres | zgodny | niezgodny | nie da się odczytać |
|---|---|---|---|
| A: komplety obecne po obu stronach (54 SKU), pełny zapis `printed` | 49 | 5 (tylko wielkość litery p/P) | 0 |
| A: te same 54 SKU, grubości i znaczenie dopisków p/w | 54 | 0 | 0 |
| A: SKU tylko u audytora (projekt pominął je celowo) | – | 9 | – |
| A: SKU tylko w projekcie | – | 0 | – |
| B: próba 30 rekordów strun | 30 | 0 | 0 |
| B: wszystkie rekordy strun (130) | 130 | 0 | 0 |
| B: wiersze PDF z grubością ≤ 90, których brakuje w JSON | – | 1 (P01256 w tabeli Stainless) | – |
| B: próba 12 kompletów, masy i rodziny | 12 | 0 | 0 |
| B: wszystkie komplety (54), masy, rodziny i zgodność z odczytem audytora | 54 | 0 | 0 |

Na opakowaniach z wybranych stron nie było nieczytelnej grubości.

## 4. Rozbieżności w części A i rozstrzygnięcia

Wszystkie 5 różnic dotyczy wyłącznie wielkości litery dopisku „p” (struna gładka). Grubości i kolejność są identyczne.

| SKU | Projekt (`printed`) | Audytor | Wycinek w zbliżeniu |
|---|---|---|---|
| P02720 (Cobalt Power) | `11 14 18P 28 38 48` | `11 14 18p 28 38 48` | `crops/zoom_suffix_case_1.png` (panel 2) |
| P02727 (Cobalt Beefy) | `11 15 22P 30 42 54` | `11 15 22p 30 42 54` | `crops/zoom_suffix_case_1.png` (panel 3) |
| P02726 (Cobalt Not Even) | `12 16 24P 32 44 56` | `12 16 24p 32 44 56` | `crops/zoom_suffix_case_1.png` (panel 4) |
| P02242 (RPS 11) | `11 14 18P 28 38 48` | `11 14 18p 28 38 48` | `crops/zoom_suffix_case_1.png` (panel 6) |
| P02245 (Stainless Power) | `11 14 18P 28 38 48` | `11 14 18p 28 38 48` | `crops/zoom_suffix_case_2.png` (panel 2) |

Ścieżki są względne wobec katalogu roboczego audytu.

**Werdykt:**

- **Cobalt P02720, P02727 i P02726: rację ma projekt („P”).** W zbliżeniu 7× znak ma kształt wielkiej litery. Jest zmniejszony i podniesiony, a jego górna krawędź równa się z górą cyfr. Nie ma dolnego wydłużenia typowego dla małego „p”.
  - Audytor zapisał w odczycie „p” odruchowo, bez sprawdzania wielkości litery. To błąd odczytu audytora, a nie projektu.
- **RPS P02242 i Stainless P02245: rozstrzygnięcie jest niepewne, oba zapisy są do obrony.** Znak to zmniejszone „P” stojące na linii bazowej, bez dolnego wydłużenia.
  - Taką samą formę ma znak na opakowaniach Slinky Nickel: P02220, P02226 (`crops/zoom_suffix_case_2.png`, panel 4) i P02620 (panel 5). Tam projekt zapisał „p”.
  - Projekt nie stosuje więc jednej reguły.
- **Dla porównania:** na opakowaniach Classic Rock'n'Roll (P02250) i Coated (P03120) jest wyraźne małe „p” z dolnym wydłużeniem (`crops/zoom_suffix_case_2.png`, panele 3 i 6).
- **Niespójność w serii Cobalt:** projekt zapisał P02729 (Cobalt 7-String) jako „18p”, a P02720 (Cobalt 6-String) jako „18P”. Na P02729 znak stoi niżej, na linii bazowej (`crops/zoom_suffix_case_2.png`, panel 1), więc ta różnica ma pewne oparcie w nadruku.

**Wpływ na dane: żaden.** `parsePrinted` w `scripts/import-ernieball.mjs` zamienia dopisek na małą literę (`m[2].toLowerCase()`). Pełny przegląd kompletów potwierdził, że we wszystkich 5 kompletach struna z dopiskiem ma `construction: "plain"`.

**SKU obecne tylko u audytora** (projekt opisał je w `skipped`):

- **Slinky Coated Titanium RPS:** P03121, P03123, P03122, P03120, P03115, P03127, P03126, P03125. Pełne składy są czytelne, np. P03126 `12 16 24p 32 44 56`.
  - Projekt pominął je, bo przewodnik nie podaje mas strun powlekanych. To decyzja projektowa, a nie błąd odczytu.
- **P02837 6-String Bass Guitar Slinky:** `20w 30 42 54 74 90`. Pominięty jako komplet basowy, co zgadza się z kryteriami audytu.

**Pozostałe uwagi do części A:**

- Wszystkie 54 numery `pdfPage` są prawidłowe. Zakresy z etykiet („10-46 | P02221”) zgadzają się z pierwszą i ostatnią grubością.
- P02255 (Classic Rock'n'Roll Extra Slinky) ma na opakowaniu pierwszą grubość z zerem na początku: „08”. Obie strony zapisały to tak samo.
- Duże zdjęcia opakowań w nagłówkach sekcji (np. P02221, P02723, P02204) sprawdzono tylko na miniaturze. Są zgodne z małymi zdjęciami.

## 5. Część B: masy jednostkowe

- **Tabele w PDF:**

  | Tabela | Wiersze |
  |---|---|
  | Plain Steel | 25 |
  | Nickel Wound | 33, w tym P11098 .105 |
  | Cobalt | 24 |
  | Pure Nickel Wound | 19 |
  | M-Steel | 11 |
  | Stainless Steel | 20 |
  | **Razem** | **132** |

  131 wierszy ma grubość ≤ 90.
- **Próba (seed 1797184022), 30 rekordów:** wszystkie zgodne co do kodu, grubości i masy w tabeli właściwej dla rodziny.
  - Wylosowane kody: P10446, P01146, P10426, P01018, P10536, P01134, P01220, P01922, P01130, P01168, P01009, P01250, P01246, P10464, P01226, P10442, P10456, P01012, P01948, P01124, P01164, P01007, P01014, P01015, P010165, P01128, P10552, P10542, P10428, P01691.
- **Pełny przegląd:** wszystkie 130 rekordów JSON są zgodne. Nie ma duplikatów. Rodzina zgadza się z budową struny (plain-steel jest gładka, pozostałe rodziny owijane).
- **Wiersze PDF (≤ 90) nieobecne w JSON: 1.**
  - Chodzi o `P01256  56  0.000658` w tabeli **Stainless Steel**. Ten kod i ta masa to wiersz z tabeli Pure Nickel Wound, powtórzony na końcu tabeli Stainless, a obok stoi własny wiersz stali nierdzewnej P01956 .056 o masie 0,000561.
  - Na obrazie strony widać ten wiersz w tabeli Stainless, więc to nie jest błąd ekstrakcji tekstu.
  - Projekt pominął go świadomie i opisał to w `docs/import-report.json`. Audytor uważa to pominięcie za słuszne.
- **Wiersz z grubością > 90:** P11098 .105 (Nickel Wound) wykracza poza kryterium i nie jest liczony.
- **Komplety, próba (seed 1797184022):** P02222, P02249, P02239, P02253, P02226, P02210, P02728, P02225, P02255, P02627, P02629, P02620. Wszystkie są zgodne.
- **Komplety, pełny przegląd:** 54 komplety i 336 strun.
  - Każda struna z `unitWeight` ma kod i masę z tabeli swojej rodziny dla swojej grubości.
  - Struny bez masy należą wyłącznie do rodzin `plain-unlisted` (gładkie w Cobalt i Classic Rock'n'Roll, 48 strun) i `rps-wound` (owijane w RPS, 15 strun).
  - Dodatkowo sprawdzono grubości, liczbę strun i dopiski p/w kompletów z niezależnym odczytem audytora. Wszystko się zgadza.

## 6. Część C: kontrola fizyczna, Regular Slinky P02221, 25,5″, strój E

Masy wzięto z `data/sets/ernie-ball.json` i są one zgodne z przewodnikiem.

| Struna | f [Hz] | Grubość | Kod | UW [lb/in] | T [lb] | T [kg] |
|---|---|---|---|---|---|---|
| E4 | 329,628 | .010 p | P01010 | 0,000024 | 17,55 | 7,96 |
| B3 | 246,942 | .013 p | P01013 | 0,000037 | 15,19 | 6,89 |
| G3 | 195,998 | .017 p | P01017 | 0,000064 | 16,55 | 7,51 |
| D3 | 146,832 | .026 w | P01126 | 0,000130 | 18,87 | 8,56 |
| A2 | 110,000 | .036 w | P01136 | 0,000243 | 19,79 | 8,98 |
| E2 | 82,407 | .046 w | P01146 | 0,000390 | 17,83 | 8,09 |
| **Suma** | | | | | **105,78** | **47,98** |

Wartości są fizycznie wiarygodne:

- Wszystkie naciągi mieszczą się w 15–20 lb. Suma około 106 lb jest typowa dla kompletu 10–46.
- Nic nie wygląda nieprawdopodobnie.
- Masy stali gładkiej (wszystkie 25 wierszy) dają gęstość od 0,96 do 1,10 gęstości stali (0,2836 lb/in³). Rozrzut wynika z zaokrąglenia masy do 0,000001 lb/in, co przy najcieńszych strunach oznacza kilka procent.

## 7. Uwagi i zastrzeżenia

1. **Niespójny zapis wielkości litery p/P w `printed`** (patrz punkt 4). Na dane nie wpływa, bo import ignoruje wielkość litery. Warto jednak ujednolicić zapis albo dopisać w `about`, że wielkość litery nie ma znaczenia.
2. **P01256 w tabeli Stainless Steel** to prawdopodobnie błąd składu w PDF producenta. Pominięcie jest słuszne i udokumentowane.
3. **Cobalt P10432 (.032, 0,000180 lb/in)** jest anomalią w samym przewodniku. Masa na jednostkę d² jest o około 5% niższa niż dla sąsiednich .030 i .034 (wynik UW/d² ≈ 0,176 wobec 0,186 i 0,194).
   - Rekord JSON wiernie odpowiada PDF, więc to nie błąd transkrypcji.
   - Naciąg struny .032 Cobalt policzony z tej masy może być zaniżony o kilka procent.
4. **Struny bez masy.** W kompletach Cobalt i Classic Rock'n'Roll struny gładkie nie mają masy (`plain-unlisted`), a w RPS nie mają jej struny owijane (`rps-wound`). Przewodnik podaje tylko, że tabela Plain Steel dotyczy także RPS i Paradigm RPS, a Nickel Wound także Paradigm. Dla tych strun aplikacja nie policzy naciągu z danych producenta.
5. **Coated Titanium RPS (8 SKU) i P02837** mają czytelne pełne składy, ale nie ma ich w danych. To świadoma decyzja projektu (brak mas strun powlekanych, komplet basowy), a nie luka w odczycie.
6. **Ograniczenia audytu:**
   - Wielkość litery dopisku audytor ustalił dopiero przy ponownym sprawdzeniu. W pierwszym odczycie zapisywał „p” małą literą bez rozróżniania.
   - Duże zdjęcia opakowań w nagłówkach sekcji porównano tylko na miniaturach.
   - Komplety Paradigm i M-Steel pominięto, bo na zdjęciach widać tylko zakres. Ich składów nie da się sprawdzić z tego katalogu.
