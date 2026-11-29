// Z-004: przepływ 1, proaktywne 800+ (Marta). SPEC 7/P1, AUDYT B2 ekrany 1.1–1.4.
import { test, expect } from '@playwright/test';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, wybierzOsobe, ZASTEPCZY, ZRZUTY
} from './pomocnicze.mjs';

const POPRAWNY_IBAN = 'PL62 1140 2004 0000 3702 1234 5678';
const karta800 = (page) => page.locator('#ekran .karta-sprawy', { hasText: '800+ dla Zofii' });

async function doWniosku(page) {
  await karta800(page).locator('.przycisk.glowny', { hasText: 'Sprawdź i potwierdź' }).click();
  await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
  await expect(h1(page)).toBeFocused();
}

async function doPotwierdzenia(page) {
  await doWniosku(page);
  await page.locator('label.kafelek-wyboru').click();
  await page.locator('[data-akcja=do-potwierdzenia-800]').click();
  await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');
}

async function wyslijBiometria(page) {
  await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
  await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
  await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', true);
  await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
  await expect(page.locator('#weryfikacja .faceid')).toHaveCount(0);
  await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', false);
}

test.describe('P1 / 1.1: karta na Start', () => {
  test('pierwsza karta: „800+ dla Zofii — gotowe do wysłania”, 76 dni, 12.02.2027, jeden główny przycisk', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const pierwsza = page.locator('#ekran .karta-sprawy').first();
    await expect(pierwsza.locator('h3')).toHaveText('800+ dla Zofii — gotowe do wysłania');
    await expect(pierwsza).toContainText(/76\sdni/);
    await expect(pierwsza).toContainText('12.02.2027');
    await expect(pierwsza.locator('.przycisk.glowny')).toHaveCount(1);
    await expect(pierwsza.locator('.link')).toHaveText('Nie chcę składać wniosku teraz');
    await zrzut(page, 'Z-004-1-1-start-marta.png');
    bezBledow(z);
  });

  test('„Nie chcę składać wniosku teraz” ukrywa kartę i pozwala ją przywrócić (także po przeładowaniu)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await karta800(page).locator('.link').click();
    await expect(arkusz(page)).toBeVisible();
    await expect(arkusz(page)).toContainText('12 lutego 2027');
    await zrzut(page, 'Z-004-1-1-ukryj-arkusz.png');
    // „Zostaw sprawę” nic nie zmienia
    await page.locator('#warstwy [data-akcja=zamknij-arkusz]', { hasText: 'Zostaw sprawę' }).click();
    await expect(karta800(page)).toHaveCount(1);
    await karta800(page).locator('.link').click();
    await page.locator('#warstwy [data-akcja=ukryj-800-tak]').click();
    await expect(karta800(page)).toHaveCount(0);
    const przywroc = page.locator('#ekran [data-akcja=przywroc-800]');
    await expect(przywroc).toBeVisible();
    await expect(przywroc).toBeFocused();
    await expect(page.locator('#ekran')).not.toContainText('Wszystkie Twoje sprawy są załatwione');
    await expect(page.locator('#komunikat')).toContainText('Ukryliśmy sprawę 800+ dla Zofii');
    await zrzut(page, 'Z-004-1-1-ukryta.png');
    await page.reload();
    await expect(page.locator('#ekran [data-akcja=przywroc-800]')).toBeVisible();
    await page.locator('#ekran [data-akcja=przywroc-800]').click();
    await expect(karta800(page)).toHaveCount(1);
    await expect(page.locator('#ekran [data-akcja=start-800]')).toBeFocused();
    await expect(page.locator('#ekran [data-akcja=przywroc-800]')).toHaveCount(0);
    bezBledow(z);
  });
});

test.describe('P1 / 1.2: gotowy wniosek', () => {
  test('dane Zofii i Marty tylko do odczytu, link „Zgłoś błąd w danych”, kwoty, konto', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doWniosku(page);
    const e = ekran(page);
    await expect(e.locator('input:not([type=checkbox])')).toHaveCount(0);
    await expect(e).toContainText('Zofia Kowalczyk');
    await expect(e).toContainText('26311230521');
    await expect(e).toContainText('Marta Kowalczyk');
    await expect(e).toContainText('91041241824');
    await expect(e.locator('[data-akcja=zglos-blad-danych]')).toHaveCount(2);
    await expect(e.locator('.kwota-duza')).toHaveText(/^506,70\szł$/);
    await expect(e).toContainText(/800,00\szł co miesiąc do 31\smaja 2027/);
    await expect(e).toContainText(/20\sgrudnia 2026/);
    await expect(e.locator('.konto-numer')).toHaveText(/PL\s77\s1020\s••••\s••••\s••••\s5678/);
    await expect(e.locator('#oswiadczenie-800')).not.toBeChecked();
    await zrzut(page, 'Z-004-1-2-wniosek.png');
    await zrzutCalegoEkranu(page, 'Z-004-1-2-wniosek-calosc.png');

    await e.locator('[data-akcja=zglos-blad-danych][data-arg=dziecko]').click();
    await expect(arkusz(page)).toContainText('Urzędzie Stanu Cywilnego');
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    bezBledow(z);
  });

  test('brak oświadczenia: komunikat błędu, fokus na polu, aria-invalid; po zaznaczeniu błąd znika', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doWniosku(page);
    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
    const pole = page.locator('#oswiadczenie-800');
    await expect(page.locator('#oswiadczenie-800-blad')).toHaveText(/Zaznacz potwierdzenie opieki nad dzieckiem, aby wysłać wniosek\./);
    await expect(pole).toHaveAttribute('aria-invalid', 'true');
    await expect(pole).toBeFocused();
    await zrzut(page, 'Z-004-1-2-blad-oswiadczenia.png');
    await page.keyboard.press('Space');
    await expect(pole).toBeChecked();
    await expect(page.locator('#oswiadczenie-800-blad')).toHaveCount(0);
    await expect(pole).toBeFocused();
    bezBledow(z);
  });

  test('zmiana konta: walidacja 26 cyfr i sumy kontrolnej, zapis nowego konta', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doWniosku(page);
    await page.locator('[data-akcja=zmien-konto-800]').click();
    const pole = page.locator('#konto-800');
    await expect(pole).toBeFocused();

    await pole.fill('1234 5678');
    await page.locator('.edycja-konta [type=submit]').click();
    await expect(page.locator('#konto-800-blad')).toHaveText(/Ten numer konta jest niepełny\. Wpisz wszystkie 26\scyfr\./);
    await expect(pole).toHaveAttribute('aria-invalid', 'true');
    await expect(pole).toHaveValue('1234 5678');
    await expect(pole).toBeFocused();
    await zrzut(page, 'Z-004-1-2-blad-konta.png');

    await pole.fill('62114020040000370212345679');
    await page.locator('.edycja-konta [type=submit]').click();
    await expect(page.locator('#konto-800-blad')).toContainText('błąd');

    await pole.fill('62 1140 2004 0000 3702 1234 5678 9');
    await page.locator('.edycja-konta [type=submit]').click();
    await expect(page.locator('#konto-800-blad')).toContainText('za dużo cyfr');

    // nie można przejść dalej z otwartą edycją konta
    await page.locator('label.kafelek-wyboru').click();
    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
    await expect(pole).toBeFocused();

    await pole.fill(POPRAWNY_IBAN);
    await page.locator('.edycja-konta [type=submit]').click();
    await expect(page.locator('#konto-800')).toHaveCount(0);
    await expect(page.locator('.konto-numer')).toHaveText(/PL\s62\s1140\s••••\s••••\s••••\s5678/);
    await expect(page.locator('[data-akcja=zmien-konto-800]')).toBeFocused();
    expect((await stan(page)).konto800).toBe('PL62114020040000370212345678');

    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');
    await expect(page.locator('.potwierdzenie')).toContainText('5678');
    bezBledow(z);
  });

  test('dwa błędy naraz (konto w edycji + brak oświadczenia): oba widoczne, fokus na pierwszym', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doWniosku(page);
    await page.locator('[data-akcja=zmien-konto-800]').click();
    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    await expect(page.locator('#konto-800-blad')).toBeVisible();
    await expect(page.locator('#oswiadczenie-800-blad')).toBeVisible();
    await expect(page.locator('#konto-800')).toBeFocused();
    bezBledow(z);
  });

  test('„Anuluj” zamyka edycję konta bez zmian', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doWniosku(page);
    await page.locator('[data-akcja=zmien-konto-800]').click();
    await page.locator('#konto-800').fill('123');
    await page.locator('[data-akcja=anuluj-konto-800]').click();
    await expect(page.locator('.konto-numer')).toHaveText(/PL\s77\s1020/);
    await expect(page.locator('[data-akcja=zmien-konto-800]')).toBeFocused();
    bezBledow(z);
  });
});

test.describe('P1 / 1.3–1.4: potwierdzenie, biometria, sukces', () => {
  test('blok Odbiorca / Jak wyślemy / Jakie dane przekażemy / Co się stanie potem; biometria; sukces z osią czasu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doPotwierdzenia(page);
    const p = page.locator('.potwierdzenie');
    await expect(p.locator('h3')).toHaveText(['Odbiorca', 'Jak wyślemy', 'Jakie dane przekażemy', 'Co się stanie potem']);
    await expect(p).toContainText('Zakład Ubezpieczeń Społecznych (ZUS)');
    await expect(p).toContainText('PESEL Zofii');
    await expect(p).toContainText(/506,70\szł/);
    await expect(page.locator('[data-akcja=wyslij-800][data-arg=biometria]')).toHaveText(/Potwierdź biometrią\si\swyślij/);
    await expect(page.locator('[data-akcja=wyslij-800][data-arg=pin]')).toHaveText('Użyj kodu PIN');
    await zrzut(page, 'Z-004-1-3-potwierdzenie.png');
    await zrzutCalegoEkranu(page, 'Z-004-1-3-potwierdzenie-calosc.png');

    await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
    await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
    await page.screenshot({ path: `${ZRZUTY}Z-004-1-3-faceid.png` });
    await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();

    await expect(ekran(page)).toContainText('ZUS/SW/2026/084921');
    const etapy = page.locator('.os-czasu > li');
    await expect(etapy).toHaveCount(4);
    await expect(etapy.locator('h3')).toHaveText([/Wniosek wysłany/, /ZUS sprawdza wniosek/, /Informacja\so\sprzyznaniu/, /Pierwszy przelew, 506,70\szł/]);
    await expect(etapy.nth(0)).toContainText('Gotowe');
    await expect(etapy.nth(0)).toContainText(/28\.11\.2026, 10:1\d/);
    await expect(etapy.nth(1)).toContainText('Trwa');
    await expect(etapy.nth(2)).toContainText('Czeka');
    await expect(etapy.nth(3)).toContainText(/20\sgrudnia 2026/);
    await zrzut(page, 'Z-004-1-4-sukces.png');
    await zrzutCalegoEkranu(page, 'Z-004-1-4-sukces-calosc.png');

    // Wróć nie prowadzi z powrotem do formularza
    await page.locator('#ekran button.wstecz').click();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');

    // karta na Start: status „ZUS sprawdza wniosek” (D-18)
    await expect(karta800(page)).toContainText('ZUS sprawdza wniosek');
    await expect(karta800(page).locator('.przycisk.glowny')).toHaveText('Zobacz postęp sprawy');
    await expect(karta800(page).locator('.link')).toHaveCount(0);
    await zrzut(page, 'Z-004-1-4-start-po.png');

    // sprawa w zakładce Sprawy
    await idzZakladka(page, 'sprawy');
    const wiersz = page.locator('#ekran [data-akcja=otworz-sprawe][data-arg="800plus"]');
    await expect(wiersz).toContainText('800+ dla Zofii');
    await expect(wiersz).toContainText('ZUS sprawdza wniosek');
    await zrzut(page, 'Z-004-1-4-sprawy.png');
    await wiersz.click();
    await expect(h1(page)).toHaveText('800+ dla Zofii');
    await expect(page.locator('.os-czasu > li')).toHaveCount(4);
    await expect(ekran(page)).toContainText('ZUS/SW/2026/084921');
    await zrzut(page, 'Z-004-sprawa-szczegoly.png');

    // z karty na Start do szczegółów sprawy (zakładka Sprawy)
    await idzZakladka(page, 'start');
    await karta800(page).locator('.przycisk.glowny').click();
    await expect(h1(page)).toHaveText('800+ dla Zofii');
    await expect(page.locator('#nawigacja [data-arg=sprawy]')).toHaveAttribute('aria-current', 'page');

    const s = await stan(page);
    expect(s.wniosek800).toBe('wyslany');
    expect(s.sprawy.map((x) => x.id)).toEqual(['800plus']);
    bezBledow(z);
  });

  test('kod PIN: walidacja i wysyłka', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doPotwierdzenia(page);
    await page.locator('[data-akcja=wyslij-800][data-arg=pin]').click();
    await expect(arkusz(page)).toBeVisible();
    await page.locator('#pin').fill('12');
    await page.locator('#warstwy [type=submit]').click();
    await expect(page.locator('#pin-blad')).toContainText('od 4 do 8 cyfr');
    await expect(page.locator('#pin')).toBeFocused();
    await zrzut(page, 'Z-004-1-3-pin-blad.png');
    await page.locator('#pin').fill('2468');
    await page.keyboard.press('Enter');
    await expect(arkusz(page)).toHaveCount(0);
    await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS');
    bezBledow(z);
  });

  test('stan błędu z Panelu pokazu: „System ZUS chwilowo nie odpowiada”, potem ponowna próba się udaje', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    const przelacznik = page.locator('#warstwy [data-akcja=demo-blad-zus]');
    await expect(przelacznik).toHaveAttribute('aria-pressed', 'false');
    await przelacznik.click();
    await expect(przelacznik).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await doPotwierdzenia(page);
    await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
    await expect(page.locator('.blad-blok')).toContainText('System ZUS chwilowo nie odpowiada.', { timeout: 4000 });
    await expect(page.locator('.blad-blok')).toContainText('Twoje dane zostają na tym ekranie.');
    await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');
    await expect(page.locator('[data-akcja=wyslij-800][data-arg=biometria]')).toHaveText(/Spróbuj ponownie/);
    expect((await stan(page)).wniosek800).toBe('gotowy');
    await zrzut(page, 'Z-004-1-3-blad-zus.png');
    await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
    await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
    bezBledow(z);
  });

  test('reset pokazu przywraca kartę „gotowe do wysłania”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doPotwierdzenia(page);
    await wyslijBiometria(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await expect(karta800(page).locator('h3')).toHaveText('800+ dla Zofii — gotowe do wysłania');
    await idzZakladka(page, 'sprawy');
    await expect(ekran(page)).toContainText('Nie masz jeszcze spraw w toku.');
    bezBledow(z);
  });

  test('ścieżka pokazu nie trafia na ekran zastępczy; inne osoby nie widzą sprawy Marty', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doPotwierdzenia(page);
    await wyslijBiometria(page);
    await expect(h1(page)).not.toHaveText(ZASTEPCZY);
    await wybierzOsobe(page, 'jan');
    await idzZakladka(page, 'sprawy');
    await expect(ekran(page)).not.toContainText('800+');
    bezBledow(z);
  });
});

test.describe('P1: dostępność i układ', () => {
  for (const prosciej of [false, true]) {
    test(`cele dotykowe i brak poziomego przewijania na ekranach 1.2–1.4 (${prosciej ? 'Prościej' : 'zwykły'})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      const min = prosciej ? 56 : 48;
      const bledy = [];
      await doWniosku(page);
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      await page.locator('[data-akcja=zmien-konto-800]').click();
      bledy.push(...await zmierzCele(page, min));
      await page.locator('[data-akcja=anuluj-konto-800]').click();
      await page.locator('label.kafelek-wyboru').click();
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      if (prosciej) {
        await page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));
        await zrzut(page, 'Z-004-1-3-potwierdzenie-prosciej.png');
      }
      await wyslijBiometria(page);
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      expect(bledy).toEqual([]);
      bezBledow(z);
    });
  }
});
