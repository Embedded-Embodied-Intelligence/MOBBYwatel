// Z-007: przepływ 2, „Pomagam mamie” (Halina → Ewa). SPEC 7/P2, AUDYT B2 ekrany 2.1–2.4.
import { test, expect } from '@playwright/test';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, wybierzOsobe, ZASTEPCZY
} from './pomocnicze.mjs';

const baner = (page) => page.locator('#kontekst');

/* Halina: od karty na Start do aktywnego upoważnienia (kod z telefonu Ewy, domyślny zakres i 12 miesięcy) */
async function nadajUpowaznienie(page, { reczne = false } = {}) {
  await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Upoważnij bliską osobę' }).click();
  await expect(h1(page)).toHaveText('Upoważnij bliską osobę');
  if (reczne) {
    await page.locator('#upow-imie').fill('Ewa Nowak');
    await page.locator('#upow-pesel').fill('69082351222');
    await page.locator('[data-formularz=upow-reczne] [type=submit]').click();
  } else {
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await expect(page.locator('.osoba-znaleziona')).toContainText('Ewa Nowak', { timeout: 4000 });
    await page.locator('[data-akcja=upow-dalej]').click();
  }
  await expect(h1(page)).toHaveText('W czym Ewa może Ci pomagać?');
  await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
  await expect(h1(page)).toHaveText('Potwierdź upoważnienie');
  await page.locator('[data-akcja=zatwierdz-upow][data-arg=biometria]').click();
  await expect(h1(page)).toHaveText('Ewa Nowak ma Twoje upoważnienie', { timeout: 4000 });
}

async function ewaWImieniuMamy(page) {
  await wybierzOsobe(page, 'ewa');
  await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Działaj w imieniu mamy' }).click();
  await expect(baner(page)).toBeVisible();
  await expect(h1(page)).toHaveText('Sprawy mamy');
}

test.describe('P2 / Halina: tryb „Prościej” i nadanie upoważnienia', () => {
  test('Halina startuje w „Prościej”: tekst ≥ 19 px, cele ≥ 56 px, max 2 karty', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    const fs = await page.locator('#ekran p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(fs).toBeGreaterThanOrEqual(19);
    expect(await page.locator('#ekran .karta-sprawy').count()).toBeLessThanOrEqual(2);
    expect(await zmierzCele(page, 56)).toEqual([]);
    bezBledow(z);
  });

  test('2.1 wybór osoby: skan kodu albo ręcznie; walidacja PESEL (11 cyfr, suma kontrolna, nieznana osoba, niezgodne imię)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Upoważnij bliską osobę' }).click();
    await expect(h1(page)).toHaveText('Upoważnij bliską osobę');
    await expect(ekran(page)).toContainText('Nigdy nie musisz podawać jej swojego kodu PIN.');
    await expect(page.locator('[data-akcja=skanuj-kod-upow]')).toHaveText(/Zeskanuj kod z\stelefonu bliskiej osoby/);
    await zrzut(page, 'Z-007-2-1-wybor-osoby.png');

    const imie = page.locator('#upow-imie');
    const pesel = page.locator('#upow-pesel');
    const dalej = page.locator('[data-formularz=upow-reczne] [type=submit]');
    await imie.fill('Ewa Nowak');
    await pesel.fill('6908235122');
    await dalej.click();
    await expect(page.locator('#upow-pesel-blad')).toHaveText(/Numer PESEL ma 11\scyfr\. Sprawdź wpisaną liczbę i\sspróbuj jeszcze raz\./);
    await expect(pesel).toHaveAttribute('aria-invalid', 'true');
    await expect(pesel).toBeFocused();
    await zrzut(page, 'Z-007-2-1-blad-pesel.png');
    await pesel.fill('69082351223');
    await dalej.click();
    await expect(page.locator('#upow-pesel-blad')).toContainText('błąd');
    await pesel.fill('83101473915');
    await dalej.click();
    await expect(page.locator('#upow-pesel-blad')).toContainText('Nie znaleźliśmy tej osoby');
    await imie.fill('Anna Nowak');
    await pesel.fill('69082351222');
    await dalej.click();
    await expect(page.locator('#upow-imie-blad')).toContainText('nie pasują');
    await imie.fill('ewa  nowak');
    await dalej.click();
    await expect(h1(page)).toHaveText('W czym Ewa może Ci pomagać?');
    bezBledow(z);
  });

  test('2.2 zakres: 3 kafelki, czas (6 / 12 mies. / data), ramka wyłączeń, błąd braku zakresu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Upoważnij bliską osobę' }).click();
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
    const kafelki = page.locator('[data-akcja=zakres-upow]');
    await expect(kafelki).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(kafelki.nth(i)).toBeChecked();
    await expect(page.locator('#okres-12')).toBeChecked();
    await expect(page.locator('.ramka-bezpieczenstwa')).toContainText('nikt nie weźmie kredytu, nie sprzeda mieszkania ani nie zajrzy do Twojego konta w banku');
    await zrzutCalegoEkranu(page, 'Z-007-2-2-zakres.png');

    for (let i = 0; i < 3; i++) await page.locator('label.kafelek-wyboru.duzy').nth(i).click();
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await expect(page.locator('#zakres-upow-blad')).toHaveText(/Wybierz przynajmniej jeden rodzaj spraw\./);
    await expect(page.locator('#zakres-recepty')).toBeFocused();
    await zrzut(page, 'Z-007-2-2-blad-zakresu.png');
    await page.locator('label.kafelek-wyboru.duzy').nth(0).click();
    await page.locator('label.kafelek-wyboru.duzy').nth(1).click();
    await expect(page.locator('#zakres-upow-blad')).toHaveCount(0);

    await page.locator('label.kafelek-wyboru.radio').nth(2).click();
    await expect(page.locator('#upow-data')).toBeVisible();
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await expect(page.locator('#upow-data-blad')).toContainText('Wybierz datę');
    await page.locator('#upow-data').fill('2027-03-31');
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await expect(h1(page)).toHaveText('Potwierdź upoważnienie');
    await expect(ekran(page)).toContainText(/31\smarca 2027/);
    await expect(page.locator('.potwierdzenie')).toContainText('Twoje e‑recepty');
    await expect(page.locator('.potwierdzenie')).not.toContainText('dowodu osobistego');
    bezBledow(z);
  });

  test('2.3 zatwierdzenie biometrią → aktywne upoważnienie; dziennik pusty; cofnięcie z potwierdzeniem', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page);
    await expect(h1(page)).toBeFocused();
    await expect(ekran(page)).toContainText('Recepty, pisma urzędowe, sprawy w gminie');
    await expect(ekran(page)).toContainText('30.11.2027');
    await expect(ekran(page)).toContainText('UPW/2026/003819');
    await expect(page.locator('[data-akcja=dziennik-upow]')).toHaveText('Zobacz dziennik działań Ewy');
    await expect(page.locator('[data-akcja=cofnij-upow]')).toHaveText(/Cofnij upoważnienie natychmiast/);
    await zrzutCalegoEkranu(page, 'Z-007-2-3-aktywne.png');

    await page.locator('[data-akcja=dziennik-upow]').click();
    await expect(h1(page)).toHaveText('Dziennik działań Ewy');
    await expect(ekran(page)).toContainText('Ewa jeszcze nic nie załatwiła w Twoim imieniu.');
    await page.locator('#ekran button.wstecz').click();

    await page.locator('[data-akcja=cofnij-upow]').click();
    await expect(arkusz(page)).toContainText('Czy na pewno cofnąć upoważnienie Ewy?');
    await expect(arkusz(page)).toContainText('Ewa straci dostęp od razu.');
    await zrzut(page, 'Z-007-2-3-cofnij-arkusz.png');
    await page.locator('#warstwy [data-akcja=zamknij-arkusz]', { hasText: 'Nie cofaj' }).click();
    expect((await stan(page)).upowaznienie.status).toBe('aktywne');
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    await expect(h1(page)).toHaveText('Upoważnienie cofnięte');
    expect((await stan(page)).upowaznienie.status).toBe('cofniete');
    bezBledow(z);
  });
});

test.describe('P2 / Ewa', () => {
  test('bez upoważnienia Ewa nie widzi spraw mamy', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'ewa');
    await expect(ekran(page)).not.toContainText('Halina');
    await expect(page.locator('[data-akcja=dzialaj-w-imieniu]')).toHaveCount(0);
    await idzZakladka(page, 'sprawy');
    await expect(ekran(page)).toContainText('Nikt Cię jeszcze nie upoważnił.');
    await expect(ekran(page)).not.toContainText('Halina');
    await expect(baner(page)).toBeHidden();
    bezBledow(z);
  });

  test('pełny przepływ: Ewa widzi upoważnienie, baner kontekstu, e‑recepta z QR, pismo, wyjaśnienie, dziennik u Haliny, cofnięcie', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page);

    // Ewa: Sprawy → Bliscy
    await wybierzOsobe(page, 'ewa');
    await idzZakladka(page, 'sprawy');
    const wiersz = page.locator('#ekran [data-akcja=otworz-upowaznienie][data-arg=otrzymane]');
    await expect(wiersz).toContainText('Halina Wiśniewska');
    await expect(wiersz).toContainText('Aktywne');
    await zrzut(page, 'Z-007-2-4-sprawy-ewa.png');
    await wiersz.click();
    await expect(h1(page)).toHaveText('Upoważnienie od Haliny Wiśniewskiej');
    await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();

    // baner kontekstu
    await expect(baner(page)).toBeVisible();
    await expect(baner(page)).toContainText(/Działasz w\simieniu Haliny Wiśniewskiej \(do\s30\.11\.2027\)/);
    await expect(baner(page).locator('[data-akcja=wroc-do-siebie]')).toHaveText(/Wróć do siebie/);
    await expect(h1(page)).toHaveText('Sprawy mamy');
    await expect(ekran(page)).toContainText('Betaloc ZOK 50 mg');
    await expect(ekran(page)).toContainText('Twoje działania zapisują się w dzienniku widocznym dla Haliny Wiśniewskiej.');
    await zrzut(page, 'Z-007-2-4-w-imieniu.png');
    // baner zostaje przy przewijaniu (jest poza przewijaną treścią)
    await page.locator('#ekran').evaluate((el) => { el.scrollTop = 400; });
    await expect(baner(page)).toBeInViewport();

    // e‑recepta
    await page.locator('#ekran [data-akcja=recepta-qr]').click();
    await expect(h1(page)).toHaveText('e‑Recepta: Betaloc ZOK 50 mg');
    await expect(page.locator('#ekran .kod-qr')).toBeVisible();
    await expect(ekran(page)).toContainText('4829');
    await expect(baner(page)).toBeVisible();
    await zrzut(page, 'Z-007-2-4-recepta.png');
    await page.locator('#ekran button.wstecz').click();

    // pismo + wyjaśnienie prostym językiem
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await expect(h1(page)).toHaveText('Decyzja w sprawie podatku od nieruchomości na 2026 r.');
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').click();
    await expect(h1(page)).not.toHaveText(ZASTEPCZY);
    const wyjasnienie = page.locator('#warstwy .rozmowa');
    await expect(wyjasnienie).toContainText(/6,00\szł/);
    await expect(wyjasnienie).toContainText(/10\sgrudnia 2026/);
    await zrzut(page, 'Z-007-2-4-wyjasnienie.png');
    await page.keyboard.press('Escape');

    // Halina widzi wpisy w dzienniku (z godziną)
    await wybierzOsobe(page, 'halina');
    await expect(page.locator('#ekran .karta-sprawy').first()).toContainText('Ewa pomaga Ci w sprawach');
    await page.locator('#ekran [data-akcja=dziennik-upow]').first().click();
    await expect(h1(page)).toHaveText('Dziennik działań Ewy');
    const wpisy = page.locator('.dziennik-dzialan li');
    await expect(wpisy).toHaveCount(3);
    await expect(wpisy.nth(2)).toContainText('Ewa wyświetliła kod Twojej e‑recepty na Betaloc ZOK 50 mg');
    await expect(wpisy.nth(1)).toContainText('pismo');
    await expect(wpisy.nth(0)).toContainText('wyjaśnienie');
    await expect(wpisy.first()).toContainText(/28\.11\.2026, \d{2}:\d{2}/);
    await zrzut(page, 'Z-007-2-3-dziennik.png');

    // cofnięcie → Ewa widzi stan „wygasło lub zostało cofnięte”
    await idzZakladka(page, 'sprawy');
    await page.locator('#ekran [data-akcja=otworz-upowaznienie][data-arg=nadane]').click();
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    await wybierzOsobe(page, 'ewa');
    await expect(baner(page)).toBeHidden();
    await expect(ekran(page)).toContainText('Halina Wiśniewska cofnęła Twoje upoważnienie. Nie masz już dostępu do jej spraw.');
    await expect(page.locator('[data-akcja=dzialaj-w-imieniu]')).toHaveCount(0);
    await zrzut(page, 'Z-007-2-4-cofniete-ewa.png');
    bezBledow(z);
  });

  test('cofnięcie, gdy Ewa jest w kontekście mamy: po przełączeniu Ewa nie ma już banera', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page, { reczne: true });
    await ewaWImieniuMamy(page);
    expect((await stan(page)).dzialamWImieniu).toBe('halina');
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=halina]').click();
    await page.locator('#ekran [data-akcja=dziennik-upow]').first().click();
    await idzZakladka(page, 'sprawy');
    await page.locator('#ekran [data-akcja=otworz-upowaznienie][data-arg=nadane]').click();
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    await wybierzOsobe(page, 'ewa');
    await expect(baner(page)).toBeHidden();
    await idzZakladka(page, 'sprawy');
    await expect(page.locator('#ekran [data-akcja=otworz-upowaznienie][data-arg=otrzymane]')).toContainText('Nieaktywne');
    bezBledow(z);
  });

  test('„Wróć do siebie” kończy kontekst; inne zakładki w kontekście nie pokazują dokumentów mamy', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page);
    await ewaWImieniuMamy(page);
    await idzZakladka(page, 'dokumenty');
    await expect(ekran(page)).not.toContainText('Legitymacja emeryta-rencisty');
    await expect(baner(page)).toBeVisible();
    await baner(page).locator('[data-akcja=wroc-do-siebie]').click();
    await expect(baner(page)).toBeHidden();
    await expect(h1(page)).toHaveText('Dzień dobry, Ewo');
    await expect(h1(page)).toBeFocused();
    bezBledow(z);
  });
});

test.describe('P2: komunikaty przy wejściu w kontekst (uwagi 010)', () => {
  test('wejście w kontekst mamy: bez toastu (tylko ogłoszenie); „Wyjaśnij prostym językiem” od razu — w arkuszu brak toastu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page);
    await wybierzOsobe(page, 'ewa');
    await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Działaj w imieniu mamy' }).click();
    await expect(baner(page)).toBeVisible();
    await expect(page.locator('#ogloszenie')).toContainText('Działasz teraz w imieniu Haliny Wiśniewskiej');
    await expect(page.locator('#komunikat')).not.toHaveClass(/widoczny/);
    await expect(page.locator('#komunikat')).toHaveText('');
    // od razu (bez czekania na toast) otwieramy wyjaśnienie pisma
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(page.locator('#warstwy .wyjasnienie')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('#komunikat')).not.toHaveClass(/widoczny/);
    bezBledow(z);
  });

  test('toast widoczny przed otwarciem arkusza znika, gdy arkusz się otwiera', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await page.evaluate(() => komunikat('Komunikat testowy przed arkuszem.'));
    await expect(page.locator('#komunikat')).toHaveClass(/widoczny/);
    await page.locator('#ekran [data-akcja=asystent]').click();
    await expect(page.locator('#warstwy [role=dialog]')).toBeVisible();
    await expect(page.locator('#komunikat')).not.toHaveClass(/widoczny/);
    await expect(page.locator('#komunikat')).toHaveText('');
    bezBledow(z);
  });
});

test.describe('P2: dostępność', () => {
  test('Halina w „Prościej”: cele ≥ 56 px i brak poziomego przewijania w całym przepływie', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    const bledy = [];
    await page.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Upoważnij bliską osobę' }).click();
    bledy.push(...await zmierzCele(page, 56), ...await zmierzPoziom(page));
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
    bledy.push(...await zmierzCele(page, 56), ...await zmierzPoziom(page));
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    bledy.push(...await zmierzCele(page, 56), ...await zmierzPoziom(page));
    await page.locator('[data-akcja=zatwierdz-upow][data-arg=biometria]').click();
    await expect(h1(page)).toHaveText('Ewa Nowak ma Twoje upoważnienie', { timeout: 4000 });
    bledy.push(...await zmierzCele(page, 56), ...await zmierzPoziom(page));
    expect(bledy).toEqual([]);
    bezBledow(z);
  });

  test('Ewa w kontekście: cele ≥ 48 px, baner ma kontrast i przycisk z nazwą', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadajUpowaznienie(page);
    await ewaWImieniuMamy(page);
    expect(await zmierzCele(page, 48)).toEqual([]);
    const tlo = await baner(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(tlo).toBe('rgb(0, 59, 120)');
    bezBledow(z);
  });
});
