// Wspólne narzędzia testów e2e (od Z-003 P1–P3 wzwyż): strażnicy konsoli i sieci, nawigacja, zrzuty, pomiary.
// Starsze pliki (z001, z003) mają własne kopie tych funkcji; nowe testy importują je stąd.
import { expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ORIGIN = 'http://127.0.0.1:8811';
export const ZRZUTY = fileURLToPath(new URL('../../koordynacja/zrzuty/', import.meta.url));
mkdirSync(ZRZUTY, { recursive: true });
export const KLUCZ_STANU = 'mobywatel-prototyp:stan';
export const ZASTEPCZY = 'Ta usługa nie jest częścią pokazu';

export const WOLACZ = { marta: 'Marto', halina: 'Halino', ewa: 'Ewo', kacper: 'Kacprze', jan: 'Janie' };

/* każdy błąd lub ostrzeżenie konsoli, wyjątek strony, odpowiedź ≥ 400 i żądanie spoza originu = test nieudany */
export function obserwuj(page) {
  const z = { konsola: [], wyjatki: [], nieudane: [], obce: [] };
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') {
      const loc = m.location();
      z.konsola.push(`[${m.type()}] ${m.text()} @ ${loc.url}:${loc.lineNumber}`);
    }
  });
  page.on('pageerror', (e) => z.wyjatki.push(`${e.name}: ${e.message}\n${e.stack || ''}`));
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith(`${ORIGIN}/`)) z.obce.push(u);
  });
  page.on('requestfailed', (r) => {
    /* pobranie pliku (np. .ics) przez <a download> przerywa żądanie nawigacji — to nie błąd */
    if (r.failure()?.errorText === 'net::ERR_ABORTED' && r.url().startsWith('blob:')) return;
    z.nieudane.push(`FAILED ${r.url()} ${r.failure()?.errorText}`);
  });
  page.on('response', (r) => { if (r.status() >= 400) z.nieudane.push(`${r.status()} ${r.url()}`); });
  return z;
}

export function bezBledow(z) {
  expect.soft(z.konsola, 'błędy/ostrzeżenia konsoli').toEqual([]);
  expect.soft(z.wyjatki, 'wyjątki strony (pageerror)').toEqual([]);
  expect.soft(z.nieudane, 'nieudane żądania (status ≥ 400)').toEqual([]);
  expect.soft(z.obce, 'żądania poza origin 127.0.0.1:8811').toEqual([]);
}

export const h1 = (page) => page.locator('#ekran h1');
export const arkusz = (page) => page.locator('#warstwy [role=dialog]');
export const ekran = (page) => page.locator('#ekran');
export const zakladkaBtn = (page, id) => page.locator(`#nawigacja [data-akcja=zakladka][data-arg=${id}]`);
export const prosciejBtn = (page) => page.locator('#pasek [data-akcja=prosciej]');
export const rect = (loc) => loc.evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
});

export async function zaladuj(page, osoba) {
  await page.goto(osoba ? `./?osoba=${osoba}` : './');
  await page.waitForLoadState('networkidle');
  await expect(h1(page)).toBeVisible();
}

export async function idzZakladka(page, id) {
  await zakladkaBtn(page, id).click();
  await expect(zakladkaBtn(page, id)).toHaveAttribute('aria-current', 'page');
  await expect(h1(page)).toBeVisible();
}

export async function ustawTryb(page, prosciej) {
  const chce = prosciej ? 'true' : 'false';
  if ((await prosciejBtn(page).getAttribute('aria-pressed')) !== chce) await prosciejBtn(page).click();
  await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', chce);
}

/* wybór osoby przez arkusz Panelu pokazu (awatar w górnym pasku) */
export async function wybierzOsobe(page, id) {
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await expect(arkusz(page)).toBeVisible();
  await page.locator(`#warstwy [data-akcja=wybierz-osobe][data-arg=${id}]`).click();
  await expect(arkusz(page)).toHaveCount(0);
  await expect(h1(page)).toHaveText(`Dzień dobry, ${WOLACZ[id]}`);
}

export async function klik(page, selektor) {
  await page.locator(selektor).first().click();
}

export async function wstecz(page) {
  await page.locator('#ekran [data-akcja=wstecz]').first().click();
}

export const stan = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KLUCZ_STANU);

/* zrzut widoku; komunikat i animacje arkusza zdążą się ustalić */
export async function zrzut(page, nazwa, opcje = {}) {
  await page.waitForTimeout(opcje.czekaj ?? 350);
  await page.screenshot({ path: `${ZRZUTY}${nazwa}`, fullPage: !!opcje.calosc });
}

/* zrzut całego przewijanego ekranu aplikacji: tymczasowo rozciąga ramkę do wysokości treści */
export async function zrzutCalegoEkranu(page, nazwa) {
  await page.waitForTimeout(350);
  const wysokosc = await page.evaluate(() => {
    const e = document.querySelector('#ekran');
    return Math.ceil(e.scrollHeight - e.clientHeight + innerHeight);
  });
  const okno = page.viewportSize();
  await page.setViewportSize({ width: okno.width, height: Math.max(okno.height, wysokosc) });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${ZRZUTY}${nazwa}` });
  await page.setViewportSize(okno);
}

/* cele dotykowe: wszystkie widoczne kontrolki w #aplikacja i otwartym arkuszu */
export function zmierzCele(page, min) {
  return page.evaluate((min) => {
    const sel = 'button, [role=button], a[href], input:not([type=hidden]), select, textarea, summary, [data-akcja]';
    const korzenie = [document.querySelector('#aplikacja'), document.querySelector('#warstwy .arkusz')].filter(Boolean);
    const wyjatki = [];
    for (const k of korzenie) {
      for (const el of k.querySelectorAll(sel)) {
        if (el.closest('[hidden]') || el.classList.contains('zaslona')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        /* pole wyboru/radio ukryte wizualnie: liczy się jego etykieta-kafelek */
        const cel = (el.matches('input[type=checkbox], input[type=radio]') && el.closest('label')) || el;
        const r = cel.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.width < min - 0.5 || r.height < min - 0.5) {
          const tekst = (cel.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50);
          wyjatki.push(`<${el.tagName.toLowerCase()} data-akcja="${el.dataset.akcja || ''}"> „${tekst}” ${r.width.toFixed(1)}×${r.height.toFixed(1)}`);
        }
      }
    }
    return wyjatki;
  }, min);
}

/* brak poziomego wystawania w #ekran i w arkuszu */
export function zmierzPoziom(page) {
  return page.evaluate(() => {
    const bledy = [];
    const e = document.querySelector('#ekran');
    if (e.scrollWidth > e.clientWidth) bledy.push(`#ekran scrollWidth ${e.scrollWidth} > ${e.clientWidth}`);
    if (document.documentElement.scrollWidth > innerWidth) bledy.push(`dokument ${document.documentElement.scrollWidth} > ${innerWidth}`);
    return bledy;
  });
}
