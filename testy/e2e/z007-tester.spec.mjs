// Z-007 — testy testera e2e: przepływ P2 „Pomagam mamie” (Halina → Ewa), przypadki brzegowe, fokus, aria, wyścigi, wycieki.
// SPEC 7/P2 i 7/Wspólne, AUDYT B2 ekrany 2.1–2.4. Testy oznaczone [BŁĄD] opisują zachowanie oczekiwane — nie przechodzą, dopóki błąd jest w kodzie.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, wybierzOsobe, ZASTEPCZY
} from './pomocnicze.mjs';

const P = 'Z-007-tester-';
const baner = (page) => page.locator('#kontekst');
const fokus = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return { tag: a?.tagName, id: a?.id || '', akcja: a?.dataset?.akcja || '', tekst: (a?.innerText || '').trim().slice(0, 60) };
});
const DATA_GODZINA = /\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/;

async function doFormularza(page) {
  await page.locator('#ekran [data-akcja=start-upowaznienie]').first().click();
  await expect(h1(page)).toHaveText('Upoważnij bliską osobę');
}

/* Halina: kod z telefonu Ewy → zakres (opcjonalnie bez części spraw) → biometria */
async function nadaj(page, { bez = [], sposob = 'biometria' } = {}) {
  await doFormularza(page);
  await page.locator('[data-akcja=skanuj-kod-upow]').click();
  await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
  for (const id of bez) await page.locator(`label:has(#zakres-${id})`).click();
  await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
  await page.locator(`[data-akcja=zatwierdz-upow][data-arg=${sposob}]`).click();
  if (sposob === 'pin') {
    await page.locator('#pin').fill('1234');
    await page.locator('#pin').press('Enter');
  }
  await expect(page.locator('[data-akcja=cofnij-upow]')).toBeVisible({ timeout: 4000 });
}

async function wKontekscie(page) {
  await wybierzOsobe(page, 'ewa');
  await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
  await expect(baner(page)).toBeVisible();
  await expect(h1(page)).toHaveText('Sprawy mamy');
}

async function zapytajAsystenta(page, pytanie) {
  await page.locator('#asystent-wpis').fill(pytanie);
  await page.locator('#asystent-wpis').press('Enter');
  await expect(page.locator('#warstwy .pisze')).toHaveCount(0, { timeout: 3000 });
}

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Z-007 tester / Halina 2.1–2.3', () => {
  test('Halina: „Prościej” od startu (≥ 19 px, cele ≥ 56 px, ≤ 2 karty), karta „Upoważnij” ma jeden główny przycisk', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(page.locator('#pasek [data-akcja=prosciej]')).toHaveAttribute('aria-pressed', 'true');
    const rozmiary = await page.locator('#ekran p').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...rozmiary.filter((r) => r > 0))).toBeGreaterThanOrEqual(19);
    const karty = page.locator('#ekran .karta-sprawy');
    expect(await karty.count()).toBeLessThanOrEqual(2);
    for (const k of await karty.all()) await expect(k.locator('.przycisk.glowny')).toHaveCount(1);
    expect(await zmierzCele(page, 56)).toEqual([]);
    expect(await zmierzPoziom(page)).toEqual([]);
    await zrzut(page, `${P}start-halina.png`);
    bezBledow(z);
  });

  test('2.1 PESEL: 10 cyfr, litery, suma kontrolna, nieznana osoba, niezgodne imię; aria-invalid, fokus na pierwszym błędnym polu, Enter wysyła', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await doFormularza(page);
    const imie = page.locator('#upow-imie');
    const pesel = page.locator('#upow-pesel');
    const wyslij = () => page.locator('[data-formularz=upow-reczne] [type=submit]').click();

    await wyslij();   // oba puste
    await expect(page.locator('#upow-imie-blad')).toBeVisible();
    await expect(page.locator('#upow-pesel-blad')).toContainText('11');
    await expect(imie).toHaveAttribute('aria-invalid', 'true');
    await expect(pesel).toHaveAttribute('aria-invalid', 'true');
    await expect(pesel).toHaveAttribute('aria-describedby', 'upow-pesel-blad');
    await expect(imie).toBeFocused();
    await zrzutCalegoEkranu(page, `${P}2-1-bledy.png`);

    await imie.fill('Ewa Nowak');
    await pesel.fill('6908235122a');
    await wyslij();
    await expect(page.locator('#upow-pesel-blad')).toContainText('11');
    await expect(pesel).toBeFocused();
    await expect(imie).not.toHaveAttribute('aria-invalid', 'true');

    await pesel.fill('69082351221');  // zła cyfra kontrolna
    await wyslij();
    await expect(page.locator('#upow-pesel-blad')).toContainText('błąd');

    await pesel.fill('83101473915');  // poprawny PESEL Jana — „nieznana” osoba w pokazie
    await wyslij();
    await expect(page.locator('#upow-pesel-blad')).toContainText('Nie znaleźliśmy');

    await imie.fill('Anna Nowak');
    await pesel.fill('69082351222');
    await wyslij();
    await expect(page.locator('#upow-imie-blad')).toContainText('nie pasują');
    await expect(imie).toBeFocused();

    await imie.fill('  EWA   nowak ');
    await pesel.press('Enter');
    await expect(h1(page)).toHaveText('W czym Ewa może Ci pomagać?');
    await expect(h1(page)).toBeFocused();
    bezBledow(z);
  });

  test('2.1: własny PESEL Haliny nie powinien dawać komunikatu „Nie znaleźliśmy tej osoby”', async ({ page }) => {
    await zaladuj(page, 'halina');
    await doFormularza(page);
    await page.locator('#upow-imie').fill('Halina Wiśniewska');
    await page.locator('#upow-pesel').fill('45021910428');
    await page.locator('[data-formularz=upow-reczne] [type=submit]').click();
    await expect(page.locator('#upow-pesel-blad')).not.toContainText('Nie znaleźliśmy');
  });

  test('2.1 skan kodu: nakładka z fokusem, aplikacja i Panel pokazu nieaktywne, po skanie fokus na h1; „Wybierz inną osobę”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await doFormularza(page);
    await zrzutCalegoEkranu(page, `${P}2-1-wybor.png`);
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await expect(page.locator('#weryfikacja .skaner[role=dialog][aria-modal=true]')).toBeVisible();
    expect((await fokus(page)).id).toBe('skaner-tekst');
    expect(await page.evaluate(() => [document.querySelector('#aplikacja').inert, document.querySelector('#panel-pokazu').inert])).toEqual([true, true]);
    await zrzut(page, `${P}2-1-skan.png`, { czekaj: 200 });
    await expect(page.locator('.osoba-znaleziona')).toContainText('Ewa Nowak', { timeout: 4000 });
    await expect(page.locator('.osoba-znaleziona')).toContainText('690823•••22');
    await expect(page.locator('.osoba-znaleziona')).not.toContainText('69082351222');
    await expect(h1(page)).toBeFocused();
    expect(await page.evaluate(() => [document.querySelector('#aplikacja').inert, document.querySelector('#panel-pokazu').inert])).toEqual([false, false]);
    await zrzut(page, `${P}2-1-znaleziona.png`);
    await page.locator('[data-akcja=upow-inna-osoba]').click();
    await expect(page.locator('#upow-imie')).toBeVisible();
    await expect(h1(page)).toBeFocused();
    bezBledow(z);
  });

  test('2.2 klawiatura i aria: Spacja w kafelku, strzałki w czasie, fieldset/legend, błąd zakresu, walidacja daty', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await doFormularza(page);
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });

    const grupy = page.locator('#ekran fieldset');
    await expect(grupy).toHaveCount(2);
    await expect(grupy.nth(0).locator('legend')).toContainText('Ewa');
    await expect(grupy.nth(1).locator('legend')).toContainText('Czas');
    await expect(page.locator('#ekran input[type=checkbox]')).toHaveCount(3);
    await expect(page.locator('#ekran input[type=radio][name=okres-upow]')).toHaveCount(3);
    await expect(page.locator('.ramka-bezpieczenstwa')).toContainText(/kredyt/);
    await expect(page.locator('.ramka-bezpieczenstwa')).toContainText(/mieszkani/);
    await expect(page.locator('.ramka-bezpieczenstwa')).toContainText(/bank/);

    // Spacja na polu wyboru: odznacza, fokus zostaje na tym samym polu po ponownym renderze
    await page.locator('#zakres-recepty').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#zakres-recepty')).not.toBeChecked();
    await expect(page.locator('#zakres-recepty')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.locator('#ekran input[type=checkbox]:checked')).toHaveCount(0);
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await expect(page.locator('#zakres-upow-blad')).toContainText('Wybierz przynajmniej jeden rodzaj spraw.');
    await expect(page.locator('#zakres-recepty')).toBeFocused();
    await expect(grupy.nth(0)).toHaveAttribute('aria-describedby', 'zakres-upow-blad');
    await zrzutCalegoEkranu(page, `${P}2-2-blad-zakresu.png`);
    await page.keyboard.press('Space');
    await expect(page.locator('#zakres-upow-blad')).toHaveCount(0);

    // strzałki w grupie radio
    await page.locator('#okres-12').focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#okres-data')).toBeChecked();
    await expect(page.locator('#okres-data')).toBeFocused();
    await expect(page.locator('#upow-data')).toBeVisible();
    await expect(page.locator('#upow-data')).toHaveAttribute('min', '2026-11-29');

    const dalej = () => page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await dalej();
    await expect(page.locator('#upow-data-blad')).toBeVisible();
    await expect(page.locator('#upow-data')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#upow-data')).toBeFocused();
    await page.locator('#upow-data').fill('2026-11-28');
    await dalej();
    await expect(page.locator('#upow-data-blad')).toContainText('po dzisiejszym');
    await page.locator('#upow-data').fill('2032-01-01');
    await dalej();
    await expect(page.locator('#upow-data-blad')).toContainText('5 lat');
    await zrzutCalegoEkranu(page, `${P}2-2-blad-daty.png`);
    await page.locator('#upow-data').fill('2027-08-15');
    await dalej();
    await expect(h1(page)).toBeFocused();
    await expect(ekran(page)).toContainText(/15\ssierpnia 2027/);
    await expect(page.locator('.potwierdzenie')).toContainText(/e-recept/i);
    await expect(page.locator('.ramka-bezpieczenstwa')).toBeVisible();
    await zrzutCalegoEkranu(page, `${P}2-2-potwierdzenie.png`);
    // Wróć zachowuje wybór
    await page.locator('#ekran button.wstecz').click();
    await expect(page.locator('#okres-data')).toBeChecked();
    await expect(page.locator('#upow-data')).toHaveValue('2027-08-15');
    bezBledow(z);
  });

  test('potwierdzenie kodem PIN: błąd PIN z fokusem, po sukcesie karta aktywnego upoważnienia z fokusem na h1', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await doFormularza(page);
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await page.locator('[data-akcja=zatwierdz-upow][data-arg=pin]').click();
    await expect(arkusz(page)).toContainText('Wpisz kod PIN');
    await page.locator('#pin').fill('12');
    await page.locator('#pin').press('Enter');
    await expect(page.locator('#pin')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#pin')).toBeFocused();
    await zrzut(page, `${P}pin-blad.png`);
    await page.locator('#pin').fill('2468');
    await page.locator('#pin').press('Enter');
    await expect(h1(page)).toHaveText('Ewa Nowak ma Twoje upoważnienie');
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('[data-akcja=dziennik-upow]')).toHaveText('Zobacz dziennik działań Ewy');
    await expect(page.locator('[data-akcja=cofnij-upow]')).toContainText('Cofnij upoważnienie natychmiast');
    bezBledow(z);
  });

  test('2.3 cofnięcie: arkusz z „Tak, cofnij” / „Zostaw”, Escape = Zostaw (fokus wraca), po cofnięciu fokus na h1, karta na Start wraca do „Upoważnij”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await page.locator('[data-akcja=cofnij-upow]').click();
    await expect(arkusz(page)).toContainText('Czy na pewno cofnąć upoważnienie Ewy?');
    await expect(arkusz(page).locator('[data-akcja=cofnij-upow-tak]')).toHaveText('Tak, cofnij');
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('[data-akcja=cofnij-upow]')).toBeFocused();
    expect((await stan(page)).upowaznienie.status).toBe('aktywne');
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    await expect(h1(page)).toHaveText('Upoważnienie cofnięte');
    await expect(h1(page)).toBeFocused();
    await zrzut(page, `${P}2-3-cofniete-halina.png`);
    await idzZakladka(page, 'start');
    await page.locator('#nawigacja [data-arg=start]').click();
    await expect(page.locator('#ekran [data-akcja=start-upowaznienie]')).toBeVisible();
    await idzZakladka(page, 'sprawy');
    await expect(page.locator('[data-akcja=otworz-upowaznienie][data-arg=nadane]')).toContainText('Nieaktywne');
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Z-007 tester / Ewa 2.4', () => {
  test('bez upoważnienia: Ewa nie widzi niczego od mamy (Start, Pisma, Sprawy, asystent), akcje kontekstu nic nie robią', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'ewa');
    for (const tekst of ['Halina', 'Betaloc', 'Lublin decyzja', '45021910428']) await expect(ekran(page)).not.toContainText(tekst);
    await page.locator('#pasek [data-akcja=pisma]').click();
    await expect(ekran(page)).not.toContainText('Urząd Miasta Lublin');
    await page.evaluate(() => { AKCJE['dzialaj-w-imieniu'](); AKCJE['recepta-qr'](); });
    await expect(baner(page)).toBeHidden();
    expect((await stan(page)).dzialamWImieniu).toBeNull();
    bezBledow(z);
  });

  test('po nadaniu, ale bez wejścia w kontekst: zwykły widok Ewy nie pokazuje danych Haliny', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wybierzOsobe(page, 'ewa');
    await expect(page.locator('#ekran [data-akcja=dzialaj-w-imieniu]')).toBeVisible();
    for (const tekst of ['Betaloc', '45021910428', 'podatku od nieruchomości', '4829']) await expect(ekran(page)).not.toContainText(tekst);
    await page.locator('#pasek [data-akcja=pisma]').click();
    await expect(ekran(page)).not.toContainText('Urząd Miasta Lublin');
    await page.locator('#nawigacja [data-arg=start]').click();
    await page.locator('#ekran [data-akcja=asystent]').click();
    await page.locator('#warstwy [data-akcja=asystent-podpowiedz][data-arg=pismo]').click();
    await expect(page.locator('#warstwy .rozmowa')).toContainText(/Asystent: /, { timeout: 3000 });
    await expect(page.locator('#warstwy .rozmowa')).not.toContainText(/6,00|podat|52,70/);
    await page.keyboard.press('Escape');
    await zrzut(page, `${P}ewa-start-z-upowaznieniem.png`);
    bezBledow(z);
  });

  test('baner na każdym ekranie kontekstu, stały przy przewijaniu, kontrast ≥ 7:1, Tab: pasek → baner → treść, fokus widoczny', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await expect(h1(page)).toBeFocused();
    await expect(baner(page)).toContainText(/Działasz w\simieniu: Halina Wiśniewska/);
    await expect(baner(page)).toContainText('30.11.2027');
    const kontrast = await baner(page).evaluate((el) => {
      const rgb = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
        .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
      const a = lum(rgb(getComputedStyle(el).backgroundColor)), b = lum(rgb(getComputedStyle(el.querySelector('p')).color));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(kontrast).toBeGreaterThanOrEqual(7);

    const y0 = (await baner(page).boundingBox()).y;
    await page.locator('#ekran').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    expect((await baner(page).boundingBox()).y).toBe(y0);

    await page.locator('#pasek [data-akcja=pisma]').focus();
    await page.keyboard.press('Tab');
    await expect(baner(page).locator('[data-akcja=wroc-do-siebie]')).toBeFocused();
    const obrys = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    expect(obrys).not.toBe('none');
    await zrzut(page, `${P}baner-fokus.png`);

    // ekrany w kontekście: wszędzie baner
    const ekrany = [];
    await page.locator('#ekran [data-akcja=recepta-qr]').click();
    ekrany.push(await h1(page).innerText());
    await expect(baner(page)).toBeVisible();
    await page.locator('#ekran button.wstecz').click();
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await expect(baner(page)).toBeVisible();
    await zrzutCalegoEkranu(page, `${P}2-4-pismo.png`);
    await page.locator('#pasek [data-akcja=pisma]').click();
    await expect(baner(page)).toBeVisible();
    await zrzut(page, `${P}2-4-pisma-lista.png`);
    for (const t of ['dokumenty', 'sprawy', 'prywatnosc']) {
      await idzZakladka(page, t);
      await expect(baner(page)).toBeVisible();
      await expect(ekran(page)).toContainText(/nie jest w Twoim upoważnieniu|nie obejmuje/);
      await expect(ekran(page)).not.toContainText(ZASTEPCZY);
      await zrzut(page, `${P}2-4-zakladka-${t}.png`);
    }
    await expect(ekran(page)).not.toContainText('CAX 420931');
    // „Wróć do siebie” w stanie pustym zakładki
    await page.locator('#ekran [data-akcja=wroc-do-siebie]').click();
    await expect(baner(page)).toBeHidden();
    await expect(h1(page)).toHaveText('Dzień dobry, Ewo');
    await expect(h1(page)).toBeFocused();
    bezBledow(z);
  });

  test('e-recepta z QR (role=img, kod 4829), pismo, „Wyjaśnij prostym językiem”: 3 zdania + termin + jedna akcja, .ics; każda czynność → wpis z godziną u Haliny', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await zrzutCalegoEkranu(page, `${P}2-4-start-kontekst.png`);
    const karty = page.locator('#ekran .karta-sprawy');
    for (const k of await karty.all()) await expect(k.locator('.przycisk.glowny')).toHaveCount(1);

    await page.locator('#ekran [data-akcja=recepta-qr]').click();
    await expect(page.locator('#ekran svg.kod-qr[role=img]')).toHaveAttribute('aria-label', /4829/);
    await expect(ekran(page)).toContainText('4829');
    await zrzutCalegoEkranu(page, `${P}2-4-recepta.png`);
    await page.locator('#ekran button.wstecz').click();

    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(page.locator('#warstwy .pisze')).toHaveCount(0, { timeout: 3000 });
    const odp = page.locator('#warstwy .rozmowa .asystent-dymek').last();
    await expect(odp.locator('ol.wyjasnienie > li')).toHaveCount(3, { timeout: 3000 });
    await expect(odp.locator('.termin-wyjasnienia')).toContainText(/10\sgrudnia 2026/);
    await expect(odp.locator('button')).toHaveCount(1);
    await expect(page.locator('#weryfikacja')).toBeEmpty();
    await zrzut(page, `${P}2-4-wyjasnienie.png`);
    const [pobranie] = await Promise.all([page.waitForEvent('download'), odp.locator('button').click()]);
    expect(pobranie.suggestedFilename()).toMatch(/\.ics$/);
    const ics = readFileSync(await pobranie.path(), 'utf8');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20261210T080000Z');
    await page.keyboard.press('Escape');
    await expect(page.locator('#ekran [data-akcja=wyjasnij-pismo]').first()).toBeFocused();

    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await expect(h1(page)).toContainText('podatku od nieruchomości');
    await page.waitForTimeout(100);

    const dz = (await stan(page)).upowaznienie.dziennik;
    expect(dz.length).toBe(3);
    for (const w of dz) expect(w.kiedy).toMatch(DATA_GODZINA);

    await wybierzOsobe(page, 'halina');
    await expect(page.locator('#ekran .karta-sprawy').first()).toContainText(/(Ostatnio|Dziś\so)\s\d{2}:\d{2}/);
    await page.locator('#ekran [data-akcja=dziennik-upow]').first().click();
    const wpisy = page.locator('.dziennik-dzialan li');
    await expect(wpisy).toHaveCount(3);
    for (const w of await wpisy.all()) await expect(w).toContainText(DATA_GODZINA);
    await zrzutCalegoEkranu(page, `${P}2-3-dziennik.png`);
    bezBledow(z);
  });

  test('zakres bez „Pisma”: Ewa w kontekście nie może czytać ani wyjaśniać pism mamy (pasek „Pisma”, asystent)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page, { bez: ['pisma'] });
    await wKontekscie(page);
    await expect(page.locator('#ekran [data-akcja=otworz-pismo]')).toHaveCount(0);   // Start przestrzega zakresu
    await page.locator('#pasek [data-akcja=pisma]').click();
    await zrzut(page, `${P}BLAD-pisma-poza-zakresem.png`);
    await expect.soft(ekran(page), 'lista pism mamy widoczna mimo braku zakresu „Pisma”').not.toContainText('Urząd Miasta Lublin');
    await expect.soft(page.locator('#pasek [data-akcja=pisma]'), 'licznik nowych pism mamy w pasku').not.toHaveAttribute('aria-label', /nowe/);
    const dz = (await stan(page)).upowaznienie.dziennik;
    if (await page.locator('#ekran [data-akcja=otworz-pismo]').count()) {
      await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
      await page.waitForTimeout(100);
    }
    expect((await stan(page)).upowaznienie.dziennik.length, 'otwarcie pisma poza zakresem dopisało wpis do dziennika Haliny').toBe(dz.length);
    bezBledow(z);
  });

  test('asystent w kontekście mamy nie wyprowadza Ewy do jej własnych ekranów (18+, dziennik dostępu) pod banerem Haliny', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(page.locator('#warstwy .wyjasnienie')).toBeVisible({ timeout: 3000 });
    await zapytajAsystenta(page, 'potwierdź wiek 18+');
    await page.locator('#warstwy [data-akcja=asystent-idz]').last().click();
    await zrzut(page, `${P}BLAD-18plus-w-kontekscie.png`);
    const naEkranie = await h1(page).innerText();
    expect.soft(await baner(page).isVisible() && /18\slat/.test(naEkranie),
      `pod banerem „Działasz w imieniu: Halina Wiśniewska” otwiera się ekran Ewy: „${naEkranie}”`).toBe(false);
    // przyjęte rozwiązanie: asystent najpierw wraca do siebie (baner znika), potem otwiera sprawę Ewy
    await expect(baner(page)).toBeHidden();
    await page.locator('#nawigacja [data-arg=start]').click();
    await page.locator('#nawigacja [data-arg=start]').click();
    await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(page.locator('#warstwy .wyjasnienie')).toBeVisible({ timeout: 3000 });
    await zapytajAsystenta(page, 'kto sprawdzał moje dane');
    await page.locator('#warstwy [data-akcja=asystent-idz]').last().click();
    const naEkranie2 = await h1(page).innerText();
    expect.soft(await baner(page).isVisible() && /Kto sprawdzał/.test(naEkranie2),
      `pod banerem Haliny otwiera się dziennik dostępu Ewy: „${naEkranie2}”`).toBe(false);
    bezBledow(z);
  });

  test('cofnięcie: Ewa widzi „wygasło lub zostało cofnięte” (Start, Sprawy, szczegóły), baner znika nawet po przeładowaniu w kontekście', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await page.locator('#ekran [data-akcja=recepta-qr]').click();
    // Halina cofa w tej samej karcie przeglądarki (adres ?osoba=halina; zapis kontekstu Ewy zostaje w pamięci)
    await page.goto('./?osoba=halina');
    expect((await stan(page)).dzialamWImieniu).toBe('halina');
    await idzZakladka(page, 'sprawy');
    await page.locator('[data-akcja=otworz-upowaznienie][data-arg=nadane]').click();
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    await expect(h1(page)).toHaveText('Upoważnienie cofnięte');
    await page.goto('./?osoba=ewa');
    await expect(baner(page)).toBeHidden();
    await expect(h1(page)).toHaveText('Dzień dobry, Ewo');
    await expect(ekran(page)).toContainText('Upoważnienie od Haliny Wiśniewskiej wygasło lub zostało cofnięte.');
    await expect(ekran(page)).not.toContainText('Betaloc');
    await zrzutCalegoEkranu(page, `${P}2-4-cofniete-start.png`);
    await idzZakladka(page, 'sprawy');
    await page.locator('[data-akcja=otworz-upowaznienie][data-arg=otrzymane]').click();
    await expect(ekran(page)).toContainText('wygasło lub zostało cofnięte');
    await expect(page.locator('#ekran [data-akcja=dzialaj-w-imieniu]')).toHaveCount(0);
    const przed = (await stan(page)).upowaznienie.dziennik.length;
    await page.evaluate(() => { AKCJE['dzialaj-w-imieniu'](); AKCJE['recepta-qr'](); });
    await expect(baner(page)).toBeHidden();
    expect((await stan(page)).upowaznienie.dziennik.length).toBe(przed);
    bezBledow(z);
  });

  test('zmiana osoby i reset pokazu w kontekście: kontekst się kończy, fokus na h1, stan czysty', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await page.reload();
    await expect(baner(page)).toBeVisible();   // kontekst przetrwał przeładowanie
    await wybierzOsobe(page, 'halina');
    await expect(baner(page)).toBeHidden();
    await expect(h1(page)).toBeFocused();
    await wKontekscie(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(h1(page)).toBeFocused();
    await expect(baner(page)).toBeHidden();
    const s = await stan(page);
    expect(s.upowaznienie).toBeNull();
    expect(s.dzialamWImieniu).toBeNull();
    await page.goto('./?osoba=halina');
    await expect(page.locator('#ekran [data-akcja=start-upowaznienie]')).toBeVisible();
    // formularz po resecie jest czysty
    await doFormularza(page);
    await expect(page.locator('.osoba-znaleziona')).toHaveCount(0);
    await expect(page.locator('#upow-imie')).toHaveValue('');
    bezBledow(z);
  });

  test('„Prościej” u Ewy: tekst banera ≥ 19 px; data w banerze nie łamie się po „(do”', async ({ page }) => {
    await zaladuj(page, 'halina');
    await nadaj(page);
    await wKontekscie(page);
    await ustawTryb(page, true);
    expect(await zmierzCele(page, 56)).toEqual([]);
    await zrzut(page, `${P}2-4-ewa-prosciej.png`);
    const fs = await baner(page).locator('p').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    expect.soft(fs, 'rozmiar tekstu banera w „Prościej”').toBeGreaterThanOrEqual(19);
    const html = await baner(page).locator('p').innerHTML();
    expect.soft(html, 'twarda spacja w „(do 30.11.2027)”').toMatch(/\(do(&nbsp;| )30/);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Z-007 tester / szerokości 320 i 1280', () => {
  test('320 px: brak poziomego przewijania i cele ≥ 56/48 px na wszystkich ekranach P2 (Halina „Prościej”, Ewa w kontekście)', async ({ page }) => {
    const z = obserwuj(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await zaladuj(page, 'halina');
    const bledy = [];
    const sprawdz = async (min, nazwa) => {
      bledy.push(...(await zmierzPoziom(page)).map((b) => `${nazwa}: ${b}`), ...(await zmierzCele(page, min)).map((b) => `${nazwa}: ${b}`));
      await zrzutCalegoEkranu(page, `${P}320-${nazwa}.png`);
    };
    await doFormularza(page);
    await sprawdz(56, '2-1');
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
    await page.locator('label.kafelek-wyboru.radio').nth(2).click();
    await sprawdz(56, '2-2');
    await page.locator('#upow-data').fill('2027-02-01');
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await sprawdz(56, 'potwierdzenie');
    await page.locator('[data-akcja=zatwierdz-upow][data-arg=biometria]').click();
    await expect(page.locator('[data-akcja=cofnij-upow]')).toBeVisible({ timeout: 4000 });
    await sprawdz(56, '2-3');
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=ewa]').click();
    await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
    await sprawdz(48, '2-4-start');
    await page.locator('#ekran [data-akcja=recepta-qr]').click();
    await sprawdz(48, '2-4-recepta');
    await page.locator('#ekran button.wstecz').click();
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await sprawdz(48, '2-4-pismo');
    expect(bledy).toEqual([]);
    bezBledow(z);
  });

  test('1280×1000: Panel pokazu nieaktywny w czasie skanu i Face ID; zmiana osoby z panelu kończy kontekst i zostawia fokus w panelu', async ({ page }) => {
    const z = obserwuj(page);
    await page.setViewportSize({ width: 1280, height: 1000 });
    await zaladuj(page, 'halina');
    await doFormularza(page);
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await expect(page.locator('#panel-pokazu')).toHaveJSProperty('inert', true);
    await page.waitForTimeout(1600);
    expect((await stan(page)).osoba).toBe('halina');
    await page.locator('[data-akcja=upow-dalej]').click();
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    // PIN otwarty, osoba zmieniona z panelu: arkusz znika, nic się nie nadaje
    await page.locator('[data-akcja=zatwierdz-upow][data-arg=pin]').click();
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=ewa]').click();
    await expect(arkusz(page)).toHaveCount(0);
    expect((await stan(page)).upowaznienie).toBeNull();
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=halina]').click();
    await nadaj(page);
    await zrzut(page, `${P}1280-halina-aktywne.png`);
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=ewa]').click();
    await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
    await expect(baner(page)).toBeVisible();
    expect(await zmierzPoziom(page)).toEqual([]);
    await zrzut(page, `${P}1280-ewa-kontekst.png`);
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=halina]').click();
    await expect(baner(page)).toBeHidden();
    await expect(page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=halina]')).toBeFocused();
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Z-007 tester / Wspólne', () => {
  test('szuflada asystenta: 3 chipy działają, pytanie spoza zakresu → „Nie wiem” + karty spraw, bez Face ID; „O prototypie”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await page.locator('#ekran [data-akcja=asystent]').click();
    const chipy = page.locator('#warstwy [data-akcja=asystent-podpowiedz]');
    await expect(chipy).toHaveText(['Wyjaśnij pismo', 'Kiedy dostanę 800+?', 'Jak złożyć odciski palców?']);
    for (let i = 0; i < 3; i++) {
      await chipy.nth(i).click();
      await expect(page.locator('#warstwy .pisze')).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator('#warstwy .moj-dymek')).toHaveCount(i + 1);
      await expect(page.locator('#warstwy .asystent-dymek:not(.pisze)')).toHaveCount(i + 2);
    }
    await zapytajAsystenta(page, 'jaka jest pogoda w Lublinie');
    const ost = page.locator('#warstwy .asystent-dymek').last();
    await expect(ost).toContainText('Nie wiem');
    expect(await ost.locator('[data-akcja=asystent-idz]').count()).toBeGreaterThan(0);
    await expect(page.locator('#weryfikacja')).toBeEmpty();
    await zrzut(page, `${P}asystent-halina.png`);
    await page.keyboard.press('Escape');
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=o-prototypie]').click();
    await expect(h1(page)).toHaveText('O prototypie');
    await expect(ekran(page)).toContainText(/fikcyjn/);
    await expect(ekran(page)).toContainText(/nie jest oficjaln/i);
    await expect(ekran(page)).toContainText(/MIT/);
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Z-007 tester / dwa okna', () => {
  test('cofnięcie w oknie Haliny nie może zostać nadpisane przez czynność Ewy w drugim, nieodświeżonym oknie', async ({ context, page }) => {
    await zaladuj(page, 'halina');
    await nadaj(page);
    const ewa = await context.newPage();
    await ewa.goto('./?osoba=ewa');
    await ewa.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
    await page.locator('[data-akcja=cofnij-upow]').click();
    await page.locator('#warstwy [data-akcja=cofnij-upow-tak]').click();
    expect((await stan(page)).upowaznienie.status).toBe('cofniete');
    // okno Ewy dostaje zmianę przez zdarzenie storage: recepty już nie ma, czynność nie może nadpisać cofnięcia
    await expect(ewa.locator('#ekran [data-akcja=recepta-qr]')).toHaveCount(0);
    await zrzut(ewa, `${P}dwa-okna-ewa-po-cofnieciu.png`);
    expect.soft(await ewa.locator('#kontekst').isVisible(), 'okno Ewy nadal pokazuje baner i receptę po cofnięciu').toBe(false);
    expect((await stan(page)).upowaznienie.status, 'zapis z okna Ewy przywrócił cofnięte upoważnienie').toBe('cofniete');
  });
});
