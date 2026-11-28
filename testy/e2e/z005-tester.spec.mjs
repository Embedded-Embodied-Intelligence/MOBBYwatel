// Z-005, tester e2e: przepływ 4 (Jan, wymiana dowodu). SPEC 7/P4, 7/Wspólne, AUDYT B2 4.1–4.4.
// Uzupełnia z005-dowod.spec.mjs: fokus po każdej akcji, aria, klawiatura, 320 px, spójność danych, wyścigi, .ics w innej strefie.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom
} from './pomocnicze.mjs';

const P = 'Z-005-tester-';
const kartaDowodu = (page) => page.locator('#ekran .karta-sprawy', { hasText: /dowód/i }).first();
const aparat = (page) => page.locator('#ekran [data-akcja=zdjecie-dowod][data-arg=aparat]');
const galeria = (page) => page.locator('#ekran [data-akcja=zdjecie-dowod][data-arg=galeria]');

/* opis aktywnego elementu: znacznik, data-akcja/arg, id, tekst */
const fokus = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'BODY';
  return `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''}${a.dataset.akcja ? `[${a.dataset.akcja}${a.dataset.arg ? `=${a.dataset.arg}` : ''}]` : ''} „${(a.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)}”`;
});

/* ucięte teksty: element z overflow ≠ visible lub ellipsis, którego treść nie mieści się w poziomie albo pionie */
const uciete = (page) => page.evaluate(() => {
  const wynik = [];
  const korzenie = [document.querySelector('#ekran'), document.querySelector('#warstwy .arkusz')].filter(Boolean);
  for (const k of korzenie) for (const el of k.querySelectorAll('*')) {
    if (!el.innerText || !el.innerText.trim()) continue;
    const cs = getComputedStyle(el);
    const ukrywa = cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none';
    if (!ukrywa || el === k || el.classList.contains('arkusz-tresc') || el.closest('.niewidoczne')) continue;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
      wynik.push(`${el.tagName.toLowerCase()}.${el.className} „${el.innerText.replace(/\s+/g, ' ').slice(0, 40)}” ${el.scrollWidth}×${el.scrollHeight} > ${el.clientWidth}×${el.clientHeight}`);
    }
  }
  return wynik;
});

/* jedna miara układu na ekranie: cele, poziome przewijanie, ucięte teksty */
async function uklad(page, min, gdzie, bledy) {
  for (const b of [...await zmierzCele(page, min), ...await zmierzPoziom(page), ...await uciete(page)]) bledy.push(`${gdzie}: ${b}`);
}

async function doWniosku(page) {
  await kartaDowodu(page).locator('.przycisk.glowny', { hasText: 'Złóż wniosek o nowy dowód' }).click();
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
}

async function zrobZdjecie(page, zrodlo = 'aparat') {
  await page.locator(`#ekran [data-akcja=zdjecie-dowod][data-arg=${zrodlo}]`).click();
  await expect(page.locator('.kryteria li')).toHaveCount(3, { timeout: 3000 });
  await page.waitForTimeout(50);
}

async function doPodsumowania(page) {
  await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
  await expect(h1(page)).toHaveText('Potwierdź wniosek o nowy dowód');
}

async function wyslijBiometria(page) {
  await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
}

async function wyslij(page) {
  await doWniosku(page);
  await zrobZdjecie(page);
  await doPodsumowania(page);
  await wyslijBiometria(page);
}

const ukryjKomunikat = (page) => page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));

/* ---------- pełny przepływ 390×844 w obu trybach: zrzuty, fokus, cele, układ ---------- */
for (const prosciej of [false, true]) {
  const tryb = prosciej ? 'prosciej' : 'zwykly';
  test(`390: pełny przepływ (${tryb}) — fokus po każdej akcji, cele ${prosciej ? 56 : 48} px, bez uciętych tekstów`, async ({ page }) => {
    const z = obserwuj(page);
    const min = prosciej ? 56 : 48;
    const bledy = [];
    await zaladuj(page, 'jan');
    await ustawTryb(page, prosciej);
    await ukryjKomunikat(page);
    await uklad(page, min, 'Start', bledy);
    await zrzut(page, `${P}4-1-start-${tryb}.png`);

    await doWniosku(page);
    await expect(h1(page), 'fokus na h1 wniosku').toBeFocused();
    await uklad(page, min, 'Wniosek', bledy);
    await zrzutCalegoEkranu(page, `${P}4-2-wniosek-${tryb}.png`);

    // zdjęcie z galerii: w trakcie sprawdzania i po nim
    await galeria(page).click();
    await expect(page.locator('#ekran .zdjecie-wiersz', { hasText: 'Sprawdzamy zdjęcie' })).toBeVisible();
    const fokusWTrakcie = await fokus(page);
    await zrzut(page, `${P}4-2-zdjecie-sprawdzanie-${tryb}.png`, { czekaj: 0 });
    await expect(page.locator('.kryteria li')).toHaveCount(3, { timeout: 3000 });
    await page.waitForTimeout(50);
    expect.soft(fokusWTrakcie, 'fokus w trakcie sprawdzania zdjęcia nie spada na <body>').not.toBe('BODY');
    await expect(aparat(page), 'po zdjęciu z cieniem fokus na „Zrób zdjęcie”').toBeFocused();
    await expect(page.locator('.blad-blok')).toContainText('Na zdjęciu widać cień na twarzy.');
    await page.locator('#zdjecie-dowod').scrollIntoViewIfNeeded();
    await uklad(page, min, 'Wniosek / cień', bledy);
    await zrzut(page, `${P}4-2-zdjecie-cien-${tryb}.png`);

    // próba wysłania z cieniem
    await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
    await expect(aparat(page)).toBeFocused();
    await expect(aparat(page)).toBeInViewport();

    // zdjęcie z aparatu
    await aparat(page).click();
    await expect(page.locator('.kryteria li.ton-ok')).toHaveCount(3, { timeout: 3000 });
    await page.waitForTimeout(50);
    await expect(aparat(page), 'po dobrym zdjęciu fokus na „Zrób zdjęcie”').toBeFocused();
    await zrzut(page, `${P}4-2-zdjecie-dobre-${tryb}.png`);

    // podpis osobisty: klawiaturą (spacja) i fokus zostaje
    await page.locator('#podpis-dowod').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#podpis-dowod')).not.toBeChecked();
    await expect(page.locator('#podpis-dowod')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#podpis-dowod')).toBeChecked();

    // wybór terminu
    await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
    await expect(h1(page)).toHaveText('Zmień urząd lub termin');
    await expect(h1(page)).toBeFocused();
    await ukryjKomunikat(page);
    await uklad(page, min, 'Termin', bledy);
    await zrzutCalegoEkranu(page, `${P}4-2-termin-${tryb}.png`);
    await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="04.12.2026"]').click();
    await expect(page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="04.12.2026"]')).toBeFocused();
    await expect(ekran(page)).toContainText('Brak wolnych godzin online w tym dniu.');
    await uklad(page, min, 'Termin / brak', bledy);
    await zrzutCalegoEkranu(page, `${P}4-2-termin-brak-${tryb}.png`);
    await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="02.12.2026"]').click();
    await page.locator('[data-akcja=zapisz-termin-dowod][data-arg="powstania|02.12.2026|09:20"]').click();
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
    await expect(h1(page)).toBeFocused();

    await doPodsumowania(page);
    await expect(h1(page)).toBeFocused();
    await uklad(page, min, 'Podsumowanie', bledy);
    await zrzutCalegoEkranu(page, `${P}4-3-podsumowanie-${tryb}.png`);

    // Face ID
    await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
    await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
    await expect(page.locator('#faceid-tekst')).toBeFocused();
    await zrzut(page, `${P}4-3-faceid-${tryb}.png`, { czekaj: 300 });
    await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();
    await ukryjKomunikat(page);
    await uklad(page, min, 'Oś czasu', bledy);
    await zrzutCalegoEkranu(page, `${P}4-4-os-czasu-${tryb}.png`);

    // po wizycie (arkusz Panelu pokazu na telefonie)
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    const p = page.locator('#warstwy [data-akcja=demo-po-wizycie]');
    await p.click();
    await expect(p).toHaveAttribute('aria-pressed', 'true');
    await expect(p, 'fokus zostaje na przełączniku').toBeFocused();
    await uklad(page, min, 'Arkusz pokazu', bledy);
    await zrzut(page, `${P}panel-arkusz-po-wizycie-${tryb}.png`);
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    await ukryjKomunikat(page);
    await zrzutCalegoEkranu(page, `${P}4-4-po-wizycie-${tryb}.png`);
    await page.locator('[data-akcja=na-start]').click();
    await ukryjKomunikat(page);
    await uklad(page, min, 'Start po wizycie', bledy);
    await zrzut(page, `${P}start-po-wizycie-${tryb}.png`);

    expect(bledy).toEqual([]);
    bezBledow(z);
  });
}

/* ---------- 320 px: brak poziomego przewijania i uciętych tekstów na każdym ekranie ---------- */
for (const prosciej of [false, true]) {
  test(`320 px (${prosciej ? 'Prościej' : 'zwykły'}): bez poziomego przewijania i uciętych tekstów`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const z = obserwuj(page);
    const bledy = [];
    const tryb = prosciej ? 'prosciej' : 'zwykly';
    await zaladuj(page, 'jan');
    await ustawTryb(page, prosciej);
    await ukryjKomunikat(page);
    await uklad(page, 0, 'Start', bledy);
    await doWniosku(page);
    await zrobZdjecie(page, 'galeria');
    await uklad(page, 0, 'Wniosek', bledy);
    await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
    await uklad(page, 0, 'Termin', bledy);
    await zrzutCalegoEkranu(page, `${P}320-termin-${tryb}.png`);
    await page.locator('[data-akcja=zapisz-termin-dowod]').first().click();
    await zrobZdjecie(page, 'aparat');
    await zrzutCalegoEkranu(page, `${P}320-wniosek-${tryb}.png`);
    await doPodsumowania(page);
    await uklad(page, 0, 'Podsumowanie', bledy);
    await wyslijBiometria(page);
    await ukryjKomunikat(page);
    await uklad(page, 0, 'Oś czasu', bledy);
    await zrzutCalegoEkranu(page, `${P}320-os-czasu-${tryb}.png`);
    expect(bledy).toEqual([]);
    bezBledow(z);
  });
}

/* ---------- 1280×1000: Panel pokazu po lewej ---------- */
test('1280: Panel pokazu po lewej; przełącznik „po wizycie” dopiero po wysłaniu; Face ID blokuje panel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  const panel = page.locator('#panel-pokazu');
  const telefon = page.locator('#telefon');
  const rp = await panel.boundingBox();
  const rt = await telefon.boundingBox();
  expect(rp.x + rp.width).toBeLessThanOrEqual(rt.x);
  await expect(panel.locator('[data-akcja=demo-po-wizycie]')).toHaveCount(0);
  await zrzut(page, `${P}1280-start.png`);
  await doWniosku(page);
  await expect(panel.locator('[data-akcja=demo-po-wizycie]')).toHaveCount(0);
  await zrobZdjecie(page);
  await zrzut(page, `${P}1280-wniosek.png`);
  await doPodsumowania(page);
  await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
  // w trakcie Face ID zmiana osoby w panelu nie jest możliwa
  await expect(panel).toHaveJSProperty('inert', true);
  await panel.locator('[data-akcja=wybierz-osobe][data-arg=marta]').click({ force: true, timeout: 1000 }).catch(() => {});
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
  expect((await stan(page)).osoba).toBe('jan');
  const p = panel.locator('[data-akcja=demo-po-wizycie]');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('aria-pressed', 'false');
  await zrzut(page, `${P}1280-os-czasu.png`);
  // klawiaturą
  await p.focus();
  await page.keyboard.press('Enter');
  await expect(p).toHaveAttribute('aria-pressed', 'true');
  await expect(p).toBeFocused();
  await expect(page.locator('.os-czasu > li').nth(3)).toContainText('Gotowe');
  await zrzut(page, `${P}1280-po-wizycie.png`);
  await page.keyboard.press('Space');
  await expect(p).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.os-czasu > li').nth(1)).toContainText('Trwa');
  bezBledow(z);
});

/* ---------- aria: urzędy, dni, godziny ---------- */
test('termin: aria-pressed na urzędach i dniach, nazwy przycisków godzin, obsługa klawiaturą', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  const urzedy = page.locator('[data-akcja=wybierz-urzad-dowod]');
  const dni = page.locator('[data-akcja=wybierz-dzien-dowod]');
  await expect(urzedy).toHaveCount(3);
  await expect(urzedy.filter({ has: page.locator('[aria-pressed]') })).toHaveCount(0);
  expect(await urzedy.evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed')))).toEqual(['true', 'false', 'false']);
  expect(await dni.evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed')))).toEqual(['true', 'false', 'false', 'false']);
  // nazwy dostępne
  await expect(urzedy.nth(0)).toHaveAccessibleName(/al\. Powstania Warszawskiego 10.*Urząd Miasta Krakowa/);
  await expect(dni.nth(0)).toHaveAccessibleName(/środa,\s2\sgrudnia\s2026\sr\.,\s3\swolne\sterminy/);
  await expect(dni.nth(2)).toHaveAccessibleName(/piątek,\s4\sgrudnia\s2026\sr\.,\sbrak\swolnych\sterminów/);
  const godz = page.locator('[data-akcja=zapisz-termin-dowod]');
  await expect(godz).toHaveCount(3);
  await expect(godz.nth(0)).toHaveAccessibleName(/^środa,\s2\sgrudnia\s2026\sr\.,\sgodz\.\s9:20,\swybrany\stermin$/);
  await expect(godz.nth(1)).toHaveAccessibleName(/^środa,\s2\sgrudnia\s2026\sr\.,\sgodz\.\s10:05$/);
  for (let i = 0; i < 3; i++) {
    const widoczny = (await godz.nth(i).innerText()).trim();
    const nazwa = await godz.nth(i).getAttribute('aria-label');
    expect.soft(nazwa.includes(widoczny), `godzina: widoczny tekst „${widoczny}” zawarty w nazwie „${nazwa}” (WCAG 2.5.3)`).toBe(true);
  }
  void 0;
  // etykieta widoczna zawarta w nazwie dostępnej (WCAG 2.5.3)
  const dzienWidoczny = (await dni.nth(0).innerText()).replace(/\s+/g, ' ').trim();
  const dzienNazwa = await dni.nth(0).getAttribute('aria-label');
  expect.soft(dzienNazwa.toLowerCase().includes(dzienWidoczny.split(' ')[0].toLowerCase()),
    `widoczny tekst dnia „${dzienWidoczny}” zawarty w nazwie „${dzienNazwa}”`).toBe(true);

  // klawiatura: Tab dochodzi do urzędu, Enter wybiera, fokus zostaje
  await urzedy.nth(2).focus();
  await page.keyboard.press('Enter');
  await expect(urzedy.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(urzedy.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(urzedy.nth(2)).toBeFocused();
  // wielicka 02.12 = brak; domyślny dzień po zmianie urzędu
  await expect(dni.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(ekran(page)).toContainText('Brak wolnych godzin online w tym dniu.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  // kolejny Tab trafia na dni (kolejność DOM)
  await dni.nth(1).focus();
  await page.keyboard.press('Space');
  await expect(dni.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(dni.nth(1)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-akcja=zapisz-termin-dowod]').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
  await expect(page.locator('.wizyta')).toContainText(/czwartek, 3\sgrudnia 2026\sr., godz.\s0?9:50/);
  await expect(page.locator('.wizyta')).toContainText('ul. Wielicka 28a');
  bezBledow(z);
});

/* ---------- stan wyboru w ekranie terminu nie może „przeciekać” po Wróć bez zapisu ---------- */
test('termin: wybór urzędu bez zapisania godziny nie zostaje po Wróć', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=zgody]').click();
  await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="07.12.2026"]').click();
  await page.locator('#ekran button.wstecz').click();
  await expect(page.locator('.wizyta')).toContainText('al. Powstania Warszawskiego 10');
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await zrzut(page, `${P}termin-po-wroc.png`);
  await expect(page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=powstania]'),
    'po ponownym wejściu zaznaczony jest zapisany urząd (Powstania), nie porzucony wybór').toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="02.12.2026"]')).toHaveAttribute('aria-pressed', 'true');
  bezBledow(z);
});

test('termin: porzucony wybór nie przetrwa „Zacznij pokaz od nowa”', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=wielicka]').click();
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=jan]').click();
  await doWniosku(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await expect(page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=powstania]')).toHaveAttribute('aria-pressed', 'true');
  bezBledow(z);
});

/* ---------- spójność urzędu, daty i godziny między ekranami ---------- */
test('spójność: os. Zgody 2, 04.12.2026 10:25 — wniosek, podsumowanie, oś czasu, Start, Sprawy, .ics, po wizycie', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await zrobZdjecie(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await page.locator('[data-akcja=wybierz-urzad-dowod][data-arg=zgody]').click();
  await page.locator('[data-akcja=wybierz-dzien-dowod][data-arg="04.12.2026"]').click();
  await page.locator('[data-akcja=zapisz-termin-dowod]', { hasText: '10:25' }).click();
  // zdjęcie przetrwało wyjście do terminu
  await expect(page.locator('.kryteria li.ton-ok')).toHaveCount(3);
  await expect(page.locator('.wizyta')).toContainText(/piątek, 4\sgrudnia 2026\sr., godz.\s10:25/);
  await doPodsumowania(page);
  await zrzutCalegoEkranu(page, `${P}spojnosc-podsumowanie.png`);
  const dl = page.locator('#ekran dl.dane').first();
  await expect(dl).toContainText('04.12.2026, 10:25');
  await expect.soft(ekran(page), 'podsumowanie pokazuje wybrany adres urzędu').toContainText('os. Zgody 2');
  await expect(page.locator('.potwierdzenie')).toContainText('Termin wizyty: 04.12.2026, 10:25');
  await wyslijBiometria(page);
  const e2 = page.locator('.os-czasu > li').nth(1);
  await expect(e2).toContainText(/04\.12\.2026, 10:25|4\sgrudnia 2026\sr\.,\sgodz\.\s10:25/);
  await expect(e2).toContainText('os. Zgody 2');
  await expect(e2).toContainText('stanowisko 2');
  const [plik] = await Promise.all([page.waitForEvent('download'), page.locator('[data-akcja=kalendarz-dowod]').click()]);
  expect(plik.suggestedFilename()).toBe('wizyta-dowod-2026-12-04.ics');
  const ics = readFileSync(await plik.path(), 'utf8');
  expect(ics).toContain('DTSTART:20261204T092500Z');
  expect(ics).toContain('LOCATION:Urząd Miasta Krakowa\\, os. Zgody 2\\, Kraków');
  expect(ics.replace(/\r\n /g, '')).toMatch(/DESCRIPTION:[^\r\n]*Stanowisko 2\./);
  await page.locator('[data-akcja=na-start]').click();
  await expect(kartaDowodu(page)).toContainText(/4\sgrudnia 2026\sr\.,.*10:25/);
  await expect(kartaDowodu(page)).toContainText('os. Zgody 2');
  await idzZakladka(page, 'sprawy');
  await expect(page.locator('#ekran [data-akcja=otworz-sprawe][data-arg=dowod]')).toContainText(/Odciski palców w urzędzie|Czeka na odciski palców/);
  await page.locator('#ekran [data-akcja=otworz-sprawe][data-arg=dowod]').click();
  await expect(ekran(page)).toContainText('RDO/1261/2026/31904');
  await expect(ekran(page)).toContainText('28.11.2026');
  await expect(page.locator('.os-czasu > li').nth(1)).toContainText('os. Zgody 2');
  await zrzutCalegoEkranu(page, `${P}sprawy-szczegoly.png`);
  // po wizycie: Start i oś czasu
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=demo-po-wizycie]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.os-czasu > li').nth(1)).toContainText(/04\.12\.2026|4\sgrudnia 2026/);
  await expect(page.locator('#ekran .podtytul')).toContainText('Gotowy do odbioru');
  await idzZakladka(page, 'start');
  await expect(kartaDowodu(page)).toContainText('os. Zgody 2');
  bezBledow(z);
});

test('bez rezerwacji: podsumowanie, oś czasu „Zarezerwuj termin”, po wizycie — bez wymyślonego adresu', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await zrobZdjecie(page);
  await page.locator('#ekran [data-akcja=zmien-termin-dowod]').click();
  await page.locator('[data-akcja=bez-rezerwacji-dowod]').click();
  await expect(h1(page)).toBeFocused();
  await expect(page.locator('.wizyta')).toContainText('Bez rezerwacji');
  await doPodsumowania(page);
  await expect(page.locator('#ekran dl.dane').first()).toContainText(/bez rezerwacji/i);
  await expect(page.locator('.uwaga-blok')).toContainText(/28\sgrudnia 2026/);
  await zrzutCalegoEkranu(page, `${P}bez-rezerwacji-podsumowanie.png`);
  await wyslijBiometria(page);
  await expect(page.locator('[data-akcja=kalendarz-dowod]')).toHaveCount(0);
  await expect(page.locator('.os-czasu [data-akcja=zmien-termin-dowod]')).toHaveText(/Zarezerwuj termin/);
  await zrzutCalegoEkranu(page, `${P}bez-rezerwacji-os-czasu.png`);
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=demo-po-wizycie]').click();
  await page.keyboard.press('Escape');
  await page.locator('[data-akcja=na-start]').click();
  await zrzut(page, `${P}bez-rezerwacji-start-po-wizycie.png`);
  // bez rezerwacji: adres na Start po wizycie = adres pokazany we wniosku/podsumowaniu (albo żaden)
  const s = await stan(page);
  const adres = s.wniosekDowod.urzad ? { powstania: 'al. Powstania Warszawskiego 10', zgody: 'os. Zgody 2', wielicka: 'ul. Wielicka 28a' }[s.wniosekDowod.urzad] : null;
  if (adres) await expect(kartaDowodu(page)).toContainText(adres);
  else await expect.soft(kartaDowodu(page), 'bez rezerwacji i bez wybranego urzędu Start nie podaje wymyślonego adresu').not.toContainText('al. Powstania Warszawskiego 10');
  bezBledow(z);
});

/* ---------- .ics: godzina 09:20 czasu warszawskiego niezależnie od strefy przeglądarki ---------- */
for (const strefa of ['Europe/Warsaw', 'Europe/London', 'America/New_York']) {
  test.describe(`.ics w strefie ${strefa}`, () => {
    test.use({ timezoneId: strefa });
    test(`DTSTART = 09:20 w Warszawie (${strefa})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, 'jan');
      await wyslij(page);
      const [plik] = await Promise.all([page.waitForEvent('download'), page.locator('[data-akcja=kalendarz-dowod]').click()]);
      const ics = readFileSync(await plik.path(), 'utf8');
      // 09:20 w Warszawie 02.12.2026 (CET, UTC+1) = 08:20 UTC; dopuszczalne także TZID=Europe/Warsaw:20261202T092000
      const ok = ics.includes('DTSTART:20261202T082000Z') || ics.includes('DTSTART;TZID=Europe/Warsaw:20261202T092000');
      expect(ok, `DTSTART w pliku: ${ics.match(/DTSTART[^\r\n]*/)?.[0]}`).toBe(true);
      // oś czasu i karta pokazują 09:20 bez względu na strefę
      await expect(page.locator('.os-czasu > li').nth(1)).toContainText(/02\.12\.2026, 09:20|2\sgrudnia 2026\sr\.,\sgodz\.\s0?9:20/);
      bezBledow(z);
    });
  });
}

test('.ics: zgodność z RFC 5545 (CRLF, linie ≤ 75 oktetów, wymagane pola)', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await wyslij(page);
  const [plik] = await Promise.all([page.waitForEvent('download'), page.locator('[data-akcja=kalendarz-dowod]').click()]);
  const ics = readFileSync(await plik.path(), 'utf8');
  expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true);
  for (const pole of ['UID:', 'DTSTAMP:', 'DTSTART:', 'DTEND:', 'SUMMARY:', 'BEGIN:VALARM', 'ACTION:DISPLAY']) expect(ics).toContain(pole);
  expect(ics).toMatch(/DTSTAMP:20261128T\d{6}Z/);
  const dlugie = ics.split('\r\n').filter((l) => Buffer.byteLength(l, 'utf8') > 75);
  expect.soft(dlugie, 'linie dłuższe niż 75 oktetów (RFC 5545 3.1 wymaga zawijania)').toEqual([]);
  bezBledow(z);
});

/* ---------- wyścigi ---------- */
test('wyścig: Wróć w trakcie sprawdzania zdjęcia i ponowne otwarcie wniosku nie dodaje zdjęcia samo', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await galeria(page).click();
  await page.locator('#ekran button.wstecz').click();
  await doWniosku(page);
  await expect(aparat(page)).toBeVisible();
  await page.waitForTimeout(1000);
  await zrzut(page, `${P}wyscig-zdjecie-po-wroc.png`);
  await expect.soft(page.locator('.kryteria'), 'zdjęcie nie pojawia się bez akcji użytkownika').toHaveCount(0);
  await expect(h1(page), 'fokus nie zostaje przeniesiony przez stary timer').toBeFocused();
  bezBledow(z);
});

test('wyścig (1280): zmiana osoby w trakcie sprawdzania zdjęcia', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await aparat(page).click();
  await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=marta]').click();
  await expect(h1(page)).toHaveText('Dzień dobry, Marto');
  const f0 = await fokus(page);
  await page.waitForTimeout(1000);
  expect(await fokus(page), 'fokus nie skacze po zakończeniu sprawdzania zdjęcia Jana').toBe(f0);
  await expect(page.locator('#ogloszenie'), 'czytnik nie ogłasza wyniku zdjęcia Jana u Marty').not.toContainText('Zdjęcie spełnia');
  await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=jan]').click();
  await doWniosku(page);
  await expect(page.locator('.kryteria')).toHaveCount(0);
  bezBledow(z);
});

test('wyścig (1280): PIN otwarty, zmiana osoby w panelu zamyka arkusz i nic nie wysyła', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await zrobZdjecie(page);
  await doPodsumowania(page);
  await page.locator('[data-akcja=wyslij-dowod][data-arg=pin]').click();
  await expect(page.locator('#arkusz-tytul')).toBeFocused();
  await page.locator('#pin').fill('1234');
  await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=kacper]').click();
  await expect(arkusz(page)).toHaveCount(0);
  await expect(h1(page)).toHaveText('Dzień dobry, Kacprze');
  expect((await stan(page)).wniosekDowod.status).not.toBe('wyslany');
  bezBledow(z);
});

test('PIN: zły kod — błąd przy polu; Esc wraca fokusem na „Użyj kodu PIN”', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await zrobZdjecie(page);
  await doPodsumowania(page);
  await page.locator('[data-akcja=wyslij-dowod][data-arg=pin]').click();
  await page.locator('#pin').fill('12');
  await page.keyboard.press('Enter');
  await expect(page.locator('#pin')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#pin')).toBeFocused();
  await zrzut(page, `${P}pin-blad.png`);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-akcja=wyslij-dowod][data-arg=pin]')).toBeFocused();
  bezBledow(z);
});

/* ---------- wejście z Dokumentów i reset ---------- */
test('mDowód → wniosek → wysyłka w zakładce Dokumenty; Wróć z sukcesu; szczegóły po wysłaniu', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await idzZakladka(page, 'dokumenty');
  await page.locator('#ekran [data-akcja=dokument][data-arg=mdowod]').click();
  await zrzutCalegoEkranu(page, `${P}mdowod-szczegoly.png`);
  await page.locator('#ekran [data-akcja=start-dowod]').click();
  await expect(h1(page)).toHaveText('Wniosek o nowy dowód');
  await expect(h1(page)).toBeFocused();
  await expect(page.locator('#nawigacja [data-arg=dokumenty]')).toHaveAttribute('aria-current', 'page');
  await zrobZdjecie(page);
  await doPodsumowania(page);
  await wyslijBiometria(page);
  await expect(page.locator('#nawigacja [data-arg=dokumenty]')).toHaveAttribute('aria-current', 'page');
  await page.locator('#ekran button.wstecz').click();
  await expect(h1(page)).toHaveText('Dokumenty');
  await page.locator('#ekran [data-akcja=dokument][data-arg=mdowod]').click();
  await expect(page.locator('[data-akcja=start-dowod]')).toHaveCount(0);
  await zrzutCalegoEkranu(page, `${P}mdowod-po-wyslaniu.png`);
  // start-dowod po wysłaniu (np. z Startu) prowadzi do sprawy
  await idzZakladka(page, 'start');
  await expect(kartaDowodu(page).locator('.przycisk.glowny')).toHaveText('Zobacz postęp sprawy');
  bezBledow(z);
});

test('reset pokazu po wysłaniu i „po wizycie”: stan Jana wraca do początku', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await wyslij(page);
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=demo-po-wizycie]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
  await expect(h1(page)).toHaveText('Dzień dobry, Marto');
  const s = await stan(page);
  expect(s.wniosekDowod.status).not.toBe('wyslany');
  expect(s.wniosekDowod.poWizycie).toBeFalsy();
  expect(s.wniosekDowod.wizyta).toEqual({ urzad: 'powstania', data: '02.12.2026', godzina: '09:20' });
  expect(s.sprawy.find((x) => x.id === 'dowod')).toBeUndefined();
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await expect(page.locator('#warstwy [data-akcja=demo-po-wizycie]')).toHaveCount(0);
  await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=jan]').click();
  await expect(kartaDowodu(page).locator('h3')).toHaveText(/wygasa za 48\sdni/);
  await doWniosku(page);
  await expect(page.locator('.kryteria')).toHaveCount(0);
  await expect(page.locator('#podpis-dowod')).toBeChecked();
  bezBledow(z);
});

test('stan przetrwa przeładowanie: wysłany wniosek i oś czasu po F5', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await wyslij(page);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(kartaDowodu(page)).toContainText('Czeka na odciski palców');
  bezBledow(z);
});

/* ---------- treść: AUDYT B2 4.2–4.4 ---------- */
test('teksty: przyciski i nagłówki z AUDYT B2 4.2–4.4; jeden główny przycisk na karcie', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await expect(kartaDowodu(page).locator('.przycisk.glowny')).toHaveCount(1);
  await expect(kartaDowodu(page)).toContainText('Wniosek złożysz tutaj w 2 minuty');
  await doWniosku(page);
  await expect(page.locator('#ekran [data-akcja=zmien-termin-dowod]')).toHaveText(/Zmień urząd lub termin/);
  await expect(page.locator('[data-akcja=do-potwierdzenia-dowod]')).toHaveText('Sprawdź i wyślij wniosek');
  await expect(page.locator('#krok-wizyta')).toContainText('Wizyta na odciski palców');
  await zrobZdjecie(page);
  await doPodsumowania(page);
  await expect(page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]')).toHaveText(/Potwierdź biometrią i\swyślij/);
  await wyslijBiometria(page);
  await expect(ekran(page)).toContainText(/Twój nowy dowód\s—\spostęp sprawy/);
  await expect(page.locator('.os-czasu > li').nth(2)).toContainText(/do 30\sdni/);
  await expect(page.locator('.os-czasu > li').nth(3)).toContainText(/(stary|obecny) dowód/);
  bezBledow(z);
});

/* ---------- czytnik ekranu: komunikaty nie powtarzają się przy niezwiązanej zmianie ---------- */
test('a11y: role=alert z błędem zdjęcia nie jest wstawiany od nowa po zmianie podpisu', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await zrobZdjecie(page, 'galeria');
  await page.evaluate(() => { document.querySelector('.blad-blok').dataset.znacznik = 'pierwszy'; });
  await page.locator('#podpis-dowod').click();
  await expect(page.locator('.blad-blok')).toBeVisible();
  const ten_sam = await page.locator('.blad-blok').evaluate((el) => el.dataset.znacznik === 'pierwszy');
  expect.soft(ten_sam, 'blok role=alert podmieniony przez App.render — czytnik ponownie ogłosi „cień na twarzy” po kliknięciu podpisu').toBe(true);
  bezBledow(z);
});

test('„Sprawdź i wyślij” w trakcie sprawdzania zdjęcia daje informację zwrotną', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await aparat(page).click();
  await page.waitForTimeout(150);
  await page.locator('#ogloszenie').evaluate((el) => { el.textContent = ''; });
  await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
  await page.waitForTimeout(150);
  const ogl = await page.locator('#ogloszenie').innerText();
  const kom = await page.locator('#komunikat').innerText();
  expect.soft(`${ogl}${kom}`.trim(), 'klik bez żadnej reakcji (ani komunikatu, ani ogłoszenia)').not.toBe('');
  bezBledow(z);
});

test('podpis osobisty: tytuł i opis kafelka rozdzielone (wizualnie i w nazwie dostępnej)', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'jan');
  await doWniosku(page);
  await expect(page.locator('#podpis-dowod')).toHaveAccessibleName(/dowodzie[.,:\s]+Podpiszesz|dowodzie\.?$/);
  const tekst = await page.locator('label.kafelek-wyboru').innerText();
  expect.soft(tekst, 'w widocznym tekście „w dowodzie” i „Podpiszesz” nie mogą się zlewać').not.toMatch(/dowodziePodpiszesz/);
  bezBledow(z);
});
