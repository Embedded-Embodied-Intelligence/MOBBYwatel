// Z-005: przepływ 4, wymiana dowodu (Jan). SPEC 7/P4, AUDYT B2 ekrany 4.1–4.4.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, ZASTEPCZY, ZRZUTY
} from './pomocnicze.mjs';

const kartaDowodu = (page) => page.locator('#ekran .karta-sprawy', { hasText: /dowód/i }).first();

async function doWniosku(page) {
  await kartaDowodu(page).locator('.przycisk.glowny', { hasText: 'Złóż wniosek o nowy dowód' }).click();
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
  await expect(h1(page)).toBeFocused();
}

async function zrobZdjecie(page, zrodlo = 'aparat') {
  await page.locator(`[data-akcja=zdjecie-dowod][data-arg=${zrodlo}]`).click();
  await expect(page.locator('.kryteria li')).toHaveCount(3, { timeout: 3000 });
}

async function wyslij(page) {
  await doWniosku(page);
  await zrobZdjecie(page);
  await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
  await expect(h1(page)).toHaveText('Potwierdź wniosek o nowy dowód');
  await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
}

test.describe('P4 / 4.1: karta na Start', () => {
  test('„Twój dowód osobisty wygasa za 48 dni” (CDJ 889540, 15.01.2027), ton ostrzegawczy, ikona i tekst', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    const k = kartaDowodu(page);
    await expect(k.locator('h3')).toHaveText(/Twój dowód osobisty wygasa za 48\sdni/);
    await expect(k).toHaveClass(/uwaga/);
    await expect(k.locator('.rodzaj svg')).toHaveCount(1);
    await expect(k).toContainText('CDJ 889540');
    await expect(k).toContainText(/15\sstycznia 2027/);
    await expect(k).toContainText('15.01.2027');
    await zrzut(page, 'Z-005-4-1-start-jan.png');
    bezBledow(z);
  });
});

test.describe('P4 / 4.2: wniosek', () => {
  test('zdjęcie: 3 kryteria; z galerii — błąd „cień na twarzy”; z aparatu — dobre', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await doWniosku(page);
    await expect(ekran(page)).toContainText('83101473915');
    await expect(ekran(page)).toContainText('bezpłatny');
    await zrzut(page, 'Z-005-4-2-wniosek.png');

    // bez zdjęcia nie da się przejść dalej
    await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
    await expect(page.locator('#zdjecie-dowod-blad')).toHaveText(/Dodaj zdjęcie, aby wysłać wniosek\./);
    await expect(page.locator('[data-akcja=zdjecie-dowod][data-arg=aparat]')).toBeFocused();

    await zrobZdjecie(page, 'galeria');
    await expect(page.locator('.kryteria li.ton-blad')).toHaveText(/Cień na twarzy/);
    await expect(page.locator('.blad-blok')).toContainText('Na zdjęciu widać cień na twarzy.');
    await expect(page.locator('.blad-blok')).toContainText('jasnym tle');
    await page.locator('#zdjecie-dowod').scrollIntoViewIfNeeded();
    await zrzut(page, 'Z-005-4-2-zdjecie-cien.png');
    await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód');

    await zrobZdjecie(page, 'aparat');
    await expect(page.locator('.kryteria li.ton-ok')).toHaveCount(3);
    await expect(page.locator('.kryteria')).toContainText('Twarz na wprost');
    await expect(page.locator('.kryteria')).toContainText('Jasne, jednolite tło');
    await expect(page.locator('.blad-blok')).toHaveCount(0);
    await zrzutCalegoEkranu(page, 'Z-005-4-2-wniosek-calosc.png');

    // podpis osobisty (domyślnie tak) i wizyta domyślna
    await expect(page.locator('#podpis-dowod')).toBeChecked();
    await expect(page.locator('.wizyta')).toContainText(/środa, 2\sgrudnia 2026\sr., godz.\s9:20/);
    await expect(page.locator('.wizyta')).toContainText('al. Powstania Warszawskiego 10');
    await expect(ekran(page)).toContainText(/28\sgrudnia 2026/);
    bezBledow(z);
  });

  test('wybór urzędu i terminu, dzień bez wolnych godzin, „Przyjdę bez rezerwacji”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await doWniosku(page);
    await page.locator('[data-akcja=zmien-termin-dowod]').click();
    await expect(h1(page)).toHaveText('Zmień urząd lub termin');
    await expect(page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=powstania]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-akcja=zapisz-termin-dowod][aria-current=true]')).toHaveText('9:20');
    await zrzut(page, 'Z-005-4-2-termin.png');

    await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="04.12.2026"]').click();
    await expect(ekran(page)).toContainText('Brak wolnych godzin online w tym dniu.');
    await expect(ekran(page)).toContainText(/Masz czas do 28\sgrudnia 2026/);
    await zrzut(page, 'Z-005-4-2-termin-brak.png');

    await page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=zgody]').click();
    await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="04.12.2026"]').click();
    await page.locator('[data-akcja=zapisz-termin-dowod]', { hasText: '10:25' }).click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
    await expect(page.locator('.wizyta')).toContainText(/piątek, 4\sgrudnia 2026\sr., godz.\s10:25/);
    await expect(page.locator('.wizyta')).toContainText('os. Zgody 2');
    expect((await stan(page)).wniosekDowod.wizyta).toEqual({ urzad: 'zgody', data: '04.12.2026', godzina: '10:25' });

    await page.locator('[data-akcja=zmien-termin-dowod]').click();
    await page.locator('[data-akcja=bez-rezerwacji-dowod]').click();
    await expect(page.locator('.wizyta')).toContainText('Bez rezerwacji');
    expect((await stan(page)).wniosekDowod.wizyta).toBeNull();
    bezBledow(z);
  });
});

test.describe('P4 / 4.3–4.4: podsumowanie, wysyłka, oś czasu', () => {
  test('podsumowanie z ostrzeżeniem o 30 dniach → biometria → oś czasu 4 etapów', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await doWniosku(page);
    await zrobZdjecie(page);
    await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
    await expect(h1(page)).toHaveText('Potwierdź wniosek o nowy dowód');
    const dl = page.locator('#ekran dl.dane').first();
    await expect(dl).toContainText('Urząd Miasta Krakowa, al. Powstania Warszawskiego 10');
    await expect(dl).toContainText('0 zł');
    await expect(dl).toContainText('Tak');
    await expect(dl).toContainText('02.12.2026, 09:20');
    await expect(page.locator('.uwaga-blok')).toContainText(/Złóż odciski palców do 28\sgrudnia 2026\sr\./);
    await expect(page.locator('.uwaga-blok')).toContainText('wniosek wygaśnie');
    await expect(page.locator('.potwierdzenie h3')).toHaveText(['Odbiorca', 'Jak wyślemy', 'Jakie dane przekażemy', 'Co się stanie potem']);
    await zrzut(page, 'Z-005-4-3-potwierdzenie.png');
    await zrzutCalegoEkranu(page, 'Z-005-4-3-potwierdzenie-calosc.png');

    await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('input')).toHaveCount(0);   // bez wpisywania numeru wniosku
    const etapy = page.locator('.os-czasu > li');
    await expect(etapy).toHaveCount(4);
    await expect(etapy.locator('h3')).toHaveText([/Wniosek wysłany/, /Złóż odciski palców w\surzędzie/, /Produkcja dokumentu/, /Gotowy do odbioru/]);
    await expect(etapy.nth(0)).toContainText('Gotowe');
    await expect(etapy.nth(1)).toContainText('Trwa');
    await expect(etapy.nth(1)).toContainText(/środa, 2\sgrudnia 2026\sr., godz.\s9:20/);
    await expect(etapy.nth(1)).toContainText('stanowisko 4');
    await expect(etapy.nth(1)).toContainText(/Termin ostateczny: 28\sgrudnia 2026/);
    await expect(etapy.nth(1).locator('[data-akcja=kalendarz-dowod]')).toHaveText(/Dodaj wizytę do\skalendarza/);
    await expect(etapy.nth(1).locator('[data-akcja=zmien-termin-dowod]')).toHaveText(/Zmień termin/);
    await expect(etapy.nth(3)).toContainText('Czeka');
    await zrzut(page, 'Z-005-4-4-os-czasu.png');
    await zrzutCalegoEkranu(page, 'Z-005-4-4-os-czasu-calosc.png');

    // Start: karta zmienia się w sprawę w toku
    await page.locator('[data-akcja=na-start]').click();
    await expect(kartaDowodu(page)).toContainText('Czeka na odciski palców');
    await expect(kartaDowodu(page).locator('.przycisk.glowny')).toHaveText('Zobacz postęp sprawy');
    await zrzut(page, 'Z-005-4-4-start-po.png');

    // Sprawy: lista i szczegóły
    await idzZakladka(page, 'sprawy');
    await expect(page.locator('#ekran [data-akcja=otworz-sprawe][data-arg=dowod]')).toContainText('Nowy dowód osobisty');
    await page.locator('#ekran [data-akcja=otworz-sprawe][data-arg=dowod]').click();
    await expect(h1(page)).toHaveText('Nowy dowód osobisty');
    await expect(ekran(page)).toContainText('RDO/1261/2026/31904');
    // szczegóły mDowodu nie proponują już nowego wniosku
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=dokument][data-arg=mdowod]').click();
    await expect(page.locator('[data-akcja=start-dowod]')).toHaveCount(0);
    bezBledow(z);
  });

  test('plik .ics z wizytą: poprawna treść i godzina (09:20 w Warszawie = 08:20 UTC)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await wyslij(page);
    const [plik] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-akcja=kalendarz-dowod]').click()
    ]);
    expect(plik.suggestedFilename()).toBe('wizyta-dowod-2026-12-02.ics');
    const surowa = readFileSync(await plik.path(), 'utf8');
    // wiersze najwyżej 75 bajtów (RFC 5545); do sprawdzenia treści sklejamy kontynuacje
    for (const w of surowa.split('\r\n')) expect(Buffer.byteLength(w)).toBeLessThanOrEqual(75);
    const tresc = surowa.replace(/\r\n /g, '');
    expect(tresc).toContain('BEGIN:VCALENDAR\r\n');
    expect(tresc).toContain('DTSTART:20261202T082000Z');
    expect(tresc).toContain('DTEND:20261202T083000Z');
    expect(tresc).toContain('SUMMARY:Odciski palców do nowego dowodu');
    expect(tresc).toContain('LOCATION:Urząd Miasta Krakowa\\, al. Powstania Warszawskiego 10\\, Kraków');
    expect(tresc).toContain('TRIGGER:-P1D');
    expect(tresc).toContain('SEQUENCE:0');
    expect(tresc).toContain('END:VCALENDAR');
    await expect(page.locator('#komunikat')).toContainText('Plik z wizytą jest w Pobranych');
    bezBledow(z);
  });

  test('„Zmień termin” po wysłaniu zmienia wizytę na osi czasu i na Start', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await wyslij(page);
    await page.locator('.os-czasu [data-akcja=zmien-termin-dowod]').click();
    await expect(h1(page)).toHaveText('Zmień urząd lub termin');
    await expect(page.locator('[data-akcja=bez-rezerwacji-dowod]')).toHaveCount(0);
    await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="03.12.2026"]').click();
    await page.locator('[data-akcja=zapisz-termin-dowod]', { hasText: '11:30' }).click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany');
    await expect(page.locator('.os-czasu > li').nth(1)).toContainText(/czwartek, 3\sgrudnia 2026\sr., godz.\s11:30/);
    await expect(page.locator('#komunikat')).toContainText(/Zmieniliśmy termin wizyty na czwartek, 3\sgrudnia/);
    await page.locator('[data-akcja=na-start]').click();
    await expect(kartaDowodu(page)).toContainText(/w\sczwartek, 3\sgrudnia 2026\sr., o\s11:30/);
    bezBledow(z);
  });

  test('Panel pokazu: „Pokaż: po wizycie” przesuwa oś czasu do „Gotowy do odbioru”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    // przed wysłaniem przełącznika nie ma
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await expect(page.locator('#warstwy [data-akcja=demo-po-wizycie]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await wyslij(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    const p = page.locator('#warstwy [data-akcja=demo-po-wizycie]');
    await expect(p).toHaveAttribute('aria-pressed', 'false');
    await p.click();
    await expect(p).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    const etapy = page.locator('.os-czasu > li');
    for (let i = 0; i < 4; i++) await expect(etapy.nth(i)).toContainText('Gotowe');
    await expect(etapy.nth(3)).toContainText(/Odbierz go w\sUrzędzie Miasta Krakowa/);
    await expect(etapy.nth(3)).toContainText('kod PUK');
    await expect(etapy.nth(1).locator('h3')).toHaveText(/Odciski palców złożone/);
    await expect(page.locator('[data-akcja=kalendarz-dowod]')).toHaveCount(0);
    await zrzutCalegoEkranu(page, 'Z-005-4-4-po-wizycie.png');
    await page.locator('[data-akcja=na-start]').click();
    await expect(kartaDowodu(page)).toContainText('Gotowy do odbioru');
    await expect(kartaDowodu(page)).toHaveClass(/ok/);
    await zrzut(page, 'Z-005-4-4-start-po-wizycie.png');
    bezBledow(z);
  });

  test('desktop: przełącznik „po wizycie” w Panelu pokazu obok ramki', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await wyslij(page);
    const p = page.locator('#panel-pokazu [data-akcja=demo-po-wizycie]');
    await expect(p).toBeVisible();
    await p.click();
    await expect(page.locator('.os-czasu > li').nth(3)).toContainText('Gotowe');
    await expect(p).toBeFocused();
    await zrzut(page, 'Z-005-panel-po-wizycie-1280.png');
    bezBledow(z);
  });

  test('kod PIN zamiast biometrii; reset pokazu przywraca kartę „wygasa za 48 dni”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await doWniosku(page);
    await zrobZdjecie(page);
    await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
    await page.locator('[data-akcja=wyslij-dowod][data-arg=pin]').click();
    await page.locator('#pin').fill('1357');
    await page.keyboard.press('Enter');
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany');
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=jan]').click();
    await expect(kartaDowodu(page).locator('h3')).toHaveText(/wygasa za 48\sdni/);
    bezBledow(z);
  });

  test('ze szczegółów mDowodu („Złóż wniosek o nowy dowód”) wniosek otwiera się w zakładce Dokumenty', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=dokument][data-arg=mdowod]').click();
    await page.locator('#ekran [data-akcja=start-dowod]').click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
    await expect(h1(page)).not.toHaveText(ZASTEPCZY);
    await page.locator('#ekran button.wstecz').click();
    await expect(h1(page)).toHaveText('mDowód');
    bezBledow(z);
  });
});

test.describe('P4: dostępność i układ', () => {
  for (const prosciej of [false, true]) {
    test(`cele dotykowe i brak poziomego przewijania (${prosciej ? 'Prościej' : 'zwykły'})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, 'jan');
      await ustawTryb(page, prosciej);
      const min = prosciej ? 56 : 48;
      const bledy = [];
      await doWniosku(page);
      await zrobZdjecie(page, 'galeria');
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      await page.locator('[data-akcja=zmien-termin-dowod]').click();
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      if (prosciej) {
        await page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));
        await zrzutCalegoEkranu(page, 'Z-005-termin-prosciej.png');
      }
      await page.locator('#ekran button.wstecz').click();
      await zrobZdjecie(page, 'aparat');
      await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
      await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      expect(bledy).toEqual([]);
      bezBledow(z);
    });
  }
});
