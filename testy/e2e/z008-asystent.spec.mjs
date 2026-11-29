// Z-008: szuflada asystenta. SPEC rozdz. 6 i 7/Wspólne: chipy „Wyjaśnij pismo”, „Kiedy dostanę 800+?”, „Jak złożyć odciski palców?”,
// odpowiedź spoza zakresu (mówi, czego nie wie, proponuje karty spraw), asystent nie wywołuje Face ID ani wysyłki.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { obserwuj, bezBledow, zaladuj, h1, arkusz, zrzut, zmierzCele, zmierzPoziom, ustawTryb, stan } from './pomocnicze.mjs';

const rozmowa = (page) => page.locator('#warstwy .rozmowa');
const odpowiedzi = (page) => page.locator('#warstwy .rozmowa .asystent-dymek:not(.pisze)');

async function otworz(page) {
  await page.locator('#ekran [data-akcja=asystent]').click();
  await expect(arkusz(page)).toBeVisible();
  await expect(arkusz(page)).toHaveAccessibleName(/Asystent/);
  await expect(page.locator('#asystent-wpis')).toBeFocused();
}

async function zapytaj(page, tekst) {
  const przed = await odpowiedzi(page).count();
  await page.locator('#asystent-wpis').fill(tekst);
  await page.keyboard.press('Enter');
  await expect(odpowiedzi(page)).toHaveCount(przed + 1);
  return odpowiedzi(page).last();
}

test.describe('Szuflada asystenta', () => {
  test('pole „Znajdź sprawę lub zapytaj” otwiera szufladę: powitanie, 3 chipy, pole, mikrofon; Esc zamyka', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await otworz(page);
    await expect(rozmowa(page)).toHaveAttribute('role', 'log');
    await expect(rozmowa(page)).toContainText('Niczego nie wysyłam za Ciebie.');
    const chipy = page.locator('#warstwy [data-akcja=asystent-podpowiedz]');
    await expect(chipy).toHaveCount(3);
    await expect(chipy.first()).toHaveText('Kiedy dostanę 800+?');   // najpierw sprawa Marty
    await expect(page.locator('#warstwy [data-akcja=asystent-mikrofon]')).toHaveAccessibleName('Mów zamiast pisać');
    await zrzut(page, 'Z-008-asystent-marta.png');
    await page.locator('#warstwy [data-akcja=asystent-mikrofon]').click();
    // przy otwartym arkuszu komunikat idzie tylko do czytnika (uwagi 008, pkt 4)
    await expect(page.locator('#ogloszenie')).toContainText('tylko pytania pisane');
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#ekran [data-akcja=asystent]')).toBeFocused();
    bezBledow(z);
  });

  test('chip „Kiedy dostanę 800+?” (Marta): termin, kwota, przycisk prowadzi do wniosku bez Face ID', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await otworz(page);
    await page.locator('#warstwy [data-akcja=asystent-podpowiedz][data-arg="800"]').click();
    const odp = odpowiedzi(page).last();
    await expect(odp).toContainText(/12\slutego 2027/);
    await expect(odp).toContainText(/506,70\szł/);
    await expect(odp).toContainText('Ja niczego nie wysyłam.');
    await zrzut(page, 'Z-008-chip-800.png');
    await odp.locator('[data-akcja=asystent-idz]').click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
    await expect(page.locator('#weryfikacja .faceid')).toHaveCount(0);
    expect((await stan(page)).wniosek800).toBe('gotowy');
    bezBledow(z);
  });

  test('chip „Jak złożyć odciski palców?” (Jan): ogólna odpowiedź + „Złóż wniosek o nowy dowód”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await otworz(page);
    await expect(page.locator('#warstwy [data-akcja=asystent-podpowiedz]').first()).toHaveText('Jak złożyć odciski palców?');
    await page.locator('#warstwy [data-akcja=asystent-podpowiedz][data-arg=odciski]').click();
    const odp = odpowiedzi(page).last();
    await expect(odp).toContainText('30 dni');
    await expect(odp).toContainText(/5\sminut/);
    await expect(odp.locator('[data-akcja=asystent-idz]')).toHaveText('Złóż wniosek o nowy dowód');
    await zrzut(page, 'Z-008-chip-odciski.png');
    bezBledow(z);
  });

  test('chip „Wyjaśnij pismo” (Halina): 3 zdania, termin 10 grudnia, jedna akcja (.ics)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await otworz(page);
    await expect(page.locator('#warstwy [data-akcja=asystent-podpowiedz]').first()).toHaveText('Wyjaśnij pismo');
    await page.locator('#warstwy [data-akcja=asystent-podpowiedz][data-arg=pismo]').click();
    const odp = odpowiedzi(page).last();
    await expect(odp.locator('.wyjasnienie li')).toHaveCount(3);
    await expect(odp).toContainText(/6,00\szł/);
    await expect(odp.locator('.termin-wyjasnienia')).toContainText(/10\sgrudnia 2026/);
    await expect(odp.locator('button')).toHaveCount(1);
    await zrzut(page, 'Z-008-wyjasnij-pismo-halina.png');
    const [plik] = await Promise.all([page.waitForEvent('download'), odp.locator('[data-akcja=kalendarz-pismo]').click()]);
    const tresc = readFileSync(await plik.path(), 'utf8').replace(/\r\n /g, '');
    expect(tresc).toContain('DTSTART:20261210T080000Z');
    expect(tresc).toContain('SUMMARY:Dopłata podatku od nieruchomości: 6\\,00');
    bezBledow(z);
  });

  test('przycisk „Wyjaśnij prostym językiem” w piśmie otwiera szufladę z wyjaśnieniem', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').click();
    await expect(arkusz(page)).toBeVisible();
    await expect(odpowiedzi(page).last()).toContainText('Urząd przeliczył podatek');
    bezBledow(z);
  });

  test('pytanie spoza zakresu: „Nie wiem tego” + karty spraw osoby jako przyciski', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await otworz(page);
    const odp = await zapytaj(page, 'Jaka będzie jutro pogoda w Warszawie?');
    await expect(odp).toContainText('Nie wiem tego.');
    await expect(odp.locator('[data-akcja=asystent-idz]')).toHaveText(['Sprawdź i potwierdź']);
    await expect(page.locator('#asystent-wpis')).toBeFocused();
    await expect(page.locator('#asystent-wpis')).toHaveValue('');
    await zrzut(page, 'Z-008-poza-zakresem.png');
    bezBledow(z);
  });

  test('pytania pisane trafiają do właściwej odpowiedzi (słowa kluczowe)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await otworz(page);
    await expect(await zapytaj(page, 'chcę kupić piwo, jak pokazać wiek?')).toContainText('bez pokazywania imienia');
    await expect(await zapytaj(page, 'kto zaglądał do moich danych?')).toContainText('Prywatność');
    await expect(await zapytaj(page, 'co z moim dowodem')).toContainText('urzędzie gminy');
    bezBledow(z);
  });

  test('puste pytanie nic nie wysyła; podwójny Enter nie dubluje odpowiedzi', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await otworz(page);
    await page.keyboard.press('Enter');
    await expect(page.locator('#warstwy .moj-dymek')).toHaveCount(0);
    await page.locator('#asystent-wpis').fill('800+');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.locator('#warstwy .moj-dymek')).toHaveCount(1);
    await expect(odpowiedzi(page)).toHaveCount(2);   // powitanie + 1 odpowiedź
    bezBledow(z);
  });

  for (const prosciej of [false, true]) {
    test(`cele dotykowe i brak poziomego przewijania w szufladzie (${prosciej ? 'Prościej' : 'zwykły'})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, 'halina');
      await ustawTryb(page, prosciej);
      await otworz(page);
      await page.locator('#warstwy [data-akcja=asystent-podpowiedz][data-arg=pismo]').click();
      await expect(odpowiedzi(page)).toHaveCount(2);
      expect([...await zmierzCele(page, prosciej ? 56 : 48), ...await zmierzPoziom(page)]).toEqual([]);
      if (prosciej) await zrzut(page, 'Z-008-wyjasnienie-prosciej.png');
      bezBledow(z);
    });
  }
});
