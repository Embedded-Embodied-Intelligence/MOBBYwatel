// Z-006: przepływ 3, dziennik dostępu + kod 18+ (Kacper). SPEC 7/P3, AUDYT B2 ekrany 3.1–3.3.
import { test, expect } from '@playwright/test';
import {
  obserwuj, bezBledow, zaladuj, h1, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, wybierzOsobe, ZASTEPCZY
} from './pomocnicze.mjs';

const wpis = (page, id) => page.locator(`#ekran .wpis-dziennika:has([data-arg=${id}])`);

async function doDziennika(page) {
  await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Zobacz, kto sprawdzał' }).click();
  await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
  await expect(h1(page)).toBeFocused();
}

test.describe('P3 / 3.1: dziennik dostępu', () => {
  test('3 wpisy z AUDYT, filtry Wszystkie / Urzędy i rejestry / Zastrzeżenie PESEL, rozwijane szczegóły', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await doDziennika(page);
    const filtry = page.locator('#ekran [data-akcja=filtr-dziennika]');
    await expect(filtry).toHaveText([/Wszystkie\W*3/, /Urzędy i\srejestry\W*2/, /Zastrzeżenie PESEL\W*1/]);
    await expect(filtry.first()).toHaveAttribute('aria-pressed', 'true');
    const wpisy = page.locator('#ekran .wpis-dziennika');
    await expect(wpisy).toHaveCount(3);
    await expect(wpisy.locator('b')).toHaveText(['Urząd Miejski w Gdańsku', 'Ubezpieczenia Bałtyckie S.A.', 'Bank Pomorski S.A.']);
    await expect(wpisy.nth(0)).toContainText('24.11.2026, 11:08');
    await expect(wpisy.nth(0)).toContainText('Obsługa Twojego wniosku o Kartę Mieszkańca');
    await expect(wpisy.nth(1)).toContainText('14.11.2026, 16:42');
    await expect(wpisy.nth(2)).toContainText('02.11.2026, 09:15');
    await zrzut(page, 'Z-006-3-1-dziennik.png');

    // szczegóły: instytucja, rejestr, zakres, cel, data
    const naglowek = page.locator('[data-akcja=rozwin-wpis][data-arg=gdansk]');
    await expect(naglowek).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#wpis-gdansk')).toBeHidden();
    await naglowek.click();
    await expect(naglowek).toHaveAttribute('aria-expanded', 'true');
    await expect(naglowek).toBeFocused();
    const sz = page.locator('#wpis-gdansk');
    await expect(sz).toBeVisible();
    for (const t of ['Wydział Spraw Obywatelskich', 'Rejestr PESEL', 'imię, nazwisko, adres zameldowania', 'Kartę Mieszkańca', '24.11.2026, 11:08']) {
      await expect(sz).toContainText(t);
    }
    await expect(sz.locator('[data-akcja=zglos-wpis]')).toHaveText(/Nie rozpoznaję tego sprawdzenia — zgłoś/);
    await zrzut(page, 'Z-006-3-1-szczegoly.png');
    await page.keyboard.press('Enter');
    await expect(naglowek).toHaveAttribute('aria-expanded', 'false');

    // filtry
    await filtry.nth(1).click();
    await expect(filtry.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(wpisy).toHaveCount(2);
    await filtry.nth(2).click();
    await expect(wpisy).toHaveCount(1);
    await expect(wpisy.first()).toContainText('Bank Pomorski S.A.');
    await expect(wpisy.first()).toContainText('Rejestr zastrzeżeń numerów PESEL');
    await expect(filtry.nth(2)).toBeFocused();
    await zrzut(page, 'Z-006-3-1-filtr-pesel.png');
    await filtry.nth(0).click();
    await expect(wpisy).toHaveCount(3);
    bezBledow(z);
  });

  test('zgłoszenie do UODO: potwierdzenie → biometria → sukces z numerem UODO/2026/11842 → wpis „Zgłoszone”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await doDziennika(page);
    await page.locator('[data-akcja=rozwin-wpis][data-arg=bank]').click();
    await page.locator('#wpis-bank [data-akcja=zglos-wpis]').click();
    await expect(h1(page)).toHaveText('Zgłoś sprawdzenie do UODO');
    const p = page.locator('.potwierdzenie');
    await expect(p.locator('h3')).toHaveText(['Odbiorca', 'Jak wyślemy', 'Jakie dane przekażemy', 'Co się stanie potem']);
    await expect(p).toContainText('Urząd Ochrony Danych Osobowych (UODO)');
    await expect(p).toContainText('Bank Pomorski S.A., 02.11.2026, 09:15');
    await zrzut(page, 'Z-006-3-1-zgloszenie.png');
    await page.locator('[data-akcja=wyslij-uodo][data-arg="bank|biometria"]').click();
    await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();
    await expect(ekran(page)).toContainText('UODO sprawdzi, czy ta instytucja miała prawo zajrzeć do Twoich danych.');
    await expect(ekran(page)).toContainText('UODO/2026/11842');
    await zrzut(page, 'Z-006-3-1-zgloszenie-sukces.png');

    await page.locator('#ekran .przycisk.glowny', { hasText: 'Wróć do listy sprawdzeń' }).click();
    await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
    await expect(wpis(page, 'bank')).toContainText('Zgłoszone');
    await expect(page.locator('#wpis-bank')).toContainText('UODO/2026/11842');
    await expect(page.locator('#wpis-bank [data-akcja=zglos-wpis]')).toHaveCount(0);
    await expect(wpis(page, 'gdansk')).not.toContainText('Zgłoszone');
    await zrzut(page, 'Z-006-3-1-zgloszone.png');

    // sprawa w zakładce Sprawy, stan po przeładowaniu
    await idzZakladka(page, 'sprawy');
    await expect(ekran(page)).toContainText('Zgłoszenie do UODO: Bank Pomorski S.A.');
    await page.reload();
    expect((await stan(page)).zgloszeniaUODO).toEqual([expect.objectContaining({ wpis: 'bank', nr: 'UODO/2026/11842' })]);
    bezBledow(z);
  });

  test('stan pusty u osoby bez wpisów (Jan)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await idzZakladka(page, 'prywatnosc');
    await page.locator('#ekran [data-akcja=start-dziennik]').click();
    await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
    await expect(ekran(page)).toContainText('W ciągu ostatnich 90 dni żadna instytucja nie sprawdzała Twoich danych.');
    await expect(page.locator('[data-akcja=filtr-dziennika]')).toHaveCount(0);
    bezBledow(z);
  });
});

test.describe('P3 / 3.2–3.3: potwierdzenie wieku 18+', () => {
  test('bloki „Przekażesz wyłącznie” / „Zostaje ukryte” → biometria → kod z odliczaniem 60 s → wygaśnięcie → nowy kod', async ({ page }) => {
    await page.clock.install();
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await idzZakladka(page, 'prywatnosc');
    await page.locator('#ekran [data-akcja=start-18plus]').click();
    await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
    await expect(page.locator('.blok-ujawnienia.przekazesz')).toContainText('Przekażesz wyłącznie');
    await expect(page.locator('.blok-ujawnienia.przekazesz')).toContainText('Potwierdzenie „Ukończone 18 lat”');
    const ukryte = page.locator('.blok-ujawnienia.ukryte');
    await expect(ukryte).toContainText('Zostaje ukryte');
    for (const t of ['Imię i nazwisko', 'Numer PESEL', 'Dokładna data urodzenia', 'Zdjęcie', 'Adres']) await expect(ukryte).toContainText(t);
    await zrzut(page, 'Z-006-3-2-wiek18.png', { czekaj: 0 });

    await page.locator('[data-akcja=pokaz-kod-18]').click();
    await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
    await page.clock.runFor(1500);
    await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+');
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('.kod18 .kod-qr')).toBeVisible();
    await expect(page.locator('.pieczec')).toHaveText(/Tylko wiek 18\+/);
    await expect(page.locator('.kod18-czas')).toHaveText('1:00');
    await zrzut(page, 'Z-006-3-3-kod.png', { czekaj: 0 });

    // kod nie zawiera i nie pokazuje imienia, PESEL ani daty urodzenia
    const tekst = await page.locator('#ekran').innerText();
    const svg = await page.locator('.kod18 .kod-qr').evaluate((el) => el.outerHTML);
    for (const t of ['Kacper', 'Zieliński', '06260562719', '05.06.2006', '2006']) {
      expect(tekst).not.toContain(t);
      expect(svg).not.toContain(t);
    }

    await page.clock.runFor(6000);
    await expect(page.locator('.kod18-czas')).toHaveText('0:54');
    await page.clock.runFor(55000);
    await expect(page.locator('.kod18-wygasl')).toHaveText(/Kod wygasł ze względów bezpieczeństwa\./);
    await expect(page.locator('.kod18')).toHaveClass(/wygasl/);
    expect(await page.locator('.kod18-obraz').evaluate((el) => getComputedStyle(el).filter)).toContain('blur');
    await zrzut(page, 'Z-006-3-3-kod-wygasl.png', { czekaj: 0 });

    await page.locator('[data-akcja=nowy-kod-18]').click();
    await page.clock.runFor(1500);
    await expect(page.locator('.kod18-czas')).toHaveText('1:00');
    await expect(page.locator('.kod18')).not.toHaveClass(/wygasl/);

    await page.locator('[data-akcja=ukryj-kod-18]').click();
    await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
    bezBledow(z);
  });
});

test.describe('P3: ścieżka pokazu i dostępność', () => {
  test('Prywatność → oba wejścia bez ekranu zastępczego', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await idzZakladka(page, 'prywatnosc');
    await page.locator('#ekran [data-akcja=start-dziennik]').click();
    await expect(h1(page)).not.toHaveText(ZASTEPCZY);
    await idzZakladka(page, 'prywatnosc');
    await page.locator('#ekran [data-akcja=start-18plus]').click();
    await expect(h1(page)).not.toHaveText(ZASTEPCZY);
    bezBledow(z);
  });

  for (const prosciej of [false, true]) {
    test(`cele dotykowe i brak poziomego przewijania (${prosciej ? 'Prościej' : 'zwykły'})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, 'kacper');
      await ustawTryb(page, prosciej);
      const min = prosciej ? 56 : 48;
      const bledy = [];
      await doDziennika(page);
      for (const id of ['gdansk', 'ubezpieczyciel', 'bank']) await page.locator(`[data-akcja=rozwin-wpis][data-arg=${id}]`).click();
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      if (prosciej) {
        await page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));
        await zrzutCalegoEkranu(page, 'Z-006-dziennik-prosciej.png');
      }
      await idzZakladka(page, 'prywatnosc');
      await page.locator('#ekran [data-akcja=start-18plus]').click();
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      await page.locator('[data-akcja=pokaz-kod-18]').click();
      await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      expect(bledy).toEqual([]);
      bezBledow(z);
    });
  }

  test('inne osoby nie widzą zgłoszeń Kacpra', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await doDziennika(page);
    await page.locator('[data-akcja=rozwin-wpis][data-arg=gdansk]').click();
    await page.locator('#wpis-gdansk [data-akcja=zglos-wpis]').click();
    await page.locator('[data-akcja=wyslij-uodo][data-arg="gdansk|biometria"]').click();
    await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
    await wybierzOsobe(page, 'marta');
    await idzZakladka(page, 'sprawy');
    await expect(ekran(page)).not.toContainText('UODO');
    bezBledow(z);
  });
});
