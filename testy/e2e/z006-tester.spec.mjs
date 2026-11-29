// Z-006, tester e2e: przepływ 3 (Kacper, dziennik dostępu + kod 18+). SPEC 7/P3, 7/Wspólne, AUDYT B2 3.1–3.3.
// Uzupełnia z006-dziennik-18plus.spec.mjs: fokus, aria, klawiatura, ogłoszenia, timer w tle, wyścigi, 320/1280, numeracja UODO.
import { test, expect } from '@playwright/test';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, zrzutCalegoEkranu, idzZakladka, ustawTryb,
  stan, zmierzCele, zmierzPoziom, wybierzOsobe, zakladkaBtn, ZASTEPCZY
} from './pomocnicze.mjs';

const P = 'Z-006-tester-';
const DANE_OSOBOWE = ['Kacper', 'Zieliński', 'Zielinski', '06260562719', '05.06.2006', '2006-06-05', '050606', 'Gdańsk'];

const fokus = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'BODY';
  return `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''}${a.dataset.akcja ? `[${a.dataset.akcja}${a.dataset.arg ? `=${a.dataset.arg}` : ''}]` : ''} „${(a.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)}”`;
});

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

async function uklad(page, min, gdzie, bledy) {
  for (const b of [...await zmierzCele(page, min), ...await zmierzPoziom(page), ...await uciete(page)]) bledy.push(`${gdzie}: ${b}`);
}

const ukryjKomunikat = (page) => page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));

/* licznik aktywnych interwałów (wg opóźnienia) i zapis ogłoszeń w stałych regionach aria-live */
async function szpieg(page) {
  await page.addInitScript(() => {
    const aktywne = new Map();
    const si = window.setInterval, ci = window.clearInterval;
    window.setInterval = function (fn, ms, ...a) { const id = si.call(window, fn, ms, ...a); aktywne.set(id, ms); return id; };
    window.clearInterval = function (id) { aktywne.delete(id); return ci.call(window, id); };
    window.__interwaly = (ms) => [...aktywne.values()].filter((x) => x === ms).length;
    window.__ogloszenia = [];
    document.addEventListener('DOMContentLoaded', () => {
      for (const id of ['ogloszenie', 'komunikat']) {
        const el = document.getElementById(id);
        new MutationObserver(() => {
          const t = el.textContent.trim();
          if (t) window.__ogloszenia.push(`${id}: ${t}`);
        }).observe(el, { childList: true, characterData: true, subtree: true });
      }
    });
  });
}
const interwalyKodu = (page) => page.evaluate(() => window.__interwaly(250));
const ogloszenia = (page) => page.evaluate(() => window.__ogloszenia.slice());
const wyczyscOgloszenia = (page) => page.evaluate(() => { window.__ogloszenia.length = 0; });

async function doDziennikaZeStartu(page) {
  const karta = page.locator('#ekran .karta-sprawy', { hasText: 'Urząd sprawdził Twoje dane' });
  await expect(karta).toBeVisible();
  await expect(karta.locator('.przycisk.glowny')).toHaveCount(1);
  await karta.locator('.przycisk.glowny', { hasText: 'Zobacz, kto sprawdzał' }).click();
  await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
  await expect(h1(page)).toBeFocused();
  await expect(zakladkaBtn(page, 'prywatnosc')).toHaveAttribute('aria-current', 'page');
}

async function zglos(page, id, sposob = 'biometria') {
  const nag = page.locator(`[data-akcja=rozwin-wpis][data-arg=${id}]`);
  if ((await nag.getAttribute('aria-expanded')) !== 'true') await nag.click();
  await page.locator(`#wpis-${id} [data-akcja=zglos-wpis]`).click();
  await expect(h1(page)).toHaveText('Zgłoś sprawdzenie do UODO');
  await expect(h1(page)).toBeFocused();
  await page.locator(`[data-akcja=wyslij-uodo][data-arg="${id}|${sposob}"]`).click();
}

async function doKodu(page) {
  await idzZakladka(page, 'prywatnosc');
  await page.locator('#ekran [data-akcja=start-18plus]').click();
  await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
  await page.locator('[data-akcja=pokaz-kod-18]').click();
}

/* ---------- 390×844, oba tryby: pełny przepływ, zrzuty, fokus, cele, układ ---------- */
for (const prosciej of [false, true]) {
  const tryb = prosciej ? 'prosciej' : 'zwykly';
  test(`390: pełny przepływ P3 (${tryb})`, async ({ page }) => {
    const z = obserwuj(page);
    const min = prosciej ? 56 : 48;
    const bledy = [];
    await zaladuj(page, 'kacper');
    await ustawTryb(page, prosciej);
    await ukryjKomunikat(page);
    await zrzut(page, `${P}start-${tryb}.png`);

    // wejście 1: karta na Start
    await doDziennikaZeStartu(page);
    const filtry = page.locator('#ekran [data-akcja=filtr-dziennika]');
    await expect(page.getByRole('button', { name: /^Wszystkie\s*,\s*3$/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /^Urzędy i rejestry\s*,\s*2$/ })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: /^Zastrzeżenie PESEL\s*,\s*1$/ })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#ekran [role=group][aria-label="Pokaż wpisy"]')).toHaveCount(1);
    await zrzutCalegoEkranu(page, `${P}3-1-dziennik-${tryb}.png`);

    for (const id of ['gdansk', 'ubezpieczyciel', 'bank']) {
      const nag = page.locator(`[data-akcja=rozwin-wpis][data-arg=${id}]`);
      await expect(nag).toHaveAttribute('aria-controls', `wpis-${id}`);
      await nag.click();
      await expect(nag).toHaveAttribute('aria-expanded', 'true');
      await expect(nag, 'fokus zostaje na nagłówku wpisu').toBeFocused();
      await expect(page.locator(`#wpis-${id}`)).toBeVisible();
    }
    const sz = page.locator('#wpis-ubezpieczyciel');
    for (const t of ['Ubezpieczenia Bałtyckie S.A.', 'Centralna Ewidencja Pojazdów i Kierowców (CEPiK)', 'GD 2081X', 'Wycena polisy OC', '14.11.2026, 16:42']) await expect(sz).toContainText(t);
    await uklad(page, min, 'dziennik rozwinięty', bledy);
    await ukryjKomunikat(page);
    await zrzutCalegoEkranu(page, `${P}3-1-szczegoly-${tryb}.png`);

    // filtr: aria-pressed, fokus, liczba widocznych
    await filtry.nth(1).click();
    await expect(filtry.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(filtry.nth(0)).toHaveAttribute('aria-pressed', 'false');
    await expect(filtry.nth(1)).toBeFocused();
    await expect(page.locator('#ekran .wpis-dziennika')).toHaveCount(2);
    await zrzut(page, `${P}3-1-filtr-urzedy-${tryb}.png`);
    await filtry.nth(0).click();

    // zgłoszenie
    await zglos(page, 'gdansk');
    await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
    await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();
    await expect(ekran(page)).toContainText('UODO/2026/11842');
    await uklad(page, min, 'sukces UODO', bledy);
    await ukryjKomunikat(page);
    await zrzut(page, `${P}3-1-zgloszenie-sukces-${tryb}.png`);
    await page.locator('#ekran .przycisk.glowny', { hasText: 'Wróć do listy sprawdzeń' }).click();
    await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('.wpis-dziennika:has([data-arg=gdansk])')).toContainText('Zgłoszone');
    await expect(page.locator('#wpis-gdansk')).toContainText('Zgłosiłeś to sprawdzenie do UODO');
    await expect(page.locator('[data-akcja=rozwin-wpis][data-arg=gdansk]')).toHaveAccessibleName(/Zgłoszone/);
    await uklad(page, min, 'dziennik po zgłoszeniu', bledy);
    await zrzutCalegoEkranu(page, `${P}3-1-zgloszone-${tryb}.png`);

    // wejście 2: Prywatność → dwa wiersze
    await idzZakladka(page, 'prywatnosc');
    await idzZakladka(page, 'prywatnosc');   // ponowne dotknięcie: początek zakładki
    await expect(h1(page)).toHaveText('Prywatność');
    await expect(page.locator('#ekran [data-akcja=start-dziennik]')).toContainText('3 sprawdzenia w ostatnich 90 dniach');
    await expect(page.locator('#ekran [data-akcja=start-18plus]')).toContainText('Potwierdź tylko wiek 18+');
    await uklad(page, min, 'Prywatność', bledy);
    await zrzut(page, `${P}prywatnosc-${tryb}.png`);

    await page.locator('#ekran [data-akcja=start-18plus]').click();
    await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
    await expect(h1(page)).toBeFocused();
    await uklad(page, min, 'wiek 18+', bledy);
    await zrzutCalegoEkranu(page, `${P}3-2-wiek18-${tryb}.png`);
    await page.locator('[data-akcja=pokaz-kod-18]').click();
    await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
    await expect(h1(page)).toBeFocused();
    await uklad(page, min, 'kod 18+', bledy);
    await zrzutCalegoEkranu(page, `${P}3-3-kod-${tryb}.png`);
    await page.locator('[data-akcja=ukryj-kod-18]').click();
    await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
    await expect(h1(page)).toBeFocused();

    expect(bledy).toEqual([]);
    bezBledow(z);
  });
}

/* ---------- klawiatura: filtry i rozwijanie ---------- */
test('klawiatura: Tab do filtrów, Spacja/Enter przełącza filtr i rozwija wpis, fokus nie ucieka', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doDziennikaZeStartu(page);
  const filtry = page.locator('#ekran [data-akcja=filtr-dziennika]');
  await filtry.nth(0).focus();
  await page.keyboard.press('Tab');
  expect(await fokus(page)).toContain('[filtr-dziennika=urzedy]');
  await page.keyboard.press('Space');
  await expect(filtry.nth(1)).toHaveAttribute('aria-pressed', 'true');
  expect(await fokus(page)).toContain('[filtr-dziennika=urzedy]');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(filtry.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ekran .wpis-dziennika')).toHaveCount(1);
  await page.keyboard.press('Tab');
  expect(await fokus(page)).toContain('[rozwin-wpis=bank]');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-arg=bank][data-akcja=rozwin-wpis]')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  expect(await fokus(page)).toContain('[zglos-wpis=bank]');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await expect(page.locator('[data-arg=bank][data-akcja=rozwin-wpis]')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#wpis-bank')).toBeHidden();
  // widoczny focus
  const obrys = await page.locator('[data-arg=bank][data-akcja=rozwin-wpis]').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(obrys).not.toBe('none');
  bezBledow(z);
});

/* ---------- ogłoszenie liczby wpisów po zmianie filtra ---------- */
test('filtr: liczba wpisów ogłaszana przez stały region aria-live (a nie przy każdym rozwinięciu)', async ({ page }) => {
  await szpieg(page);
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doDziennikaZeStartu(page);
  // w treści ekranu nie ma regionu role=status (byłby wstawiany od nowa przy każdym renderze)
  await expect(page.locator('#ekran [role=status]')).toHaveCount(0);
  await wyczyscOgloszenia(page);
  await page.locator('[data-akcja=filtr-dziennika][data-arg=urzedy]').click();
  await expect.poll(async () => (await ogloszenia(page)).join(' | ')).toMatch(/Widoczne: 2\swpisy/);
  await wyczyscOgloszenia(page);
  await page.locator('[data-akcja=rozwin-wpis][data-arg=gdansk]').click();
  await page.waitForTimeout(200);
  expect((await ogloszenia(page)).filter((t) => /wpis/.test(t))).toEqual([]);
  bezBledow(z);
});

/* ---------- UODO: dwa zgłoszenia, numeracja, Sprawy, szczegóły z osią czasu, PIN ---------- */
test('UODO: drugie zgłoszenie dostaje kolejny numer; obie sprawy w Sprawach ze szczegółami i osią czasu; PIN z walidacją', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doDziennikaZeStartu(page);
  await zglos(page, 'bank');
  await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
  await expect(ekran(page)).toContainText('UODO/2026/11842');
  // górny „Wróć” też wraca do listy
  await page.locator('#ekran button.wstecz').click();
  await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');

  // drugie zgłoszenie kodem PIN
  await zglos(page, 'ubezpieczyciel', 'pin');
  await expect(arkusz(page)).toBeVisible();
  await page.locator('#pin').fill('12');
  await page.locator('#warstwy button[type=submit]').click();
  await expect(page.locator('#pin')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#pin-blad')).toContainText('od 4 do 8 cyfr');
  await expect(page.locator('#pin')).toBeFocused();
  await zrzut(page, `${P}3-1-pin-blad.png`);
  await page.locator('#pin').fill('1234');
  await page.locator('#warstwy button[type=submit]').click();
  await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO');
  await expect(h1(page)).toBeFocused();
  await expect(ekran(page)).toContainText('UODO/2026/11843');
  await page.locator('#ekran .przycisk.glowny', { hasText: 'Wróć do listy sprawdzeń' }).click();
  await expect(page.locator('#wpis-bank')).toContainText('UODO/2026/11842');
  await expect(page.locator('#wpis-ubezpieczyciel')).toContainText('UODO/2026/11843');
  await expect(page.locator('.wpis-dziennika.zgloszony')).toHaveCount(2);
  await expect(page.locator('.wpis-dziennika:has([data-arg=gdansk])')).not.toHaveClass(/zgloszony/);

  // Sprawy
  await idzZakladka(page, 'sprawy');
  const sprawy = page.locator('#ekran [data-akcja=otworz-sprawe]');
  await expect(sprawy.filter({ hasText: 'UODO' })).toHaveCount(2);
  await expect(sprawy.filter({ hasText: 'Zgłoszenie do UODO: Ubezpieczenia Bałtyckie S.A.' })).toContainText('Teraz: UODO sprawdza zgłoszenie');
  await zrzut(page, `${P}sprawy-uodo.png`);
  await page.locator('[data-akcja=otworz-sprawe][data-arg=uodo-bank]').click();
  await expect(h1(page)).toHaveText('Zgłoszenie do UODO: Bank Pomorski S.A.');
  await expect(h1(page)).toBeFocused();
  await expect(ekran(page)).toContainText('UODO/2026/11842');
  await expect(ekran(page)).toContainText('Urząd Ochrony Danych Osobowych (UODO)');
  await expect(ekran(page)).toContainText(/28\.11\.2026, \d{2}:\d{2}/);
  const etapy = page.locator('#ekran .os-czasu .etap');
  await expect(etapy).toHaveCount(3);
  await expect(etapy.locator('h3')).toHaveText([/Zgłoszenie wysłane/, /UODO sprawdza zgłoszenie/, /Odpowiedź UODO/]);
  await expect(etapy.nth(0)).toContainText('Gotowe');
  await expect(etapy.nth(1)).toContainText('Trwa');
  await zrzutCalegoEkranu(page, `${P}sprawa-uodo-szczegoly.png`);
  await page.locator('#ekran button.wstecz').click();
  await page.locator('[data-akcja=otworz-sprawe][data-arg=uodo-ubezpieczyciel]').click();
  await expect(ekran(page)).toContainText('UODO/2026/11843');

  // trwałość i reset pokazu
  await page.reload();
  const s = await stan(page);
  expect(s.zgloszeniaUODO.map((x) => [x.wpis, x.nr])).toEqual([['bank', 'UODO/2026/11842'], ['ubezpieczyciel', 'UODO/2026/11843']]);
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
  await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
  await wybierzOsobe(page, 'kacper');
  await doDziennikaZeStartu(page);
  await expect(page.locator('.wpis-dziennika.zgloszony')).toHaveCount(0);
  await zglos(page, 'gdansk');
  await expect(ekran(page)).toContainText('UODO/2026/11842', { timeout: 4000 });
  bezBledow(z);
});

test('UODO: podwójne kliknięcie „Potwierdź kodem PIN” nie tworzy dwóch zgłoszeń ani błędów', async ({ page }) => {
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doDziennikaZeStartu(page);
  await zglos(page, 'gdansk', 'pin');
  await page.locator('#pin').fill('1234');
  await page.locator('#warstwy button[type=submit]').dblclick();
  await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO');
  await page.waitForTimeout(400);
  expect((await stan(page)).zgloszeniaUODO).toHaveLength(1);
  expect((await stan(page)).sprawy.filter((x) => x.id.startsWith('uodo-'))).toHaveLength(1);
  bezBledow(z);
});

/* ---------- stan pusty u innych osób ---------- */
for (const osoba of ['marta', 'halina', 'ewa', 'jan']) {
  test(`stan pusty dziennika: ${osoba}`, async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, osoba);
    await expect(page.locator('#ekran .karta-sprawy', { hasText: 'Urząd sprawdził Twoje dane' })).toHaveCount(0);
    await idzZakladka(page, 'prywatnosc');
    await expect(page.locator('#ekran [data-akcja=start-dziennik]')).toContainText('Nikt ich nie sprawdzał w ostatnich 90 dniach');
    await page.locator('#ekran [data-akcja=start-dziennik]').click();
    await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
    await expect(ekran(page)).toContainText('W ciągu ostatnich 90 dni żadna instytucja nie sprawdzała Twoich danych.');
    await expect(page.locator('#ekran [data-akcja=filtr-dziennika]')).toHaveCount(0);
    await expect(page.locator('#ekran .wpis-dziennika')).toHaveCount(0);
    if (osoba === 'halina') await zrzut(page, `${P}3-1-pusty-halina.png`);
    // 18+ działa u dorosłej osoby
    await idzZakladka(page, 'prywatnosc');
    await page.locator('#ekran [data-akcja=start-18plus]').click();
    await expect(page.locator('[data-akcja=pokaz-kod-18]')).toBeVisible();
    bezBledow(z);
  });
}

/* ---------- kod 18+: dane osobowe, odliczanie, pasek, ogłoszenia, wygaśnięcie ---------- */
test('kod 18+: bez danych osobowych (tekst, atrybuty, SVG), pasek maleje, ogłoszenia nie co sekundę, wygaśnięcie i nowy kod', async ({ page }) => {
  await page.clock.install();
  await szpieg(page);
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doKodu(page);
  await page.clock.runFor(1500);
  await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+');

  const html = await page.locator('#ekran .kod18').evaluate((el) => el.outerHTML);
  const svg = await page.locator('#ekran .kod18 .kod-qr').evaluate((el) => el.outerHTML);
  for (const t of DANE_OSOBOWE) {
    expect.soft(html, `kod18 (z atrybutami) zawiera „${t}”`).not.toContain(t);
    expect.soft(svg, `SVG zawiera „${t}”`).not.toContain(t);
  }
  expect(svg).toMatch(/aria-label="Jednorazowy kod QR\. Potwierdza tylko wiek 18\+\."/);
  // licznik nie jest w regionie na żywo
  const wRegionie = await page.locator('.kod18-czas').evaluate((el) => !!el.closest('[aria-live],[role=status],[role=timer],[role=alert],[role=log]'));
  expect(wRegionie, 'licznik sekund wewnątrz regionu aria-live').toBe(false);
  await expect(page.locator('.kod18-pasek')).toHaveAttribute('aria-hidden', 'true');

  await wyczyscOgloszenia(page);
  const szer = async () => page.locator('.kod18-pasek i').evaluate((el) => parseFloat(el.style.width));
  const w0 = await szer();
  await page.clock.runFor(15000);
  await expect(page.locator('.kod18-czas')).toHaveText('0:45');
  const w1 = await szer();
  expect(w1).toBeLessThan(w0);
  expect(w1).toBeCloseTo(75, 0);
  await page.clock.runFor(30000);
  await expect(page.locator('.kod18-czas')).toHaveText('0:15');
  expect(await szer()).toBeCloseTo(25, 0);
  expect(await interwalyKodu(page)).toBe(1);
  await page.clock.runFor(10000);
  await expect(page.locator('.kod18-czas')).toHaveText('0:05');
  await zrzut(page, `${P}3-3-kod-0-05.png`, { czekaj: 0 });
  await page.clock.runFor(6000);
  await expect(page.locator('.kod18-wygasl')).toHaveText(/Kod wygasł ze względów bezpieczeństwa\./);
  await expect(page.locator('[data-akcja=nowy-kod-18]')).toBeVisible();
  await expect(page.locator('[data-akcja=ukryj-kod-18]')).toBeVisible();
  await expect(page.locator('.kod18-czas')).toHaveCount(0);
  expect(await page.locator('.kod18-obraz').evaluate((el) => getComputedStyle(el).filter)).toContain('blur');
  expect(await interwalyKodu(page), 'interwał po wygaśnięciu').toBe(0);
  await zrzutCalegoEkranu(page, `${P}3-3-kod-wygasl.png`);

  const ogl = (await ogloszenia(page)).filter((t) => t.startsWith('ogloszenie:'));
  const za10 = ogl.filter((t) => /10 sekund/.test(t)).length;
  expect.soft(za10, `„Kod wygaśnie za 10 sekund” ogłoszone ${za10}×: ${JSON.stringify(ogl)}`).toBe(1);
  expect.soft(ogl.length, `łącznie ogłoszeń w trakcie 60 s: ${JSON.stringify(ogl)}`).toBeLessThanOrEqual(3);
  expect(ogl.some((t) => /Kod wygasł/.test(t))).toBe(true);

  // nowy kod: Face ID, inny wzór, fokus na tytule
  await page.locator('[data-akcja=nowy-kod-18]').click();
  await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
  await page.clock.runFor(1500);
  await expect(page.locator('.kod18-czas')).toHaveText('1:00');
  await expect(h1(page)).toBeFocused();
  const svg2 = await page.locator('#ekran .kod18 .kod-qr').evaluate((el) => el.outerHTML);
  expect(svg2, 'nowy kod ma inny wzór').not.toBe(svg);
  expect(await interwalyKodu(page)).toBe(1);

  await page.locator('[data-akcja=ukryj-kod-18]').click();
  await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
  await expect(h1(page)).toBeFocused();
  await page.clock.runFor(1000);
  expect(await interwalyKodu(page)).toBe(0);
  bezBledow(z);
});

/* ---------- timer w tle: zmiana zakładki, osoby, trybu ---------- */
test('kod 18+: zmiana zakładki w trakcie odliczania zatrzymuje interwał; po powrocie stan zgodny z czasem', async ({ page }) => {
  await page.clock.install();
  await szpieg(page);
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doKodu(page);
  await page.clock.runFor(1500);
  await expect(page.locator('.kod18-czas')).toHaveText('1:00');
  await page.clock.runFor(10000);

  await idzZakladka(page, 'start');
  await page.clock.runFor(500);
  expect(await interwalyKodu(page), 'interwał kodu działa w tle po zmianie zakładki').toBe(0);
  await page.clock.runFor(10000);
  await idzZakladka(page, 'prywatnosc');
  await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+');
  await expect(page.locator('.kod18-czas')).toHaveText('0:40');
  expect(await interwalyKodu(page)).toBe(1);

  // Prościej w trakcie: nadal jeden interwał
  await ustawTryb(page, true);
  await ustawTryb(page, false);
  expect(await interwalyKodu(page)).toBe(1);

  // wyjście na dłużej niż 60 s: po powrocie kod wygasły, bez ogłoszeń w tle
  await idzZakladka(page, 'dokumenty');
  await wyczyscOgloszenia(page);
  await page.clock.runFor(70000);
  expect(await interwalyKodu(page)).toBe(0);
  expect((await ogloszenia(page)).filter((t) => /Kod/.test(t)), 'ogłoszenia kodu w tle').toEqual([]);
  await idzZakladka(page, 'prywatnosc');
  await expect(page.locator('.kod18-wygasl')).toBeVisible();
  await expect(page.locator('[data-akcja=nowy-kod-18]')).toBeVisible();
  bezBledow(z);
});

test('kod 18+: zmiana osoby w trakcie odliczania (arkusz Panelu pokazu) — bez interwału w tle, bez kodu u Marty', async ({ page }) => {
  await page.clock.install();
  await szpieg(page);
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doKodu(page);
  await page.clock.runFor(1500);
  await expect(page.locator('.kod18-czas')).toHaveText('1:00');
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await expect(arkusz(page)).toBeVisible();
  await page.clock.runFor(3000);
  await expect(page.locator('.kod18-czas')).toHaveText('0:57');   // odliczanie pod arkuszem trwa
  await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=marta]').click();
  await page.clock.runFor(500);
  await expect(h1(page)).toHaveText('Dzień dobry, Marto');
  expect(await interwalyKodu(page)).toBe(0);
  await idzZakladka(page, 'prywatnosc');
  await expect(h1(page)).toHaveText('Prywatność');
  await expect(page.locator('#ekran .kod18')).toHaveCount(0);
  await page.clock.runFor(65000);
  await wybierzOsobe(page, 'kacper');
  await idzZakladka(page, 'prywatnosc');
  await expect(h1(page)).toHaveText('Prywatność');
  bezBledow(z);
});

test('kod 18+: wygaśnięcie przy otwartym arkuszu Panelu pokazu nie psuje fokusu ani arkusza', async ({ page }) => {
  await page.clock.install();
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doKodu(page);
  await page.clock.runFor(1500);
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await expect(arkusz(page)).toBeVisible();
  const f = await fokus(page);
  await page.clock.runFor(61000);
  await expect(arkusz(page)).toBeVisible();
  expect(await fokus(page)).toBe(f);
  await page.keyboard.press('Escape');
  await expect(arkusz(page)).toHaveCount(0, { timeout: 2000 });
  await expect(page.locator('.kod18-wygasl')).toBeVisible();
  bezBledow(z);
});

/* ---------- wyścigi przy Face ID ---------- */
test('Face ID: podwójne kliknięcie i kliknięcia w nawigację w trakcie biometrii nic nie psują', async ({ page }) => {
  await szpieg(page);
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await idzZakladka(page, 'prywatnosc');
  await page.locator('#ekran [data-akcja=start-18plus]').click();
  await page.locator('[data-akcja=pokaz-kod-18]').dblclick();
  await expect(page.locator('#weryfikacja .faceid')).toHaveCount(1);
  expect(await page.locator('#aplikacja').evaluate((el) => el.inert)).toBe(true);
  // klik w zakładkę Start (na zasłonie Face ID) i Tab
  const r = await zakladkaBtn(page, 'start').boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
  await expect(zakladkaBtn(page, 'prywatnosc')).toHaveAttribute('aria-current', 'page');
  await page.waitForTimeout(300);
  expect(await interwalyKodu(page)).toBe(1);
  // stos: kod18 jeden raz (Wróć prowadzi do ekranu 18+)
  await page.locator('#ekran button.wstecz').click();
  await expect(h1(page)).toHaveText('Potwierdź tylko, że masz ukończone 18 lat');
  bezBledow(z);
});

test('1280: w trakcie Face ID Panel pokazu jest zablokowany (zgłoszenie UODO i kod 18+ trafiają do Kacpra)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const z = obserwuj(page);
  await zaladuj(page, 'kacper');
  await doDziennikaZeStartu(page);
  await zglos(page, 'bank');
  const marta = page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=marta]');
  expect(await page.locator('#panel-pokazu').evaluate((el) => el.inert)).toBe(true);
  const r = await marta.boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
  expect((await stan(page)).osoba).toBe('kacper');
  // zmiana osoby w panelu w trakcie odliczania
  await doKodu(page);
  await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
  await marta.click();
  await expect(h1(page)).toHaveText('Dzień dobry, Marto');
  await page.waitForTimeout(400);
  bezBledow(z);
});

/* ---------- 320 px i 1280×1000: układ i zrzuty ---------- */
for (const [w, hgt, nazwa] of [[320, 640, '320'], [1280, 1000, '1280']]) {
  for (const prosciej of [false, true]) {
    const tryb = prosciej ? 'prosciej' : 'zwykly';
    test(`${nazwa}: układ ekranów P3 (${tryb})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: hgt });
      const z = obserwuj(page);
      const min = prosciej ? 56 : 48;
      const bledy = [];
      await zaladuj(page, 'kacper');
      await ustawTryb(page, prosciej);
      await ukryjKomunikat(page);
      await uklad(page, min, 'Start', bledy);
      await doDziennikaZeStartu(page);
      for (const id of ['gdansk', 'ubezpieczyciel', 'bank']) await page.locator(`[data-akcja=rozwin-wpis][data-arg=${id}]`).click();
      await uklad(page, min, 'dziennik', bledy);
      await ukryjKomunikat(page);
      if (nazwa === '1280') await zrzut(page, `${P}${nazwa}-dziennik-${tryb}.png`);
      else await zrzutCalegoEkranu(page, `${P}${nazwa}-dziennik-${tryb}.png`);
      await page.locator('#wpis-ubezpieczyciel [data-akcja=zglos-wpis]').click();
      await uklad(page, min, 'zgłoś do UODO', bledy);
      if (nazwa === '1280') await zrzut(page, `${P}${nazwa}-zglos-uodo-${tryb}.png`);
      else await zrzutCalegoEkranu(page, `${P}${nazwa}-zglos-uodo-${tryb}.png`);
      await page.locator('[data-akcja=wyslij-uodo][data-arg="ubezpieczyciel|biometria"]').click();
      await expect(h1(page)).toHaveText('Zgłoszenie wysłane do UODO', { timeout: 4000 });
      await uklad(page, min, 'sukces UODO', bledy);
      await idzZakladka(page, 'prywatnosc');
      await idzZakladka(page, 'prywatnosc');
      await uklad(page, min, 'Prywatność', bledy);
      await page.locator('#ekran [data-akcja=start-18plus]').click();
      await uklad(page, min, 'wiek 18+', bledy);
      if (nazwa === '320') await zrzutCalegoEkranu(page, `${P}${nazwa}-wiek18-${tryb}.png`);
      await page.locator('[data-akcja=pokaz-kod-18]').click();
      await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
      await uklad(page, min, 'kod 18+', bledy);
      await ukryjKomunikat(page);
      if (nazwa === '1280') await zrzut(page, `${P}${nazwa}-kod-${tryb}.png`);
      else await zrzutCalegoEkranu(page, `${P}${nazwa}-kod-${tryb}.png`);
      // kod mieści się w ekranie bez przewijania w poziomie, QR co najmniej 160 px
      const qr = await page.locator('.kod18-obraz').boundingBox();
      expect(qr.width).toBeGreaterThanOrEqual(160);
      expect(await ekran(page).textContent()).not.toContain(ZASTEPCZY);
      expect(bledy).toEqual([]);
      bezBledow(z);
    });
  }
}
