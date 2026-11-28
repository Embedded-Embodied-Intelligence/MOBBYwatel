// Z-001 „Szkielet forka i czystość licencyjna” (SPEC 2, 3, 4, 9.2, 9.3; ZADANIA Z-001 „Gotowe gdy”).
// Każdy błąd lub ostrzeżenie konsoli, wyjątek strony, nieudane żądanie albo żądanie poza origin = test nieudany.
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'http://127.0.0.1:8811';
const ZRZUTY = fileURLToPath(new URL('../../koordynacja/zrzuty/', import.meta.url));
mkdirSync(ZRZUTY, { recursive: true });

const PODPIS = 'Prototyp konkursowy · Kamil Piejko, Mateusz Grabowski';
const ZAKAZANE_ZASOBY = /(card-|strip-|logo-|icon-mobywatel|foto-|mdowod-ekran|mockup\/assets)/;
const OSOBY = { marta: 'Marto', halina: 'Halino', ewa: 'Ewo', kacper: 'Kacprze', jan: 'Janie' };
const ZAKLADKI = ['Start', 'Dokumenty', 'Sprawy', 'Prywatność'];

/* Zbiera wszystko, co ma oblać test: konsola (error/warning), pageerror, status ≥ 400, requestfailed, obcy origin. */
function obserwuj(page) {
  const z = { konsola: [], wyjatki: [], nieudane: [], obce: [], zadania: [] };
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') {
      const loc = m.location();
      z.konsola.push(`[${m.type()}] ${m.text()} @ ${loc.url}:${loc.lineNumber}`);
    }
  });
  page.on('pageerror', (e) => z.wyjatki.push(`${e.name}: ${e.message}\n${e.stack || ''}`));
  page.on('request', (r) => {
    const u = r.url();
    z.zadania.push(u);
    if (!u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith(`${ORIGIN}/`)) z.obce.push(u);
  });
  page.on('requestfailed', (r) => z.nieudane.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) z.nieudane.push(`${r.status()} ${r.url()}`); });
  return z;
}

function bezBledow(z) {
  expect.soft(z.konsola, 'błędy/ostrzeżenia konsoli').toEqual([]);
  expect.soft(z.wyjatki, 'wyjątki strony (pageerror)').toEqual([]);
  expect.soft(z.nieudane, 'nieudane żądania (status ≥ 400)').toEqual([]);
  expect.soft(z.obce, 'żądania poza origin 127.0.0.1:8811').toEqual([]);
}

async function zaladuj(page, adres = './') {
  await page.goto(adres);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#ekran h1')).toBeVisible();
}

const rect = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });

/* ---------- 1, 2, 3: konsola, sieć, lang i tytuł ---------- */
test.describe('Z-001: ładowanie z podkatalogu', () => {
  for (const adres of ['./', './?osoba=halina', './?osoba=jan']) {
    test(`bez błędów konsoli, nieudanych i obcych żądań: /prototyp/${adres.slice(2)}`, async ({ page }) => {
      const z = obserwuj(page);
      const odp = await page.goto(adres);
      expect(odp.status()).toBe(200);
      expect(page.url()).toContain('/prototyp/');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('#ekran h1')).toBeVisible();
      await page.waitForTimeout(300);
      bezBledow(z);
      // zasoby strony pochodzą z /prototyp/ (ścieżki względne działają z podkatalogu)
      const zasoby = z.zadania.filter((u) => u.startsWith(ORIGIN));
      expect(zasoby.length).toBeGreaterThan(0);
      for (const u of zasoby) expect.soft(new URL(u).pathname, u).toMatch(/^\/prototyp\//);
    });
  }

  test('<html lang="pl"> i niepusty tytuł', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    const tytul = await page.title();
    expect(tytul.trim().length).toBeGreaterThan(0);
    bezBledow(z);
  });

  test('?osoba=halina i ?osoba=jan wybierają osobę', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, './?osoba=halina');
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Halino');
    await zaladuj(page, './?osoba=jan');
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Janie');
    bezBledow(z);
  });
});

/* ---------- 4: ramka telefonu na desktopie 1280×1000 ---------- */
test.describe('Z-001: ramka desktopowa 1280×1000', () => {
  test.use({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });

  test('ramka 390×844 (skala 1), pasek statusu, wyspa, homebar, podpis pod ramką', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const phone = page.locator('.phone');
    const zoom = await phone.evaluate((el) => getComputedStyle(el).zoom);
    expect(Number(zoom)).toBe(1);
    const r = await rect(phone);
    expect(r.w).toBeCloseTo(390, 0);
    expect(r.h).toBeCloseTo(844, 0);
    // ramka mieści się w oknie (z czarnym pierścieniem 11 px)
    expect(r.top - 11).toBeGreaterThanOrEqual(0);
    expect(r.bottom + 11).toBeLessThanOrEqual(1000);

    for (const s of ['.status', '.island', '.homebar']) await expect(page.locator(s), s).toBeVisible();
    await expect(page.locator('#zegar')).toHaveText(/^\d{1,2}:\d{2}$/);
    // pasek statusu, wyspa i homebar leżą w ramce
    for (const s of ['.status', '.island', '.homebar']) {
      const e = await rect(page.locator(s));
      expect.soft(e.top, `${s} top`).toBeGreaterThanOrEqual(r.top - 0.5);
      expect.soft(e.bottom, `${s} bottom`).toBeLessThanOrEqual(r.bottom + 0.5);
    }
    // aplikacja zaczyna się pod paskiem statusu, nawigacja nad homebarem w ramce
    const pasek = await rect(page.locator('#pasek'));
    expect(pasek.top).toBeGreaterThanOrEqual(r.top + 50 - 0.5);
    const nav = await rect(page.locator('#nawigacja'));
    expect(nav.bottom).toBeLessThanOrEqual(r.bottom + 0.5);
    await expect(page.locator('#nawigacja .zakladka')).toHaveCount(4);

    const podpis = page.locator('.podpis');
    await expect(podpis).toBeVisible();
    await expect(podpis).toHaveText(PODPIS);
    const p = await rect(podpis);
    expect(p.top, 'podpis zaczyna się pod ramką (z pierścieniem 11 px)').toBeGreaterThanOrEqual(r.bottom + 11);
    expect(p.bottom).toBeLessThanOrEqual(1000);
    // podpis nie jest niczym przykryty i sam nie przykrywa ramki
    const naWierzchu = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, { x: p.x + p.w / 2, y: p.y + p.h / 2 });
    expect(naWierzchu).toBe('podpis');
    const wRamce = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.phone'), { x: r.x + r.w / 2, y: r.bottom - 30 });
    expect(wRamce).toBe(true);

    await page.screenshot({ path: `${ZRZUTY}Z-001-ramka-desktop.png`, fullPage: true });
    bezBledow(z);
  });
});

/* ---------- 5: niski desktop 1280×720 ---------- */
test.describe('Z-001: ramka na niskim desktopie 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

  test('ramka się skaluje i mieści w oknie razem z podpisem', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const phone = page.locator('.phone');
    const zoom = Number(await phone.evaluate((el) => getComputedStyle(el).zoom));
    expect(zoom).toBeLessThan(1);
    expect(zoom).toBeGreaterThanOrEqual(0.6);
    const r = await rect(phone);
    expect(r.w).toBeCloseTo(390 * zoom, 0);
    expect(r.h).toBeCloseTo(844 * zoom, 0);
    const pierscien = 11 * zoom;
    expect(r.top - pierscien).toBeGreaterThanOrEqual(0);
    expect(r.left - pierscien).toBeGreaterThanOrEqual(0);
    expect(r.right + pierscien).toBeLessThanOrEqual(1280);
    expect(r.bottom + pierscien).toBeLessThanOrEqual(720);

    const p = await rect(page.locator('.podpis'));
    await expect(page.locator('.podpis')).toBeVisible();
    expect(p.top).toBeGreaterThanOrEqual(r.bottom + pierscien);
    expect(p.bottom).toBeLessThanOrEqual(720);
    // strona nie przewija się (nic nie wychodzi poza okno)
    const przewijanie = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth }));
    expect(przewijanie.sh).toBeLessThanOrEqual(720);
    expect(przewijanie.sw).toBeLessThanOrEqual(1280);
    // nawigacja wciąż w ramce
    const nav = await rect(page.locator('#nawigacja'));
    expect(nav.bottom).toBeLessThanOrEqual(r.bottom + 0.5);
    await page.screenshot({ path: `${ZRZUTY}Z-001-ramka-desktop-720.png`, fullPage: true });
    bezBledow(z);
  });

  test('zmiana rozmiaru okna przelicza skalę', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await page.setViewportSize({ width: 1280, height: 1000 });
    await expect.poll(() => page.locator('.phone').evaluate((el) => Number(getComputedStyle(el).zoom))).toBe(1);
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(() => page.locator('.phone').evaluate((el) => Number(getComputedStyle(el).zoom))).toBeLessThan(1);
    bezBledow(z);
  });
});

/* ---------- 6: pełny ekran na telefonie 390×844 ---------- */
test.describe('Z-001: telefon 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

  test('telefon zajmuje cały ekran, bez ramki; pasek, Start i 4 zakładki', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const r = await rect(page.locator('.phone'));
    expect(r.x).toBeCloseTo(0, 0);
    expect(r.y).toBeCloseTo(0, 0);
    expect(r.w).toBeCloseTo(390, 0);
    expect(r.h).toBeCloseTo(844, 0);
    expect(Number(await page.locator('.phone').evaluate((el) => getComputedStyle(el).zoom))).toBe(1);
    for (const s of ['.status', '.island', '.homebar', '.podpis']) await expect(page.locator(s), s).toBeHidden();
    const przewijanie = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth }));
    expect(przewijanie.sh).toBeLessThanOrEqual(844);
    expect(przewijanie.sw).toBeLessThanOrEqual(390);

    await expect(page.locator('#pasek')).toBeVisible();
    await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toHaveAccessibleName('Marta Kowalczyk. Zmień osobę w pokazie');
    await expect(page.locator('#ekran h1')).toBeVisible();
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Marto');

    const nav = page.locator('#nawigacja');
    await expect(nav).toBeVisible();
    const zakladki = nav.locator('.zakladka');
    await expect(zakladki).toHaveCount(4);
    await expect(zakladki).toHaveText(ZAKLADKI);
    for (let i = 0; i < 4; i++) await expect(zakladki.nth(i).locator('svg'), `ikona zakładki ${ZAKLADKI[i]}`).toHaveCount(1);
    await expect(zakladki.nth(0)).toHaveAttribute('aria-current', 'page');
    const n = await rect(nav);
    expect(n.bottom).toBeLessThanOrEqual(844 + 0.5);
    expect(n.top).toBeGreaterThan(700);

    await page.screenshot({ path: `${ZRZUTY}Z-001-pelny-ekran-390.png` });
    bezBledow(z);
  });

  test('przejście przez 4 zakładki bez błędów', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    for (const nazwa of ZAKLADKI) {
      await page.locator('#nawigacja .zakladka', { hasText: nazwa }).click();
      await expect(page.locator('#nawigacja .zakladka', { hasText: nazwa })).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#ekran h1')).toBeVisible();
      await expect(page.locator('#nawigacja')).toBeVisible();
    }
    bezBledow(z);
  });
});

/* ---------- 7: zablokowany localStorage ---------- */
test.describe('Z-001: zablokowana pamięć przeglądarki', () => {
  test('localStorage rzuca przy getItem/setItem: Start renderuje się bez błędów', async ({ page }) => {
    await page.addInitScript(() => {
      const rzuc = () => { throw new DOMException('Zablokowane w teście', 'SecurityError'); };
      const zablokowany = { getItem: rzuc, setItem: rzuc, removeItem: rzuc, clear: rzuc, key: rzuc, get length() { return rzuc(); } };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: () => zablokowany });
    });
    const z = obserwuj(page);
    await zaladuj(page);
    // podmiana zadziałała
    expect(await page.evaluate(() => { try { localStorage.getItem('x'); return 'dziala'; } catch (e) { return e.name; } })).toBe('SecurityError');
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Marto');
    await expect(page.locator('#nawigacja .zakladka')).toHaveCount(4);
    // zmiana stanu (zapis) też nie psuje aplikacji
    const prosciej = page.locator('#pasek [data-akcja="prosciej"]');
    await expect(prosciej).toHaveAttribute('aria-pressed', 'false');
    await prosciej.click();
    await expect(page.locator('#pasek [data-akcja="prosciej"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await page.waitForTimeout(200);
    bezBledow(z);
  });

  test('sam dostęp do window.localStorage rzuca (np. zablokowane ciasteczka): Start renderuje się bez błędów', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Zablokowane w teście', 'SecurityError'); } });
    });
    const z = obserwuj(page);
    await zaladuj(page, './?osoba=jan');
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Janie');
    await page.locator('#nawigacja .zakladka', { hasText: 'Dokumenty' }).click();
    await expect(page.locator('#ekran h1')).toBeVisible();
    bezBledow(z);
  });
});

/* ---------- 8: okno prywatne ---------- */
test.describe('Z-001: okno prywatne', () => {
  test('nowy kontekst startuje z Martą, niezależnie od innego kontekstu', async ({ browser }) => {
    const inny = await browser.newContext();
    const p1 = await inny.newPage();
    await zaladuj(p1, './?osoba=jan');
    await expect(p1.locator('#ekran h1')).toHaveText('Dzień dobry, Janie');

    const prywatny = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await prywatny.newPage();
    const z = obserwuj(page);
    await zaladuj(page);
    await expect(page.locator('#ekran h1')).toHaveText('Dzień dobry, Marto');
    await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toHaveAccessibleName('Marta Kowalczyk. Zmień osobę w pokazie');
    bezBledow(z);
    await inny.close();
    await prywatny.close();
  });
});

/* ---------- 9: brak zasobów wyłączonych z MIT w działającej stronie ---------- */
test.describe('Z-001: czystość licencyjna w przeglądarce', () => {
  for (const [id, wolacz] of Object.entries(OSOBY)) {
    test(`brak <img>, obcych background-image i żądań do zasobów wzorca: ${id}`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, `./?osoba=${id}`);
      await expect(page.locator('#ekran h1')).toHaveText(`Dzień dobry, ${wolacz}`);
      const wyniki = [];
      for (const nazwa of ZAKLADKI) {
        await page.locator('#nawigacja .zakladka', { hasText: nazwa }).click();
        await expect(page.locator('#ekran h1')).toBeVisible();
        wyniki.push(await page.evaluate((nazwa) => {
          const tla = [];
          for (const el of document.querySelectorAll('*')) {
            for (const pseudo of [null, '::before', '::after']) {
              const bg = getComputedStyle(el, pseudo).backgroundImage;
              if (bg && bg.includes('url(')) tla.push(`${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}${pseudo || ''}: ${bg.slice(0, 160)}`);
            }
          }
          return {
            zakladka: nazwa,
            img: document.images.length,
            svgImage: document.querySelectorAll('svg image, image').length,
            picture: document.querySelectorAll('picture, video, object, embed, iframe').length,
            tla
          };
        }, nazwa));
      }
      for (const w of wyniki) {
        expect.soft(w.img, `<img> w zakładce ${w.zakladka}`).toBe(0);
        expect.soft(w.svgImage, `<image> w SVG w zakładce ${w.zakladka}`).toBe(0);
        expect.soft(w.picture, `picture/video/object/embed/iframe w zakładce ${w.zakladka}`).toBe(0);
        expect.soft(w.tla, `background-image z url() w zakładce ${w.zakladka}`).toEqual([]);
      }
      const zakazane = z.zadania.filter((u) => ZAKAZANE_ZASOBY.test(new URL(u).pathname));
      expect.soft(zakazane, 'żądania do zasobów wzorca (card-*, strip-*, logo-*, icon-mobywatel*, foto-*, mdowod-ekran*)').toEqual([]);
      const obrazy = z.zadania.filter((u) => /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u));
      expect.soft(obrazy, 'żądania do plików rastrowych').toEqual([]);
      // favicon to własny znak
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'assets/znak.svg');
      bezBledow(z);
    });
  }
});
