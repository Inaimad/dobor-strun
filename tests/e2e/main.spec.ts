import { expect, test, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const LBS_KG = /\d+,\d lbs[\s\S]*\d+,\d\d kg/;

async function open(page: Page, url = '/') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await expect(page.getByRole('heading', { name: /Twoja gitara/ })).toBeVisible();
  return errors;
}

test('główny scenariusz: gitara i strój → podpowiedź → gotowy komplet → porównanie → własny komplet', async ({ page }) => {
  const errors = await open(page);

  // 1. Gitara: menzura 24,75″, strój docelowy Drop C, odczucie "Mocniej".
  const guitar = page.locator('#gitara');
  await guitar.getByLabel('Menzura', { exact: true }).selectOption('24.75');
  await expect(guitar.getByLabel('Menzura w milimetrach')).toContainText('628,7 mm');
  const target = page.locator('#cel');
  await target.getByRole('button', { name: 'Jak w gitarze' }).click();
  await expect(target.getByLabel('Menzura docelowa', { exact: true })).toHaveValue('24.75');
  await target.getByLabel('Strój docelowy', { exact: true }).selectOption({ label: 'Drop C' });
  await target.getByText('Mocniej', { exact: true }).click();

  // 2. Podpowiedź: 6 strun, każda z naciągiem w lbs i kg, najniższa na C2.
  const sug = page.locator('#podpowiedz');
  await expect(sug).toContainText('Drop C');
  const rows = sug.locator('tbody tr');
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(5)).toContainText('C2');
  for (let i = 0; i < 6; i++) await expect(rows.nth(i).locator('td[data-label="Naciąg"]')).toHaveText(LBS_KG);
  await expect(sug.locator('tfoot')).toHaveText(LBS_KG);
  // ostrzeżenia o zmianie naciągu w obu jednostkach (cięższe struny niż 10–46)
  await expect(sug.getByText(/Suma naciągu wzrośnie/)).toContainText(/lbs.*kg/);

  // 3. Gotowe komplety: uszeregowane, z odchyleniem na każdej strunie.
  const sets = page.locator('#komplety');
  const first = sets.locator('.set-card').first();
  await expect(first.locator('.dev-table tbody tr')).toHaveCount(6);
  await expect(first.locator('td[data-label="Odchylenie"]').first()).toHaveText(/lbs[\s\S]*kg[\s\S]*%/);
  await expect(sets.locator('.alert')).toContainText(/Najlepiej pasuje|Żaden gotowy komplet nie pasuje dobrze/);
  const firstName = (await first.locator('h3').textContent())!.trim();
  await first.getByRole('button', { name: 'Porównaj' }).click();

  // 4. Porównanie: 3 konfiguracje, różnice i wykres z dymkiem w obu jednostkach.
  const cmp = page.locator('#porownanie');
  await expect(cmp.locator('article.config')).toHaveCount(3);
  await expect(cmp.getByLabel('Nazwa konfiguracji C')).toHaveValue(firstName);
  await expect(cmp.locator('.diff-table tfoot td').nth(2)).toHaveText(/lbs[\s\S]*kg[\s\S]*lbs[\s\S]*kg/);
  const bar = cmp.locator('svg .bar').first();
  await bar.focus();
  await expect(cmp.locator('.tooltip')).toHaveText(/Struna 1[\s\S]*lbs \/ [\d,]+ kg/);
  await expect(cmp.locator('svg .tick-kg').first()).toContainText('kg');

  // 5. Własny komplet: grubość, budowa i własna masa jednostkowa.
  await cmp.getByRole('button', { name: '+ Własny komplet' }).click();
  const custom = cmp.locator('article.config').nth(3);
  await expect(custom.getByLabel('Nazwa konfiguracji D')).toHaveValue('Własny komplet');
  const gauge1 = custom.getByLabel('Struna 1: grubość w calach');
  await gauge1.fill('11');
  await gauge1.press('Enter');
  await expect(gauge1).toHaveValue('.011');
  const row1 = custom.locator('.strings-table tbody tr').first();
  await expect(row1).toContainText('producent');
  // owijana trzecia struna .020
  await custom.getByLabel('Struna 3: grubość w calach').fill('.020');
  await custom.getByLabel('Struna 3: grubość w calach').press('Enter');
  await custom.getByLabel(/Struna 3: budowa/).selectOption({ label: "owijana · D'Addario NW (nikl. stal)" });
  await expect(custom.locator('.strings-table tbody tr').nth(2)).toContainText('producent');
  // grubość spoza katalogu → szacunek
  await custom.getByLabel('Struna 5: grubość w calach').fill('47');
  await custom.getByLabel('Struna 5: grubość w calach').press('Enter');
  await expect(custom.locator('.strings-table tbody tr').nth(4)).toContainText('szacunek');
  // własna masa
  const uw = custom.getByLabel('Struna 1: własna masa jednostkowa w lb/cal (opcjonalnie)');
  await uw.fill('0,00003');
  await uw.press('Enter');
  await expect(row1).toContainText('własna');
  await expect(row1.locator('td[data-label="Naciąg"]')).toHaveText(LBS_KG);
  await expect(cmp.locator('.legend li')).toHaveCount(4);

  expect(errors).toEqual([]);
});

test('tryb „zachowaj to, co lubię”: ten sam naciąg w nowej konfiguracji', async ({ page }) => {
  await open(page);
  await page.locator('#cel').getByText('Zachowaj to, co lubię').click();
  // ta sama menzura i strój → odchylenie 0
  const sug = page.locator('#podpowiedz');
  await expect(sug.locator('td[data-label="Propozycja"]').first()).toContainText('.010');
  await expect(sug.locator('td[data-label="Odchylenie"]').first()).toContainText('±0,0%');
  // krótsza menzura i strój D standard → grubsza najgrubsza struna
  await page.locator('#cel').getByLabel('Menzura docelowa', { exact: true }).selectOption('24.75');
  await page.locator('#cel').getByLabel('Strój docelowy', { exact: true }).selectOption({ label: 'D standard' });
  const low = sug.locator('td[data-label="Propozycja"]').nth(5);
  await expect(low).not.toContainText('.046');
  const g = Number(((await low.locator('strong').textContent()) ?? '').replace('.', '0.'));
  expect(g).toBeGreaterThan(0.046);
});

test('7 i 8 strun, własny strój nutami', async ({ page }) => {
  await open(page);
  const guitar = page.locator('#gitara');
  await guitar.getByText('8', { exact: true }).click();
  await expect(page.locator('#podpowiedz tbody tr')).toHaveCount(8);
  await expect(guitar.getByLabel('Menzura', { exact: true })).toHaveValue('26.5');
  await guitar.getByText('7', { exact: true }).click();
  await expect(page.locator('#podpowiedz tbody tr')).toHaveCount(7);
  // własny strój: 7. struna na A1
  const target = page.locator('#cel');
  await target.getByRole('button', { name: 'Edytuj nuty' }).click();
  await target.getByLabel('Struna 7: nuta').selectOption({ label: 'A' });
  await expect(target.getByLabel('Strój docelowy', { exact: true })).toHaveValue('7-drop-a');
  await expect(page.locator('#podpowiedz tbody tr').nth(6)).toContainText('A1');
});

test('profile: zapis, odczyt po przeładowaniu, eksport i import', async ({ page }) => {
  await open(page);
  await page.locator('#gitara').getByLabel('Nazwa').fill('Strat test');
  await page.locator('#profile').getByRole('button', { name: /Zapisz/ }).click();
  await expect(page.locator('#profile .profiles li')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#profile .profiles li')).toContainText('Strat test');

  const download = page.waitForEvent('download');
  await page.locator('#profile').getByRole('button', { name: 'Eksportuj JSON' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('moje-gitary.json');

  await page.locator('#profile').getByRole('button', { name: 'Wklej JSON' }).click();
  const json = JSON.stringify([{ name: 'Baryton', scale: 27, count: 6, tuning: [59, 54, 50, 45, 40, 35], strings: [0.013, 0.017, 0.026, 0.036, 0.046, 0.062].map((g, i) => ({ gauge: g, construction: i < 2 ? 'plain' : 'wound', family: i < 2 ? 'daddario:plain-steel' : 'daddario:nps-round' })), a4: 440 }]);
  await page.getByLabel('JSON z profilami').fill(json);
  await page.locator('#profile').getByRole('button', { name: 'Importuj', exact: true }).click();
  await expect(page.locator('#profile .profiles li')).toHaveCount(2);
  await page.locator('#profile .profiles li', { hasText: 'Baryton' }).getByRole('button', { name: 'Wczytaj' }).click();
  await expect(page.locator('#gitara').getByLabel('Menzura', { exact: true })).toHaveValue('27');
  await expect(page.locator('#gitara').getByLabel('Strój', { exact: true })).toHaveValue('b-std');
});

test('link do udostępnienia odtwarza konfigurację', async ({ page, browser }) => {
  await open(page);
  await page.locator('#cel').getByLabel('Strój docelowy', { exact: true }).selectOption({ label: 'Drop B' });
  await page.locator('#cel').getByText('Lżej', { exact: true }).click();
  await page.getByRole('button', { name: 'Udostępnij link' }).click();
  await expect(page).toHaveURL(/#s=/);
  const url = page.url();
  const other = await browser.newPage();
  await other.goto(url);
  await expect(other.locator('#cel').getByLabel('Strój docelowy', { exact: true })).toHaveValue('drop-b');
  await expect(other.locator('#cel .segmented.feel label.on')).toHaveText('Lżej');
  await other.close();
});

test('działa bez localStorage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Access denied', 'SecurityError');
      },
    });
  });
  const errors = await open(page);
  await expect(page.locator('#profile')).toContainText('localStorage) jest niedostępna');
  await page.locator('#profile').getByRole('button', { name: /Zapisz/ }).click();
  await expect(page.locator('#profile .profiles li')).toHaveCount(1);
  await expect(page.locator('#podpowiedz tbody tr')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('obsługa klawiaturą: przejście do treści i wybór odczucia', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile, 'klawiatura na komputerze');
  test.skip(browserName === 'webkit', 'Safari domyślnie nie przenosi fokusu Tabem na linki');
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Przejdź do treści' })).toBeFocused();
  const heavy = page.locator('#cel').getByRole('radio', { name: 'Mocniej' });
  await heavy.focus();
  await page.keyboard.press('Space');
  await expect(heavy).toBeChecked();
});

test('samodzielny plik otwarty z dysku (file://) działa offline', async ({ page, context }) => {
  await context.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  const errors = await open(page, pathToFileURL(resolve('dist/index.html')).href);
  await expect(page.locator('#podpowiedz tbody tr')).toHaveCount(6);
  await expect(page.locator('#komplety .set-card').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('ciemny motyw przełączany ręcznie', async ({ page }) => {
  await open(page);
  await page.getByLabel('Motyw').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(18, 19, 22)');
});
