# Weryfikacja danych strun i kompletów – audyt na próbie losowej

- **Data audytu:** 2026-12-12 (uruchomienie losowania: 2026-12-12 22:45:23 UTC)
- **Ziarno RNG:** `1797115523` (= `int(time.time())` w chwili uruchomienia; Python `random.Random(1797115523)`, kolejno `sample(strings/daddario, 9)`, `sample(sets/daddario, 9)`, `sample(strings/stringjoy, 5)`, `sample(sets/stringjoy, 5)`, w kolejności rekordów z plików)
- **Wielkość próby:** 28 rekordów (9 strun D'Addario, 9 kompletów D'Addario – 56 strun w kompletach, 5 strun Stringjoy, 5 kompletów Stringjoy – 30 strun)
- **Audytowane pliki:** `data/strings/daddario.json` (179 rek.), `data/sets/daddario.json` (83), `data/strings/stringjoy.json` (70), `data/sets/stringjoy.json` (25)
- Audyt niczego w aplikacji nie poprawiał; jedynym utworzonym plikiem jest ten raport.
- **Wersja audytowanych plików:** w trakcie audytu pliki `data/` zostały nadpisane przez inny proces (mtime 2026-12-12 22:46:16 UTC, rozmiary bez zmian). Wszystkie porównania powtórzono o 22:47 UTC na tej wersji, z tym samym ziarnem (ta sama próba, te same wyniki). SHA-256: `strings/daddario.json` `9395293c…6517`, `strings/stringjoy.json` `c9582ab8…e294`, `sets/daddario.json` `cd021b97…2b12`, `sets/stringjoy.json` `75cae5c3…9ab9`.

## 1. Pobrane źródła

Każdy plik pobrano samodzielnie przez `curl` z `raw.githubusercontent.com` (bez użycia `/home/user/.cache`), do osobnego pustego katalogu roboczego, i czytano jako dane niezaufane.

| Plik (kopia) | URL pobrania | HTTP | SHA-256 pobranego pliku |
|---|---|---|---|
| `tension_catalog.json` (rmolloy/toolsandcalcs) | `https://raw.githubusercontent.com/rmolloy/toolsandcalcs/928beef133e88b46d357a4ce47d1eee68f582755/tools/guitar_setup_calculator/tension_catalog.json` | 200 (2 649 797 B) | `5a9c556beaeb3b147db2a9a396c99dc699e2172bf61359c157f841968f53446f` |
| `stringjoy_sets.json` (rmolloy/toolsandcalcs) | `https://raw.githubusercontent.com/rmolloy/toolsandcalcs/928beef133e88b46d357a4ce47d1eee68f582755/tools/guitar_setup_calculator/string_tension_matcher/stringjoy_sets.json` | 200 (6 607 B) | `11234e75a2a6c3c498b262bc7b5d03f3b919349a812dabff546e2afe3eb71390` |
| `stringjoy.csv` (zmoon/stringcalc) | `https://raw.githubusercontent.com/zmoon/stringcalc/e5b992e0ebbc4cad7ebb0a3903c76373c6887f88/stringcalc/data/stringjoy.csv` | 200 (4 870 B) | `3f538b7be5e835703bf616b77ce3fc3d45394e7035cca000fec265ce70bb7bd3` |

Sumy SHA-256 są identyczne z tymi zapisanymi w `docs/import-report.json`, tzn. aplikację zbudowano z dokładnie tych samych plików.

Próba pobrania oryginalnych źródeł producenta (po jednej próbie na host):

| Host (`source.url`) | Wynik |
|---|---|
| `embed.cartfulsolutions.com` (`.../daddario-string-tension-finder/data/strings_sample.json`) | odmowa proxy: `CONNECT tunnel failed, response 403` (host niedozwolony w polityce sieci) |
| `tension.stringjoy.com` (`.../static/js/main.4e22ff30.chunk.js`) | odmowa proxy: 403 |
| `stringjoy.com` (strona kompletu `classic-light-10-46/`) | odmowa proxy: 403 |

Nie da się więc w tym środowisku potwierdzić, że kopie na GitHubie wiernie odzwierciedlają pliki producenta – patrz sekcja 6.

## 2. Metoda i kryteria

- **Struny D'Addario:** rekord `calculator-data` o `sourceId` = `source.record`; porównanie `productCode` = `item`, `gaugeIn` = `gauge`, `construction`, `material`, `unitWeightLbPerIn` vs `unitWeight` (różnica względna < 1e-6).
- **Komplety D'Addario:** wszystkie rekordy `calculator-set-data` o `setCode` = `source.record`; sprawdzono kolejność (`sequenceNumber` 1..n ↔ kolejność w aplikacji), liczbę strun, a dla każdej struny `componentCode` = `item`, gauge, konstrukcję i UW (< 1e-6; źródło ma tu 7 cyfr znaczących, wartości w aplikacji są identyczne). Dla kompletów z `officialTensions`: porównanie z `tensionChart` (lb i kg, nuta, średnica) oraz przeliczenie T = UW·(2·L·f)²/386,4, f = 440·2^((midi−69)/12), kryterium |odchyłka| < 0,2%.
- **Struny Stringjoy:** rekord `manufacturer = Stringjoy` o `sourceId` = `source.record` (UW < 1e-6) oraz niezależnie wiersz CSV zmoon z `group_id` PL/N/PN i tym samym gauge (CSV ma 5 cyfr znaczących, kryterium < 1e-4).
- **Komplety Stringjoy:** wpis w `stringjoy_sets.json` o `page` równym końcówce `source.url`; porównanie `gaugesIn` i konstrukcji (3. struna wound tylko przy `woundThird: true`, 4–6 wound). Komplety Stringjoy w aplikacji nie mają własnych mas – dlatego dodatkowo sprawdzono, że każdy gauge ma wpis w `data/strings/stringjoy.json` (rodzina `plain-steel`/`nickel-round`) z UW zgodnym z obiema kopiami.

## 3. Rekordy z próby – wartości w aplikacji i w źródle

### Pojedyncze struny D'Addario (9)

Źródło: `tension_catalog.json` (rmolloy@928beef), `records[]` z `sourceKind = calculator-data`, wyszukiwane po `sourceId` = `source.record`.

| # | id w aplikacji | sourceId | gauge app / źródło | konstrukcja app / źródło (etykieta) | unitWeight app | unitWeight źródło | różnica wzgl. | werdykt |
|---|---|---|---|---|---|---|---|---|
| 1 | `daddario-CG026` | `U1AGFF1026` | 0.026 / 0.026 | wound / wound (Flat Wound, Stainless Steel) | 0.0001538996745 | 0.00015389967446799 | 2.1e-10 | zgodny |
| 2 | `daddario-NYS0135` | `U2AGFPL0135` | 0.0135 / 0.0135 | plain / plain (Plain Steel, Tin Coated NY Steel) | 4.039377367e-05 | 4.03937736717859e-05 | 4.4e-11 | zgodny |
| 3 | `daddario-NYNW078` | `U2AGFNP078` | 0.078 / 0.078 | wound / wound (Round Wound, NYXL) | 0.001049234894 | 0.00104923489434007 | 3.2e-10 | zgodny |
| 4 | `daddario-CG035` | `U1AGFF1035` | 0.035 / 0.035 | wound / wound (Flat Wound, Stainless Steel) | 0.0002468686011 | 0.000246868601146541 | 1.9e-10 | zgodny |
| 5 | `daddario-NYNW047` | `U2AGFNP047` | 0.047 / 0.047 | wound / wound (Round Wound, NYXL) | 0.0003858701576 | 0.000385870157571434 | 7.4e-11 | zgodny |
| 6 | `daddario-NW048` | `U1AGFNP048` | 0.048 / 0.048 | wound / wound (Round Wound, Nickel Plated Steel) | 0.0003993201166 | 0.000399320116573707 | 6.6e-11 | zgodny |
| 7 | `daddario-NW072` | `U1AGFNP072` | 0.072 / 0.072 | wound / wound (Round Wound, Nickel Plated Steel) | 0.0009070031386 | 0.000907003138612945 | 1.4e-11 | zgodny |
| 8 | `daddario-NYNW060` | `U2AGFNP060` | 0.060 / 0.060 | wound / wound (Round Wound, NYXL) | 0.000638148159 | 0.000638148159028655 | 4.5e-11 | zgodny |
| 9 | `daddario-NYNW057` | `U2AGFNP057` | 0.057 / 0.057 | wound / wound (Round Wound, NYXL) | 0.0005700491962 | 0.000570049196248701 | 8.5e-11 | zgodny |

### Komplety D'Addario (9)

Źródło: ten sam plik, `records[]` z `sourceKind = calculator-set-data`, `setCode` = `source.record`, sortowane po `sequenceNumber`; naciągi: `supportingData.dAddario.tensionChart` (`SetItemNumber`, `SequenceNumber`). Naciąg przeliczony: T = UW·(2·L·f)²/386,4, UW z aplikacji, L i nuty z `officialTensions` aplikacji.

#### 10. `daddario-ehr350` (EHR350 12–52) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | PL012 / 0.012 / plain / 3.19161e-05 | PL012 / 0.012 / plain (Plain Steel) / 3.19161e-05 | 0.0e+00 | E4 (E) | 23.362 = 23.362 (tak) | 23.343 | -0.081% |
| 2 | PL016 / 0.016 / plain / 5.67397e-05 | PL016 / 0.016 / plain (Plain Steel) / 5.67397e-05 | 0.0e+00 | B3 (B) | 23.309 = 23.309 (tak) | 23.291 | -0.079% |
| 3 | MISC / 0.024 / wound / 0.0001213064 | MISC / 0.024 / wound (Half Round) / 0.0001213064 | 0.0e+00 | G3 (G) | 31.393 = 31.393 (tak) | 31.368 | -0.079% |
| 4 | MISC / 0.032 / wound / 0.0001977266 | MISC / 0.032 / wound (Half Round) / 0.0001977266 | 0.0e+00 | D3 (D) | 28.719 = 28.719 (tak) | 28.695 | -0.082% |
| 5 | MISC / 0.042 / wound / 0.0003030735 | MISC / 0.042 / wound (Half Round) / 0.0003030735 | 0.0e+00 | A2 (A) | 24.705 = 24.705 (tak) | 24.685 | -0.080% |
| 6 | MISC / 0.052 / wound / 0.0004422392 | MISC / 0.052 / wound (Half Round) / 0.0004422392 | 0.0e+00 | E2 (E) | 20.232 = 20.232 (tak) | 20.216 | -0.081% |

#### 11. `daddario-exl145` (EXL145 12–54) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | PL012 / 0.012 / plain / 3.19161e-05 | PL012 / 0.012 / plain (Plain Steel) / 3.19161e-05 | 0.0e+00 | E4 (E) | 23.362 = 23.362 (tak) | 23.343 | -0.081% |
| 2 | PL016 / 0.016 / plain / 5.67397e-05 | PL016 / 0.016 / plain (Plain Steel) / 5.67397e-05 | 0.0e+00 | B3 (B) | 23.309 = 23.309 (tak) | 23.291 | -0.079% |
| 3 | PL020 / 0.020 / plain / 8.86557e-05 | PL020 / 0.020 / plain (Plain Steel) / 8.86557e-05 | 0.0e+00 | G3 (G) | 22.944 = 22.944 (tak) | 22.925 | -0.082% |
| 4 | NW032 / 0.032 / wound / 0.0001902096 | NW032 / 0.032 / wound (Round Wound) / 0.0001902096 | 0.0e+00 | D3 (D) | 27.627 = 27.627 (tak) | 27.604 | -0.082% |
| 5 | NW042 / 0.042 / wound / 0.0003140532 | NW042 / 0.042 / wound (Round Wound) / 0.0003140532 | 0.0e+00 | A2 (A) | 25.6 = 25.6 (tak) | 25.579 | -0.080% |
| 6 | NW054 / 0.054 / wound / 0.0005161721 | NW054 / 0.054 / wound (Round Wound) / 0.0005161721 | 0.0e+00 | E2 (E) | 23.614 = 23.614 (tak) | 23.595 | -0.079% |

#### 12. `daddario-xse1052` (XSE1052 10–52) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | XSPL010 / 0.010 / plain / 2.21639e-05 | XSPL010 / 0.010 / plain (Plain Steel) / 2.21639e-05 | 0.0e+00 | E4 (E) | 16.224 = 16.224 (tak) | 16.211 | -0.083% |
| 2 | XSPL013 / 0.013 / plain / 3.74571e-05 | XSPL013 / 0.013 / plain (Plain Steel) / 3.74571e-05 | 0.0e+00 | B3 (B) | 15.388 = 15.388 (tak) | 15.375 | -0.082% |
| 3 | XSPL017 / 0.017 / plain / 6.40538e-05 | XSPL017 / 0.017 / plain (Plain Steel) / 6.40538e-05 | 0.0e+00 | G3 (G) | 16.577 = 16.577 (tak) | 16.563 | -0.082% |
| 4 | XSNW030 / 0.030 / wound / 0.0001696116 | XSNW030 / 0.030 / wound (Round Wound) / 0.0001696116 | 0.0e+00 | D3 (D) | 24.635 = 24.635 (tak) | 24.615 | -0.081% |
| 5 | XSNW042 / 0.042 / wound / 0.0003125238 | XSNW042 / 0.042 / wound (Round Wound) / 0.0003125238 | 0.0e+00 | A2 (A) | 25.475 = 25.475 (tak) | 25.455 | -0.079% |
| 6 | XSNW052 / 0.052 / wound / 0.0004597653 | XSNW052 / 0.052 / wound (Round Wound) / 0.0004597653 | 0.0e+00 | E2 (E) | 21.034 = 21.034 (tak) | 21.017 | -0.082% |

#### 13. `daddario-nyxl1252w` (NYXL1252W 12–52) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | NYS012 / 0.012 / plain / 3.19161e-05 | NYS012 / 0.012 / plain (Plain Steel) / 3.19161e-05 | 0.0e+00 | E4 (E) | 23.362 = 23.362 (tak) | 23.343 | -0.081% |
| 2 | NYS016 / 0.016 / plain / 5.67397e-05 | NYS016 / 0.016 / plain (Plain Steel) / 5.67397e-05 | 0.0e+00 | B3 (B) | 23.309 = 23.309 (tak) | 23.291 | -0.079% |
| 3 | NYNW024 / 0.024 / wound / 0.0001078482 | NYNW024 / 0.024 / wound (Round Wound) / 0.0001078482 | 0.0e+00 | G3 (G) | 27.911 = 27.911 (tak) | 27.888 | -0.082% |
| 4 | NYNW032 / 0.032 / wound / 0.00018936 | NYNW032 / 0.032 / wound (Round Wound) / 0.00018936 | 0.0e+00 | D3 (D) | 27.503 = 27.503 (tak) | 27.481 | -0.079% |
| 5 | NYNW042 / 0.042 / wound / 0.0003125238 | NYNW042 / 0.042 / wound (Round Wound) / 0.0003125238 | 0.0e+00 | A2 (A) | 25.475 = 25.475 (tak) | 25.455 | -0.079% |
| 6 | NYNW052 / 0.052 / wound / 0.0004597653 | NYNW052 / 0.052 / wound (Round Wound) / 0.0004597653 | 0.0e+00 | E2 (E) | 21.034 = 21.034 (tak) | 21.017 | -0.082% |

#### 14. `daddario-xte1052` (XTE1052 10–52) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | XTPL010 / 0.010 / plain / 2.21639e-05 | XTPL010 / 0.010 / plain (Plain Steel) / 2.21639e-05 | 0.0e+00 | E4 (E) | 16.224 = 16.224 (tak) | 16.211 | -0.083% |
| 2 | XTPL013 / 0.013 / plain / 3.74571e-05 | XTPL013 / 0.013 / plain (Plain Steel) / 3.74571e-05 | 0.0e+00 | B3 (B) | 15.388 = 15.388 (tak) | 15.375 | -0.082% |
| 3 | XTPL017 / 0.017 / plain / 6.40538e-05 | XTPL017 / 0.017 / plain (Plain Steel) / 6.40538e-05 | 0.0e+00 | G3 (G) | 16.577 = 16.577 (tak) | 16.563 | -0.082% |
| 4 | XTNW030 / 0.030 / wound / 0.0001703363 | XTNW030 / 0.030 / wound (Round Wound) / 0.0001703363 | 0.0e+00 | D3 (D) | 24.74 = 24.74 (tak) | 24.720 | -0.080% |
| 5 | XTNW042 / 0.042 / wound / 0.0003140532 | XTNW042 / 0.042 / wound (Round Wound) / 0.0003140532 | 0.0e+00 | A2 (A) | 25.6 = 25.6 (tak) | 25.579 | -0.080% |
| 6 | XTNW052 / 0.052 / wound / 0.0004622256 | XTNW052 / 0.052 / wound (Round Wound) / 0.0004622256 | 0.0e+00 | E2 (E) | 21.146 = 21.146 (tak) | 21.129 | -0.079% |

#### 15. `daddario-nyxl1074` (NYXL1074 10–74) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW |
|---|---|---|---|
| 1 | NYS010 / 0.010 / plain / 2.21639e-05 | NYS010 / 0.010 / plain (Plain Steel) / 2.21639e-05 | 0.0e+00 |
| 2 | NYS013 / 0.013 / plain / 3.74571e-05 | NYS013 / 0.013 / plain (Plain Steel) / 3.74571e-05 | 0.0e+00 |
| 3 | NYS017 / 0.017 / plain / 6.40538e-05 | NYS017 / 0.017 / plain (Plain Steel) / 6.40538e-05 | 0.0e+00 |
| 4 | NYNW030 / 0.030 / wound / 0.0001696116 | NYNW030 / 0.030 / wound (Round Wound) / 0.0001696116 | 0.0e+00 |
| 5 | NYNW042 / 0.042 / wound / 0.0003125238 | NYNW042 / 0.042 / wound (Round Wound) / 0.0003125238 | 0.0e+00 |
| 6 | NYNW054 / 0.054 / wound / 0.0005134266 | NYNW054 / 0.054 / wound (Round Wound) / 0.0005134266 | 0.0e+00 |
| 7 | NYNW064 / 0.064 / wound / 0.0007324478 | NYNW064 / 0.064 / wound (Round Wound) / 0.0007324478 | 0.0e+00 |
| 8 | NYNW074 / 0.074 / wound / 0.0009440647 | NYNW074 / 0.074 / wound (Round Wound) / 0.0009440647 | 0.0e+00 |

Komplet nie ma `officialTensions` w aplikacji (patrz uwagi).

#### 16. `daddario-exl130` (EXL130 8–38) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | PL008 / 0.008 / plain / 1.41849e-05 | PL008 / 0.008 / plain (Plain Steel) / 1.41849e-05 | 0.0e+00 | E4 (E) | 10.383 = 10.383 (tak) | 10.375 | -0.080% |
| 2 | PL010 / 0.010 / plain / 2.21639e-05 | PL010 / 0.010 / plain (Plain Steel) / 2.21639e-05 | 0.0e+00 | B3 (B) | 9.105 = 9.105 (tak) | 9.098 | -0.079% |
| 3 | PL015 / 0.015 / plain / 4.98689e-05 | PL015 / 0.015 / plain (Plain Steel) / 4.98689e-05 | 0.0e+00 | G3 (G) | 12.906 = 12.906 (tak) | 12.895 | -0.082% |
| 4 | NW021 / 0.021 / wound / 8.24529e-05 | NW021 / 0.021 / wound (Round Wound) / 8.24529e-05 | 0.0e+00 | D3 (D) | 11.976 = 11.976 (tak) | 11.966 | -0.083% |
| 5 | NW030 / 0.030 / wound / 0.0001703363 | NW030 / 0.030 / wound (Round Wound) / 0.0001703363 | 0.0e+00 | A2 (A) | 13.885 = 13.885 (tak) | 13.874 | -0.081% |
| 6 | NW038 / 0.038 / wound / 0.0002571025 | NW038 / 0.038 / wound (Round Wound) / 0.0002571025 | 0.0e+00 | E2 (E) | 11.762 = 11.762 (tak) | 11.753 | -0.079% |

#### 17. `daddario-exl148` (EXL148 12–60) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW |
|---|---|---|---|
| 1 | PL012 / 0.012 / plain / 3.19161e-05 | PL012 / 0.012 / plain (Plain Steel) / 3.19161e-05 | 0.0e+00 |
| 2 | PL016 / 0.016 / plain / 5.67397e-05 | PL016 / 0.016 / plain (Plain Steel) / 5.67397e-05 | 0.0e+00 |
| 3 | PL020 / 0.020 / plain / 8.86557e-05 | PL020 / 0.020 / plain (Plain Steel) / 8.86557e-05 | 0.0e+00 |
| 4 | NW034 / 0.034 / wound / 0.000211295 | NW034 / 0.034 / wound (Round Wound) / 0.000211295 | 0.0e+00 |
| 5 | NW046 / 0.046 / wound / 0.0003696856 | NW046 / 0.046 / wound (Round Wound) / 0.0003696856 | 0.0e+00 |
| 6 | NW060 / 0.060 / wound / 0.000641435 | NW060 / 0.060 / wound (Round Wound) / 0.000641435 | 0.0e+00 |

Komplet nie ma `officialTensions` w aplikacji (patrz uwagi).

#### 18. `daddario-xse0942` (XSE0942 9–42) – zgodny

| str. | app: item / gauge / konstr. / UW | źródło: componentCode / gaugeIn / konstr. (etykieta) / UW | różnica UW | nuta | naciąg app = tensionChart [lb] | przeliczony [lb] | odchyłka |
|---|---|---|---|---|---|---|---|
| 1 | XSPL009 / 0.009 / plain / 1.79528e-05 | XSPL009 / 0.009 / plain (Plain Steel) / 1.79528e-05 | 0.0e+00 | E4 (E) | 13.141 = 13.141 (tak) | 13.131 | -0.080% |
| 2 | XSPL011 / 0.011 / plain / 2.68184e-05 | XSPL011 / 0.011 / plain (Plain Steel) / 2.68184e-05 | 0.0e+00 | B3 (B) | 11.017 = 11.017 (tak) | 11.008 | -0.078% |
| 3 | XSPL016 / 0.016 / plain / 5.67397e-05 | XSPL016 / 0.016 / plain (Plain Steel) / 5.67397e-05 | 0.0e+00 | G3 (G) | 14.684 = 14.684 (tak) | 14.672 | -0.081% |
| 4 | XSNW024 / 0.024 / wound / 0.0001078482 | XSNW024 / 0.024 / wound (Round Wound) / 0.0001078482 | 0.0e+00 | D3 (D) | 15.664 = 15.664 (tak) | 15.652 | -0.079% |
| 5 | XSNW032 / 0.032 / wound / 0.00018936 | XSNW032 / 0.032 / wound (Round Wound) / 0.00018936 | 0.0e+00 | A2 (A) | 15.436 = 15.436 (tak) | 15.423 | -0.082% |
| 6 | XSNW042 / 0.042 / wound / 0.0003125238 | XSNW042 / 0.042 / wound (Round Wound) / 0.0003125238 | 0.0e+00 | E2 (E) | 14.298 = 14.298 (tak) | 14.286 | -0.083% |

### Pojedyncze struny Stringjoy (5)

Źródła: `tension_catalog.json` (rmolloy@928beef), rekordy `manufacturer = Stringjoy` po `sourceId`; niezależnie CSV zmoon/stringcalc@e5b992e (`group_id` PL/N/PN + `gauge`).

| # | id w aplikacji | sourceId | gauge app / kopia | konstr. app / kopia | UW app | UW kopia rmolloy | UW CSV zmoon (id) | różnica vs rmolloy / vs CSV | werdykt |
|---|---|---|---|---|---|---|---|---|---|
| 19 | `stringjoy-nickel-074` | `nickel:.074w` | 0.074 / 0.074 | wound / wound | 0.00102422 | 0.00102422 | 0.0010242 (N074) | 0.0e+00 / 2.0e-05 | zgodny |
| 20 | `stringjoy-nickel-044` | `nickel:.044w` | 0.044 / 0.044 | wound / wound | 0.00037225 | 0.00037225 | 0.00037225 (N044) | 0.0e+00 / 0.0e+00 | zgodny |
| 21 | `stringjoy-plain-019` | `plain:.019p` | 0.019 / 0.019 | plain / plain | 8.80267e-05 | 8.80267e-05 | 8.8027e-05 (PL019) | 0.0e+00 / 3.4e-06 | zgodny |
| 22 | `stringjoy-nickel-052` | `nickel:.052w` | 0.052 / 0.052 | wound / wound | 0.00050703 | 0.00050703 | 0.00050703 (N052) | 0.0e+00 / 0.0e+00 | zgodny |
| 23 | `stringjoy-pure-038` | `pure:.038w` | 0.038 / 0.038 | wound / wound | 0.0002804 | 0.0002804 | 0.0002804 (PN038) | 0.0e+00 / 0.0e+00 | zgodny |

### Komplety Stringjoy (5)

Źródło: `string_tension_matcher/stringjoy_sets.json` (rmolloy@928beef), wpis dopasowany po `page` = `source.url` bez `sourceUrlPrefix`. Konstrukcja oczekiwana: struny 1–2 plain, 3 wound tylko gdy `woundThird = true`, 4–6 wound. Dodatkowo: dla każdej struny kompletu masa pobierana przez aplikację z `data/strings/stringjoy.json` porównana z obiema kopiami.

| # | id w aplikacji | wpis w źródle | gauge app | gaugesIn źródło | konstrukcja app | woundThird | UW strun (app = rmolloy; CSV) | werdykt |
|---|---|---|---|---|---|---|---|---|
| 24 | `stringjoy-classic-light-10-46` | `stringjoy_classic_light_10_46` | 0.010, 0.013, 0.017, 0.026, 0.036, 0.046 | 0.010, 0.013, 0.017, 0.026, 0.036, 0.046 | pppwww | false | 0.010: 2.43815e-05 = 2.43815e-05; 2.4382e-05; 0.013: 4.12119e-05 = 4.12119e-05; 4.1212e-05; 0.017: 7.04698e-05 = 7.04698e-05; 7.047e-05; 0.026: 0.00013774 = 0.00013774; 0.00013774; 0.036: 0.00024888 = 0.00024888; 0.00024888; 0.046: 0.00040108 = 0.00040108; 0.00040108 | zgodny |
| 25 | `stringjoy-husky-medium-11-52` | `stringjoy_husky_medium_11_52` | 0.011, 0.014, 0.018, 0.030, 0.040, 0.052 | 0.011, 0.014, 0.018, 0.030, 0.040, 0.052 | pppwww | false | 0.011: 2.95e-05 = 2.95e-05; 2.95e-05; 0.014: 4.77944e-05 = 4.77944e-05; 4.7794e-05; 0.018: 7.90006e-05 = 7.90006e-05; 7.9001e-05; 0.030: 0.00018104 = 0.00018104; 0.00018104; 0.040: 0.00030838 = 0.00030838; 0.00030838; 0.052: 0.00050703 = 0.00050703; 0.00050703 | zgodny |
| 26 | `stringjoy-balanced-heavy-12-56` | `stringjoy_balanced_heavy_12_56` | 0.012, 0.016, 0.020, 0.032, 0.044, 0.056 | 0.012, 0.016, 0.020, 0.032, 0.044, 0.056 | pppwww | false | 0.012: 3.51138e-05 = 3.51138e-05; 3.5114e-05; 0.016: 6.24233e-05 = 6.24233e-05; 6.2423e-05; 0.020: 9.75371e-05 = 9.75371e-05; 9.7537e-05; 0.032: 0.00020818 = 0.00020818; 0.00020818; 0.044: 0.00037225 = 0.00037225; 0.00037225; 0.056: 0.00060313 = 0.00060313; 0.00060313 | zgodny |
| 27 | `stringjoy-heavy-bottom-super-light-9-48` | `stringjoy_heavy_bottom_super_light_9_48` | 0.009, 0.012, 0.015, 0.026, 0.036, 0.048 | 0.009, 0.012, 0.015, 0.026, 0.036, 0.048 | pppwww | false | 0.009: 1.97474e-05 = 1.97474e-05; 1.9747e-05; 0.012: 3.51138e-05 = 3.51138e-05; 3.5114e-05; 0.015: 5.48612e-05 = 5.48612e-05; 5.4861e-05; 0.026: 0.00013774 = 0.00013774; 0.00013774; 0.036: 0.00024888 = 0.00024888; 0.00024888; 0.048: 0.00043738 = 0.00043738; 0.00043738 | zgodny |
| 28 | `stringjoy-balanced-medium-plus-11-5-52` | `stringjoy_balanced_medium_plus_11_5_52` | 0.0115, 0.015, 0.019, 0.030, 0.040, 0.052 | 0.0115, 0.015, 0.019, 0.030, 0.040, 0.052 | pppwww | false | 0.0115: 3.22519e-05 = 3.22519e-05; 3.2252e-05; 0.015: 5.48612e-05 = 5.48612e-05; 5.4861e-05; 0.019: 8.80267e-05 = 8.80267e-05; 8.8027e-05; 0.030: 0.00018104 = 0.00018104; 0.00018104; 0.040: 0.00030838 = 0.00030838; 0.00030838; 0.052: 0.00050703 = 0.00050703; 0.00050703 | zgodny |

## 4. Podsumowanie wyników próby

| Kategoria | Zgodny | Niezgodny | Nie da się sprawdzić |
|---|---|---|---|
| Struny D'Addario | 9 | 0 | 0 |
| Komplety D'Addario (56 strun) | 9 | 0 | 0 |
| Struny Stringjoy | 5 | 0 | 0 |
| Komplety Stringjoy (30 strun) | 5 | 0 | 0 |
| **Razem** | **28** | **0** | **0** |

Werdykt „zgodny” oznacza zgodność **z kopią na GitHubie** wskazaną w `source.via`. Względem oryginalnych stron producenta wszystkie 28 rekordów należałoby formalnie uznać za „nie da się sprawdzić” (hosty producenta zablokowane, 403).

Szczegóły liczbowe próby:
- Struny D'Addario: maks. różnica względna UW 3,2e-10 (aplikacja zaokrągla do 10 cyfr znaczących); gauge, konstrukcja i materiał zgodne we wszystkich 9; wszystkie wskazane rekordy mają `endType = Small Ball End`, `coating = null`, zgodnie z notą pliku.
- Komplety D'Addario: 56/56 strun zgodnych co do kolejności, `componentCode`, gauge, konstrukcji i UW (różnica 0). 7 z 9 kompletów ma `officialTensions`; 42/42 naciągi (lb i kg) identyczne z `tensionChart`, nuty i średnice zgodne. Przeliczone naciągi mieszczą się w przedziale −0,083% … −0,078% względem oficjalnych (kryterium 0,2% spełnione).
- Struny Stringjoy: UW identyczne z kopią rmolloy (różnica 0), z CSV zmoon maks. 2,0e-5 (zaokrąglenie CSV do 5 cyfr).
- Komplety Stringjoy: 5/5 zgodnych gauge i konstrukcji (w próbie wszystkie mają `woundThird: false`); 30/30 mas strun dostępnych w `strings/stringjoy.json` i zgodnych z obiema kopiami.

## 5. Weryfikacja dwóch twierdzeń

**(a) EXL110, NW036 i NW046 przy menzurze 25,5″ w A2/E2 – ok. 19,0 lb i 16,9 lb.** Potwierdzone.
- NW036: UW = 0,0002335926 (aplikacja, komplet EXL110 str. 5; identycznie w kopii `EXL110:5:X1AGFNP036-R`; pojedyncza struna `U1AGFNP036` 0,0002335926456), A2 = 110 Hz → T = **19,026 lb**.
- NW046: UW = 0,0003696856 (str. 6, `EXL110:6:X1AGFNP046`; pojedyncza `U1AGFNP046` 0,0003696856367), E2 = 82,407 Hz → T = **16,899 lb**.
- Dla porównania `tensionChart` podaje 19,041 lb i 16,913 lb (odchyłka −0,08%, jak w całej próbie).

**(b) Masy plain steel Stringjoy ≈ 1,100 × masy D'Addario PL tego samego gauge.** Potwierdzone, z jednym odstępstwem wartym odnotowania. Dla wszystkich 22 gauge plain Stringjoy (0,007–0,024) istnieje PL D'Addario w aplikacji (wartości identyczne z rekordami `calculator-data` kopii). Iloraz UW(Stringjoy, kopia rmolloy)/UW(D'Addario PL) mieści się w 1,0997–1,1005 dla 21 z 22 gauge; wyjątkiem jest gauge **0,0125: 1,10198** (3,81628e-05 / 3,463115e-05). Dla CSV zmoon ilorazy praktycznie te same (1,0997–1,1005; 0,0125: 1,1020). Mediana ≈ 1,1002 (obie kopie). Twierdzenie „~1,100×” jest więc prawdziwe z dokładnością ±0,2%; nie jest to dokładnie stały mnożnik.

## 6. Rozbieżności i zastrzeżenia

### 6.1 Rozbieżności w próbie
Brak. Żaden z 28 wylosowanych rekordów (ani żadna z 86 strun w wylosowanych kompletach) nie odbiega od kopii źródłowej.

### 6.2 Rozbieżność znaleziona poza próbą (przegląd uzupełniający)
Po próbie losowej uruchomiono te same porównania na **wszystkich** rekordach (179 + 83 + 70 + 25). Wynik: 355 zgodnych, **2 niezgodne**:

| Rekord | `source.record` | UW w aplikacji | UW we wskazanym rekordzie źródła | Różnica | Skąd pochodzi wartość w aplikacji |
|---|---|---|---|---|---|
| `daddario-NW059` | `U1AGFNP059` | 0,0006181663545 | 0,0005512932483 | +12,1% | z rekordów `X1AGFNP059` / `X1AGFNP059-C` (0,0006181663545) oraz komponentu kompletu EXL110-7 (0,0006181664) |
| `daddario-NW065` | `U1AGFNP065` | 0,0007490123428 | 0,0007393972262 | +1,3% | z rekordów `X1AGFNP065` / `X1AGFNP065-P` oraz komponentu kompletu EXL120-8 (0,0007490123) |

Wartości UW w aplikacji występują w kopii źródłowej, ale **pole `source.record` wskazuje inny rekord, o innej masie**. Sam konflikt jest odnotowany w `docs/import-report.json` (`conflicts`, `chosen`), ale cytowanie w rekordzie jest błędne/mylące, a źródło zawiera dwie różne masy (różnica 12% dla NW059) dla tego samego kodu produktu – nie wiadomo, która jest prawidłowa u producenta.

Ten sam przegląd potwierdził: wszystkie 70 kompletów D'Addario z `officialTensions` (429 strun) ma naciągi identyczne z `tensionChart`, a przeliczenie daje odchyłki −0,085% … −0,076%.

### 6.3 Zastrzeżenia
1. **Źródła są kopiami stron trzecich, nie stronami producenta.** Wszystkie dane pochodzą z repozytoriów GitHub `rmolloy/toolsandcalcs` (commit `928beef…`) i `zmoon/stringcalc` (commit `e5b992e…`). Hosty producenta (`embed.cartfulsolutions.com`, `tension.stringjoy.com`, `stringjoy.com`) zwróciły 403 z proxy, więc zgodność kopii z oryginałem jest niezweryfikowana. `tension_catalog.json` ma `generatedAt` 2026-08-08; nie udało się pobrać metadanych commitów (`github.com/.../commit/<sha>.patch` → 403).
2. **„Niezależność” dwóch kopii Stringjoy jest ograniczona.** CSV zmoon i katalog rmolloy zgadzają się co do mas, ale oba są wtórnymi ekstraktami tego samego kalkulatora; nie wiadomo, czy nie jeden z drugiego.
3. **Składy kompletów Stringjoy pochodzą z jednego pliku jednej osoby trzeciej** (`stringjoy_sets.json`, „as each product page printed them on the date read”, `readOn` 2026-11-19). Konstrukcja 3. struny jest wnioskowana z flagi `woundThird`, a nie z danych producenta; brak drugiego źródła.
4. **Systematyczne przesunięcie naciągów o ok. −0,08%.** Wzór z g = 386,4 in/s² daje stale ok. 0,08% mniej niż tabela D'Addario; to odpowiada użyciu przez D'Addario g ≈ 386,09 in/s² (9,80665 m/s²). Mieści się w tolerancji 0,2%, ale nie jest szumem zaokrągleń.
5. **Menzura w `officialTensions` (25,5″) to założenie aplikacji** – `tensionChart` nie podaje menzury. Dla przetestowanych kompletów założenie daje spójne wyniki; aplikacja słusznie pomija `officialTensions` np. dla NYXL1074 (z tabeli wynika menzura ≈ 28,01″) i EXL148 (strój drop C; przy 25,5″ i C4–C2 odchyłka −0,08%, czyli też spójna).
6. **Kody `MISC`.** 47 strun w 13 kompletach D'Addario (np. EHR350 – wszystkie struny half-round) ma w aplikacji `item = "MISC"`, przepisany ze źródła; to nie jest identyfikator produktu.
7. **Kody `item` strun Stringjoy są wymyślone przez aplikację** (np. `PL070` dla 0,007, `N740` dla 0,074), nie pochodzą ze źródła; CSV zmoon używa `PL007`, `N074`. Nie wpływa na obliczenia, ale może mylić.
8. W `docs/import-report.json` odnotowano pominięcie kompletu EXL150H („struny nie są uporządkowane od najcieńszej”) – poza zakresem tego audytu, nie sprawdzano.

## 7. Odtworzenie

Skrypty audytu i pobrane pliki: `/tmp/claude-0/s/347614136631/scratchpad/audit/` (`scripts/audit.py` z ziarnem jako argumentem: `python3 -I scripts/audit.py 1797115523`; `scripts/full.py` – przegląd pełny; wyniki `result.json`, `result_full.json`).
