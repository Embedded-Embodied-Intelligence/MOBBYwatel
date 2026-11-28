// Z-003 „Nawigacja, Start, przełącznik persony, tryb Prościej” — punkt kontrolny PK1.
// SPEC rozdz. 5, 6, 8; 7/P2 pkt 1 (Halina w „Prościej”: tekst ≥ 19 px, cele ≥ 56 px, max 2 karty na Start);
// 7/Wspólne (jeden główny przycisk na karcie sprawy, ekran „O prototypie”). ZADANIA Z-003 „Gotowe gdy”.
// Każdy błąd lub ostrzeżenie konsoli, wyjątek strony, nieudane żądanie albo żądanie poza origin = test nieudany.
// Każdy test dostaje świeży kontekst przeglądarki (czysty localStorage).
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'http://127.0.0.1:8811';
const ZRZUTY = fileURLToPath(new URL('../../koordynacja/zrzuty/', import.meta.url));
mkdirSync(ZRZUTY, { recursive: true });
const KLUCZ_STANU = 'mobywatel-prototyp:stan';

const OSOBY = {
  marta: { dopelniacz: 'Marty Kowalczyk', wolacz: 'Marto', imie: 'Marta', nazwisko: 'Kowalczyk', dokumenty: ['mDowód', 'mPrawo jazdy', 'Pojazd'], pesel: '91041241824' },
  halina: { dopelniacz: 'Haliny Wiśniewskiej', wolacz: 'Halino', imie: 'Halina', nazwisko: 'Wiśniewska', dokumenty: ['mDowód', 'Legitymacja emeryta-rencisty'], pesel: '45021910428' },
  ewa: { dopelniacz: 'Ewy Nowak', wolacz: 'Ewo', imie: 'Ewa', nazwisko: 'Nowak', dokumenty: ['mDowód', 'Legitymacja nauczyciela', 'mPrawo jazdy', 'Pojazd'], pesel: '69082351222' },
  kacper: { dopelniacz: 'Kacpra Zielińskiego', wolacz: 'Kacprze', imie: 'Kacper', nazwisko: 'Zieliński', dokumenty: ['mDowód', 'mLegitymacja studencka', 'mPrawo jazdy', 'Pojazd'], pesel: '06260562719' },
  jan: { dopelniacz: 'Jana Mazura', wolacz: 'Janie', imie: 'Jan', nazwisko: 'Mazur', dokumenty: ['mDowód', 'mPrawo jazdy', 'Pojazd'], pesel: '83101473915' }
};
const ID_OSOB = Object.keys(OSOBY);
const ZAKLADKI = [
  { id: 'start', nazwa: 'Start' },
  { id: 'dokumenty', nazwa: 'Dokumenty', h1: 'Dokumenty' },
  { id: 'sprawy', nazwa: 'Sprawy', h1: 'Sprawy' },
  { id: 'prywatnosc', nazwa: 'Prywatność', h1: 'Prywatność' }
];
const ZASTEPCZY = 'Ta usługa nie jest częścią pokazu';

/* ---------- strażnicy konsoli i sieci (jak w z001-szkielet.spec.mjs) ---------- */
function obserwuj(page) {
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

/* ---------- pomocnicze ---------- */
const h1 = (page) => page.locator('#ekran h1');
const arkusz = (page) => page.locator('#warstwy [role=dialog]');
const zakladkaBtn = (page, id) => page.locator(`#nawigacja [data-akcja=zakladka][data-arg=${id}]`);
const prosciejBtn = (page) => page.locator('#pasek [data-akcja=prosciej]');

async function zaladuj(page, osoba) {
  await page.goto(osoba ? `./?osoba=${osoba}` : './');
  await page.waitForLoadState('networkidle');
  await expect(h1(page)).toBeVisible();
}

async function idzZakladka(page, id) {
  await zakladkaBtn(page, id).click();
  await expect(zakladkaBtn(page, id)).toHaveAttribute('aria-current', 'page');
  await expect(h1(page)).toBeVisible();
}

async function ustawTryb(page, prosciej) {
  const chce = prosciej ? 'true' : 'false';
  if ((await prosciejBtn(page).getAttribute('aria-pressed')) !== chce) await prosciejBtn(page).click();
  await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', chce);
  await expect(page.locator('#telefon')).toHaveAttribute('data-mode', prosciej ? 'prosciej' : 'zwykly');
}

async function otworzMenu(page) {
  await page.locator('#pasek [data-akcja=menu-osoby]').click();
  await expect(arkusz(page)).toBeVisible();
}

async function zamknijArkuszCzekaj(page) {
  await expect(page.locator('#warstwy [role=dialog]')).toHaveCount(0);
}

async function wybierzOsobe(page, id) {
  await otworzMenu(page);
  await page.locator(`#warstwy [data-akcja=wybierz-osobe][data-arg=${id}]`).click();
  await zamknijArkuszCzekaj(page);
  await expect(h1(page)).toHaveText(`Dzień dobry, ${OSOBY[id].wolacz}`);
}

const stan = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KLUCZ_STANU);

async function wstecz(page) {
  await page.locator('#ekran [data-akcja=wstecz]').first().click();
}

/* zrzut widoku (bez przewijania); komunikat i animacje arkusza zdążą się ustalić */
async function zrzut(page, nazwa) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${ZRZUTY}${nazwa}` });
}

/* pomiar celów dotykowych: wszystkie widoczne kontrolki w #aplikacja i w otwartym arkuszu */
function zmierzCele(page, min, gdzie) {
  return page.evaluate(({ min, gdzie }) => {
    const sel = 'button, [role=button], a[href], input:not([type=hidden]), select, textarea, summary, [data-akcja]';
    const korzenie = [document.querySelector('#aplikacja'), document.querySelector('#warstwy .arkusz')].filter(Boolean);
    const wyjatki = [];
    let zmierzone = 0;
    for (const k of korzenie) {
      for (const el of k.querySelectorAll(sel)) {
        if (el.closest('[hidden]')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        zmierzone++;
        if (r.width < min - 0.5 || r.height < min - 0.5) {
          const tekst = (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50);
          wyjatki.push(`${gdzie}: <${el.tagName.toLowerCase()} class="${el.className}" data-akcja="${el.dataset.akcja || ''}"> „${tekst}” ${r.width.toFixed(1)}×${r.height.toFixed(1)} px`);
        }
      }
    }
    return { wyjatki, zmierzone };
  }, { min, gdzie });
}

/* poziome wystawanie: #ekran scrollWidth, dokument i każdy element w #aplikacja (bez wnętrza <svg> i .niewidoczne) */
function zmierzPoziom(page, gdzie) {
  return page.evaluate((gdzie) => {
    const bledy = [];
    const ekran = document.querySelector('#ekran');
    if (ekran.scrollWidth > ekran.clientWidth) bledy.push(`${gdzie}: #ekran scrollWidth ${ekran.scrollWidth} > clientWidth ${ekran.clientWidth}`);
    const de = document.documentElement;
    if (de.scrollWidth > innerWidth) bledy.push(`${gdzie}: dokument scrollWidth ${de.scrollWidth} > ${innerWidth}`);
    const korzenie = [document.querySelector('#aplikacja'), document.querySelector('#warstwy .arkusz')].filter(Boolean);
    for (const k of korzenie) {
      for (const el of k.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        if (el.closest('.niewidoczne')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > innerWidth + 0.5 || r.left < -0.5) {
          const tekst = (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40);
          bledy.push(`${gdzie}: <${el.tagName.toLowerCase()} class="${el.className?.baseVal ?? el.className}"> „${tekst}” left ${r.left.toFixed(1)} right ${r.right.toFixed(1)} (okno ${innerWidth})`);
        }
      }
    }
    return bledy;
  }, gdzie);
}

/* ======================================================================= */
/* 1. Dolna nawigacja                                                       */
/* ======================================================================= */
test.describe('Z-003/1: dolna nawigacja', () => {
  test('4 zakładki z ikoną i podpisem, h1, aria-current, fokus na h1', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await expect(page.locator('#nawigacja')).toHaveAttribute('aria-label', /.+/);
    const zakladki = page.locator('#nawigacja [data-akcja=zakladka]');
    await expect(zakladki).toHaveCount(4);
    for (const [i, zk] of ZAKLADKI.entries()) {
      const b = zakladki.nth(i);
      await expect(b).toHaveAttribute('data-arg', zk.id);
      await expect(b.locator('svg')).toHaveCount(1);
      await expect(b).toHaveText(zk.nazwa);
      await expect(b).toHaveAccessibleName(zk.nazwa);
      await expect(b).toBeVisible();
    }
    // kolejność: najpierw inne, na końcu powrót na Start
    for (const zk of [...ZAKLADKI.slice(1), ZAKLADKI[0]]) {
      await zakladkaBtn(page, zk.id).click();
      await expect(h1(page)).toHaveText(zk.h1 || 'Dzień dobry, Marto');
      await expect(zakladkaBtn(page, zk.id)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#nawigacja [aria-current]')).toHaveCount(1);
      await expect(h1(page), `fokus na h1 po kliknięciu „${zk.nazwa}”`).toBeFocused();
      await expect(page.locator('#nawigacja')).toBeVisible();
    }
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 2. Menu osoby                                                            */
/* ======================================================================= */
test.describe('Z-003/2: menu osoby', () => {
  test('dialog „Osoba w pokazie”: aria-modal, 5 osób, reset i „O prototypie”; zrzut', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const przycisk = page.locator('#pasek [data-akcja=menu-osoby]');
    await expect(przycisk).toHaveAttribute('aria-haspopup', 'dialog');
    await przycisk.click();
    const d = arkusz(page);
    await expect(d).toBeVisible();
    await expect(d).toHaveAttribute('aria-modal', 'true');
    await expect(d).toHaveAccessibleName(/Osoba\sw\spokazie/);
    await expect(d.locator('#arkusz-tytul')).toContainText('Osoba w pokazie');
    const osoby = d.locator('[data-akcja=wybierz-osobe]');
    await expect(osoby).toHaveCount(5);
    for (const [i, id] of ID_OSOB.entries()) {
      await expect(osoby.nth(i)).toHaveAttribute('data-arg', id);
      await expect(osoby.nth(i)).toContainText(`${OSOBY[id].imie} ${OSOBY[id].nazwisko}`);
    }
    await expect(d.locator('[data-akcja=wybierz-osobe][data-arg=marta]')).toHaveAttribute('aria-current', 'true');
    await expect(d.locator('[data-akcja=pokaz-od-nowa]')).toHaveText(/Zacznij pokaz od nowa/);
    await expect(d.locator('[data-akcja=o-prototypie]')).toHaveText(/O\sprototypie/);
    await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', true);
    await zrzut(page, 'Z-003-menu-osoby.png');
    bezBledow(z);
  });

  test('wybór każdej osoby: powitanie, dokumenty, pasek, ?osoba=<id>, fokus na h1', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    for (const id of ['halina', 'ewa', 'kacper', 'jan', 'marta']) {
      await otworzMenu(page);
      await page.locator(`#warstwy [data-akcja=wybierz-osobe][data-arg=${id}]`).click();
      await zamknijArkuszCzekaj(page);
      await expect(h1(page)).toHaveText(`Dzień dobry, ${OSOBY[id].wolacz}`);
      await expect(h1(page)).toBeFocused();
      await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toHaveAccessibleName(`${OSOBY[id].imie} ${OSOBY[id].nazwisko}. Zmień osobę w pokazie`);
      await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toHaveText(OSOBY[id].imie[0]);
      expect(new URL(page.url()).searchParams.get('osoba')).toBe(id);
      await expect(page.locator('#komunikat')).toHaveText(`Teraz widzisz aplikację ${OSOBY[id].dopelniacz}.`);
      const skrot = page.locator('#ekran [data-akcja=otworz-dokument]');
      await expect(skrot.locator('b')).toHaveText(OSOBY[id].dokumenty.slice(0, 3));
      await idzZakladka(page, 'dokumenty');
      await expect(page.locator('#ekran .karty-dokumentow .dok-nazwa')).toHaveText(OSOBY[id].dokumenty);
      await idzZakladka(page, 'start');
    }
    bezBledow(z);
  });

  test('Esc zamyka dialog, fokus wraca na przycisk osoby; Tab i Shift+Tab nie wychodzą z dialogu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const przycisk = page.locator('#pasek [data-akcja=menu-osoby]');
    // otwarcie samą klawiaturą
    await page.keyboard.press('Tab');
    await expect(przycisk).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(arkusz(page)).toBeVisible();

    const wDialogu = () => page.evaluate(() => {
      const a = document.activeElement;
      return { w: !!a?.closest('#warstwy [role=dialog]'), opis: `${a?.tagName} ${a?.dataset?.akcja || ''} ${a?.dataset?.arg || ''}`.trim() };
    });
    const poza = [];
    for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); const s = await wDialogu(); if (!s.w) poza.push(`Tab ${i + 1}: ${s.opis}`); }
    for (let i = 0; i < 14; i++) { await page.keyboard.press('Shift+Tab'); const s = await wDialogu(); if (!s.w) poza.push(`Shift+Tab ${i + 1}: ${s.opis}`); }
    expect(poza, 'fokus poza otwartym dialogiem').toEqual([]);

    await page.keyboard.press('Escape');
    await zamknijArkuszCzekaj(page);
    await expect(przycisk).toBeFocused();
    await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', false);

    // otwarcie kliknięciem, zamknięcie Esc
    await przycisk.click();
    await expect(arkusz(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await zamknijArkuszCzekaj(page);
    await expect(przycisk).toBeFocused();
    // przycisk Zamknij
    await przycisk.click();
    await page.locator('#warstwy [data-akcja=zamknij-arkusz].zamknij').click();
    await zamknijArkuszCzekaj(page);
    await expect(przycisk).toBeFocused();
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 3. „Prościej”: przełącznik, tekst, cele dotykowe, pamięć per osoba        */
/* ======================================================================= */
test.describe('Z-003/3: tryb Prościej', () => {
  test('aria-pressed i data-mode się przełączają; tekst podstawowy 16 → 19 px; fokus zostaje na przełączniku', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    const rozmiary = () => page.evaluate(() => ({
      telefon: getComputedStyle(document.querySelector('#telefon')).fontSize,
      podtytul: getComputedStyle(document.querySelector('#ekran .podtytul')).fontSize,
      kartaP: getComputedStyle(document.querySelector('#ekran .karta-sprawy p')).fontSize,
      h1: getComputedStyle(document.querySelector('#ekran h1')).fontSize
    }));
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'zwykly');
    await expect(prosciejBtn(page)).toHaveAccessibleName('Prościej');
    await expect(prosciejBtn(page).locator('svg')).toHaveCount(1);
    expect(await rozmiary()).toEqual({ telefon: '16px', podtytul: '16px', kartaP: '16px', h1: '24px' });

    await prosciejBtn(page).click();
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(prosciejBtn(page)).toBeFocused();
    await expect(page.locator('#komunikat')).toHaveText(/„Prościej” jest włączony/);
    expect(await rozmiary()).toEqual({ telefon: '19px', podtytul: '19px', kartaP: '19px', h1: '28px' });

    await prosciejBtn(page).click();
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'zwykly');
    await expect(page.locator('#komunikat')).toHaveText(/„Prościej” jest wyłączony/);
    expect(await rozmiary()).toEqual({ telefon: '16px', podtytul: '16px', kartaP: '16px', h1: '24px' });
    bezBledow(z);
  });

  test('tryb zapamiętany osobno dla każdej osoby (Marta wł. → Jan zwykły → Marta nadal wł.); przetrwa przeładowanie', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await ustawTryb(page, true);
    await wybierzOsobe(page, 'jan');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'zwykly');
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'false');
    await wybierzOsobe(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await wybierzOsobe(page, 'marta');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'true');
    const s = await stan(page);
    expect(s.trybProsciej).toEqual({ marta: true, halina: true, ewa: false, kacper: false, jan: false });
    await page.reload();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    bezBledow(z);
  });

  for (const prosciej of [false, true]) {
    const min = prosciej ? 56 : 48;
    test(`cele dotykowe ≥ ${min} px w trybie ${prosciej ? 'Prościej' : 'zwykłym'}: wszystkie osoby, ekrany i arkusze`, async ({ page }) => {
      test.setTimeout(120_000);
      const z = obserwuj(page);
      const wyjatki = [];
      let zmierzone = 0;
      const zmierz = async (gdzie) => { const w = await zmierzCele(page, min, gdzie); wyjatki.push(...w.wyjatki); zmierzone += w.zmierzone; };
      for (const id of ID_OSOB) {
        await zaladuj(page, id);
        await ustawTryb(page, prosciej);
        for (const zk of ZAKLADKI) { await idzZakladka(page, zk.id); await zmierz(`${id}/${zk.id}`); }
        // szczegóły pierwszego dokumentu, Uporządkuj
        await idzZakladka(page, 'dokumenty');
        await page.locator('#ekran [data-akcja=dokument]').first().click();
        await expect(h1(page)).toHaveText(OSOBY[id].dokumenty[0]);
        await zmierz(`${id}/dokument`);
        await wstecz(page);
        await page.locator('#ekran [data-akcja=uporzadkuj]').click();
        await expect(h1(page)).toHaveText('Uporządkuj dokumenty');
        await zmierz(`${id}/uporzadkuj`);
        await idzZakladka(page, 'start');
        // pisma i pismo
        await page.locator('#pasek [data-akcja=pisma]').click();
        await expect(h1(page)).toHaveText('Pisma');
        await zmierz(`${id}/pisma`);
        if (await page.locator('#ekran [data-akcja=otworz-pismo]').count()) {
          await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
          await zmierz(`${id}/pismo`);
        }
        // ekran zastępczy
        await idzZakladka(page, 'start');
        await page.locator('#ekran [data-akcja=asystent]').click();
        await expect(h1(page)).toHaveText(ZASTEPCZY);
        await zmierz(`${id}/brak`);
        // arkusze: menu osoby i potwierdzenie resetu; „O prototypie”
        await idzZakladka(page, 'start');
        await otworzMenu(page);
        await page.waitForTimeout(300);
        await zmierz(`${id}/arkusz-menu`);
        await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
        await expect(arkusz(page)).toContainText('Zacząć pokaz od nowa?');
        await page.waitForTimeout(300);
        await zmierz(`${id}/arkusz-reset`);
        await page.locator('#warstwy .przycisk[data-akcja=zamknij-arkusz]').click();
        await zamknijArkuszCzekaj(page);
        await otworzMenu(page);
        await page.locator('#warstwy [data-akcja=o-prototypie]').click();
        await zamknijArkuszCzekaj(page);
        await expect(h1(page)).toHaveText('O prototypie');
        await zmierz(`${id}/o-prototypie`);
      }
      console.log(`[cele ${min}px] zmierzono ${zmierzone} kontrolek; wyjątki: ${wyjatki.length}\n${wyjatki.join('\n')}`);
      expect(zmierzone).toBeGreaterThan(100);
      expect.soft(wyjatki, `kontrolki mniejsze niż ${min}×${min} px`).toEqual([]);
      bezBledow(z);
    });
  }
});

/* ======================================================================= */
/* 4. Tryb startowy każdej osoby (nowy kontekst)                             */
/* ======================================================================= */
test.describe('Z-003/4: tryb na start', () => {
  for (const id of ID_OSOB) {
    test(`${id}: nowy kontekst ?osoba=${id} startuje w trybie ${id === 'halina' ? 'Prościej' : 'zwykłym'}`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      await expect(h1(page)).toHaveText(`Dzień dobry, ${OSOBY[id].wolacz}`);
      const p = id === 'halina';
      await expect(page.locator('#telefon')).toHaveAttribute('data-mode', p ? 'prosciej' : 'zwykly');
      await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', String(p));
      const fs = await page.locator('#ekran .podtytul').evaluate((el) => getComputedStyle(el).fontSize);
      expect(fs).toBe(p ? '19px' : '16px');
      if (p) expect(await page.locator('#ekran .karta-sprawy').count()).toBeLessThanOrEqual(2);
      bezBledow(z);
    });
  }
});

/* ======================================================================= */
/* 5. Start — karty z danych; zrzuty Start każdej osoby w obu trybach        */
/* ======================================================================= */
test.describe('Z-003/5: Start — karty z danych', () => {
  test('Marta: 800+ dla Zofii, 76 dni, 12.02.2027, „Sprawdź i potwierdź”, link „Nie chcę…”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    const karty = page.locator('#ekran .karta-sprawy');
    const pierwsza = karty.first();
    await expect(pierwsza.locator('h3')).toHaveText('800+ dla Zofii — gotowe do wysłania');
    await expect(pierwsza).toContainText('76 dni');
    await expect(pierwsza).toContainText('12.02.2027');
    await expect(pierwsza.locator('.przycisk.glowny')).toHaveText('Sprawdź i potwierdź');
    await expect(pierwsza.getByRole('button', { name: 'Nie chcę składać wniosku teraz' })).toBeVisible();
    bezBledow(z);
  });

  test('Halina: 2 karty (upoważnienie, nowe pismo z UM Lublin)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    const karty = page.locator('#ekran .karta-sprawy');
    await expect(karty).toHaveCount(2);
    await expect(karty.locator('h3')).toHaveText(['Ktoś bliski może Ci pomagać', 'Nowa decyzja z Urzędu Miasta Lublin']);
    await expect(page.locator('#do-zalatwienia')).toContainText('2 sprawy');
    bezBledow(z);
  });

  test('Ewa: stan pusty „Wszystkie Twoje sprawy są załatwione.”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'ewa');
    await expect(page.locator('#ekran .karta-sprawy')).toHaveCount(0);
    await expect(page.locator('#ekran .stan-pusty')).toContainText('Wszystkie Twoje sprawy są załatwione.');
    bezBledow(z);
  });

  test('Kacper: 1 karta', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'kacper');
    await expect(page.locator('#ekran .karta-sprawy')).toHaveCount(1);
    bezBledow(z);
  });

  test('Jan: dowód wygasa za 48 dni, CDJ 889540, 15 stycznia 2027, ton ostrzegawczy z ikoną', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    const karta = page.locator('#ekran .karta-sprawy').first();
    await expect(karta.locator('h3')).toHaveText('Twój dowód osobisty wygasa za 48 dni');
    await expect(karta).toContainText('CDJ 889540');
    await expect(karta).toContainText('15 stycznia 2027');
    await expect(karta).toHaveClass(/uwaga/);
    await expect(karta.locator('.rodzaj svg')).toHaveCount(1);
    await expect(karta.locator('.przycisk.glowny')).toHaveText('Złóż wniosek o nowy dowód');
    bezBledow(z);
  });

  for (const id of ID_OSOB) {
    test(`${id}: każda karta sprawy ma dokładnie jeden .przycisk.glowny (oba tryby, max 2 w Prościej); „Twoje dokumenty” otwiera szczegóły; zrzuty Start`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      for (const prosciej of [false, true]) {
        await ustawTryb(page, prosciej);
        // przeładowanie: zrzut bez komunikatu o zmianie trybu
        await zaladuj(page, id);
        await expect(page.locator('#telefon')).toHaveAttribute('data-mode', prosciej ? 'prosciej' : 'zwykly');
        const karty = page.locator('#ekran .karta-sprawy');
        const n = await karty.count();
        expect(n).toBeLessThanOrEqual(prosciej ? 2 : 3);
        for (let i = 0; i < n; i++) await expect(karty.nth(i).locator('.przycisk.glowny'), `karta ${i + 1}`).toHaveCount(1);
        await zrzut(page, `Z-003-start-${id}-${prosciej ? 'prosciej' : 'zwykly'}.png`);
      }
      // „Twoje dokumenty”: wiersze otwierają szczegóły dokumentu
      const wiersze = page.locator('#ekran [data-akcja=otworz-dokument]');
      await expect(wiersze).toHaveCount(Math.min(3, OSOBY[id].dokumenty.length));
      for (let i = 0; i < Math.min(3, OSOBY[id].dokumenty.length); i++) {
        await idzZakladka(page, 'start');
        await page.locator('#ekran [data-akcja=otworz-dokument]').nth(i).click();
        await expect(h1(page)).toHaveText(OSOBY[id].dokumenty[i]);
        await expect(h1(page)).toBeFocused();
        await expect(page.locator('#ekran .dok-duzy')).toBeVisible();
      }
      bezBledow(z);
    });
  }

  test('link „Wszystkie” przy „Twoje dokumenty” prowadzi do listy Dokumenty (także po wcześniejszym otwarciu dokumentu ze Start)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    const wszystkie = page.locator('#ekran .sekcja [data-akcja=wszystkie-dokumenty]');
    await wszystkie.click();
    await expect(h1(page), 'świeży stan').toHaveText('Dokumenty');
    await idzZakladka(page, 'start');
    await page.locator('#ekran [data-akcja=otworz-dokument][data-arg=pojazd]').click();
    await expect(h1(page)).toHaveText('Pojazd');
    await idzZakladka(page, 'start');
    await wszystkie.click();
    await expect(h1(page), 'po otwarciu „Pojazd” ze Start i powrocie na Start').toHaveText('Dokumenty');
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 6. Dokumenty: liczba kart, szczegóły, Wstecz                             */
/* ======================================================================= */
test.describe('Z-003/6: Dokumenty', () => {
  for (const id of ID_OSOB) {
    test(`${id}: ${OSOBY[id].dokumenty.length} karty, każda otwiera szczegóły (h1 = nazwa), Wstecz wraca do listy`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      await idzZakladka(page, 'dokumenty');
      await expect(h1(page)).toHaveText('Dokumenty');
      const karty = page.locator('#ekran .karty-dokumentow > li [data-akcja=dokument]');
      await expect(karty).toHaveCount(OSOBY[id].dokumenty.length);
      if (id === 'ewa') await zrzut(page, 'Z-003-dokumenty-ewa.png');
      for (const [i, nazwa] of OSOBY[id].dokumenty.entries()) {
        await page.locator('#ekran .karty-dokumentow > li [data-akcja=dokument]').nth(i).click();
        await expect(h1(page)).toHaveText(nazwa);
        await expect(h1(page)).toBeFocused();
        await expect(page.locator('#ekran h1')).toHaveCount(1);
        await expect(page.locator('#ekran [data-akcja=wstecz]').first()).toBeVisible();
        if (id === 'jan' && nazwa === 'mDowód') {
          await expect(page.locator('#ekran .dok-duzy .status-pill')).toHaveText('Wygasa za 48 dni');
          await zrzut(page, 'Z-003-dokument-jan.png');
        }
        await wstecz(page);
        await expect(h1(page)).toHaveText('Dokumenty');
        await expect(zakladkaBtn(page, 'dokumenty')).toHaveAttribute('aria-current', 'page');
      }
      if (id === 'jan') {
        await expect(page.locator('#ekran .karty-dokumentow > li').first().locator('.status-pill')).toHaveText('Wygasa za 48 dni');
        await expect(page.locator('#ekran .karty-dokumentow > li').first().locator('.status-pill.uwaga svg')).toHaveCount(1);
      }
      bezBledow(z);
    });
  }
});

/* ======================================================================= */
/* 7. Uporządkuj (Ewa)                                                      */
/* ======================================================================= */
test.describe('Z-003/7: Uporządkuj', () => {
  test('Ewa: skraje aria-disabled, W dół na mDowodzie, komunikat, fokus, klawiatura, kolejność na liście i na Start, po przeładowaniu, brak draggable', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'ewa');
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=uporzadkuj]').click();
    await expect(h1(page)).toHaveText('Uporządkuj dokumenty');
    await expect(h1(page)).toBeFocused();

    const gora = (d) => page.locator(`#ekran [data-akcja=przesun][data-arg="${d}|-1"]`);
    const dol = (d) => page.locator(`#ekran [data-akcja=przesun][data-arg="${d}|1"]`);
    await expect(gora('mdowod')).toHaveAttribute('aria-disabled', 'true');
    await expect(dol('pojazd')).toHaveAttribute('aria-disabled', 'true');
    for (const d of ['nauczyciel', 'prawojazdy', 'pojazd']) await expect(gora(d)).not.toHaveAttribute('aria-disabled', 'true');
    for (const d of ['mdowod', 'nauczyciel', 'prawojazdy']) await expect(dol(d)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(gora('mdowod')).toHaveAccessibleName(/W\sgórę.*mDowód/);

    // kliknięcie zablokowanego skraju nic nie zmienia
    await gora('mdowod').click({ force: true });
    await page.waitForTimeout(150);
    await expect(page.locator('#ekran .porzadek .tekst b')).toHaveText(OSOBY.ewa.dokumenty);
    await expect(page.locator('#ekran .porzadek-status')).toHaveText('');

    // samą klawiaturą: Tab do „W dół: mDowód”, Enter
    await h1(page).focus();
    let trafiony = false;
    for (let i = 0; i < 20 && !trafiony; i++) {
      await page.keyboard.press('Tab');
      trafiony = await page.evaluate(() => document.activeElement?.dataset?.arg === 'mdowod|1');
    }
    expect(trafiony, 'Tab dochodzi do „W dół: mDowód”').toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('#ekran .porzadek-status')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await expect(page.locator('#ogloszenie')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await expect(page.locator('#ekran .porzadek .tekst b')).toHaveText(['Legitymacja nauczyciela', 'mDowód', 'mPrawo jazdy', 'Pojazd']);
    await expect(page.locator('#ekran .porzadek li').nth(1)).toContainText('Pozycja 2 z 4');
    await expect(dol('mdowod'), 'fokus zostaje na przycisku mDowodu').toBeFocused();
    const obrys = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return `${cs.outlineStyle} ${cs.outlineWidth}`; });
    expect(obrys, 'fokus po przeniesieniu jest widoczny').toBe('solid 3px');
    await expect(page.locator('#ekran .porzadek-status')).toBeVisible();
    await zrzut(page, 'Z-003-uporzadkuj-ewa.png');

    // Spacja: dalej w dół (pozycja 3), Shift+Tab do „W górę”, Spacja: z powrotem na 2
    await page.keyboard.press('Space');
    await expect(page.locator('#ekran .porzadek-status')).toHaveText('mDowód jest teraz na pozycji 3 z 4.');
    await expect(page.locator('#ogloszenie')).toHaveText('mDowód jest teraz na pozycji 3 z 4.');
    await expect(dol('mdowod')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(gora('mdowod')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#ekran .porzadek-status')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await expect(page.locator('#ogloszenie')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await expect(gora('mdowod')).toBeFocused();
    await expect(page.locator('#ekran .porzadek .tekst b')).toHaveText(['Legitymacja nauczyciela', 'mDowód', 'mPrawo jazdy', 'Pojazd']);

    const draggable = () => page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => el.hasAttribute('draggable') || el.draggable === true).map((el) => el.outerHTML.slice(0, 80)));
    expect(await draggable(), 'elementy draggable na ekranie Uporządkuj').toEqual([]);

    // Gotowe → lista Dokumenty w nowej kolejności
    await page.locator('#ekran .przycisk.glowny[data-akcja=wstecz]').click();
    await expect(h1(page)).toHaveText('Dokumenty');
    const nowa = ['Legitymacja nauczyciela', 'mDowód', 'mPrawo jazdy', 'Pojazd'];
    await expect(page.locator('#ekran .karty-dokumentow .dok-nazwa')).toHaveText(nowa);
    expect(await draggable(), 'elementy draggable na liście Dokumenty').toEqual([]);
    await idzZakladka(page, 'start');
    await expect(page.locator('#ekran [data-akcja=otworz-dokument] b')).toHaveText(nowa.slice(0, 3));
    expect(await draggable(), 'elementy draggable na Start').toEqual([]);

    // po przeładowaniu
    expect((await stan(page)).kolejnoscDokumentow.ewa).toEqual(['nauczyciel', 'mdowod', 'prawojazdy', 'pojazd']);
    await page.reload();
    await expect(h1(page)).toHaveText('Dzień dobry, Ewo');
    await expect(page.locator('#ekran [data-akcja=otworz-dokument] b')).toHaveText(nowa.slice(0, 3));
    await idzZakladka(page, 'dokumenty');
    await expect(page.locator('#ekran .karty-dokumentow .dok-nazwa')).toHaveText(nowa);
    // kolejność Ewy nie zmienia dokumentów innych osób
    await wybierzOsobe(page, 'kacper');
    await idzZakladka(page, 'dokumenty');
    await expect(page.locator('#ekran .karty-dokumentow .dok-nazwa')).toHaveText(OSOBY.kacper.dokumenty);
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 8. Sprawy                                                                */
/* ======================================================================= */
test.describe('Z-003/8: Sprawy', () => {
  for (const id of ID_OSOB) {
    test(`${id}: „W toku” pusty, „Bliscy i upoważnienia” z podsekcjami${id === 'halina' ? ', przycisk „Upoważnij bliską osobę”' : ''}`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      await idzZakladka(page, 'sprawy');
      await expect(h1(page)).toHaveText('Sprawy');
      const ekran = page.locator('#ekran');
      await expect(ekran.locator('h2.sekcja')).toHaveText(['W toku', 'Bliscy i upoważnienia']);
      await expect(ekran.locator('.stan-pusty').first()).toContainText('Nie masz jeszcze spraw w toku.');
      await expect(ekran.locator('h3.podsekcja')).toHaveText(['Upoważnienia od Ciebie', 'Upoważnienia dla Ciebie']);
      const przycisk = ekran.getByRole('button', { name: 'Upoważnij bliską osobę' });
      await expect(przycisk).toHaveCount(id === 'halina' ? 1 : 0);
      const forma = ['kacper', 'jan'].includes(id) ? 'upoważniłeś' : 'upoważniłaś';
      await expect(ekran).toContainText(`Nikogo jeszcze nie ${forma}.`);
      await expect(ekran).toContainText('Nikt Cię jeszcze nie upoważnił.');
      if (id === 'halina') {
        await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
        await zrzut(page, 'Z-003-sprawy-halina-prosciej.png');
      }
      bezBledow(z);
    });
  }
});

/* ======================================================================= */
/* 9. Prywatność                                                            */
/* ======================================================================= */
test.describe('Z-003/9: Prywatność', () => {
  for (const id of ID_OSOB) {
    test(`${id}: dziennik, 18+, status PESEL`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      await idzZakladka(page, 'prywatnosc');
      await expect(h1(page)).toHaveText('Prywatność');
      const dziennik = page.locator('#ekran [data-akcja=start-dziennik]');
      await expect(dziennik).toContainText('Kto sprawdzał Twoje dane');
      await expect(dziennik).toContainText(id === 'kacper' ? '3 sprawdzenia w ostatnich 90 dniach' : 'Nikt ich nie sprawdzał w ostatnich 90 dniach');
      await expect(page.locator('#ekran [data-akcja=start-18plus]')).toContainText('Potwierdź tylko wiek 18+');
      const pesel = page.locator('#ekran .pesel-status');
      await expect(pesel).toContainText(OSOBY[id].pesel);
      await expect(pesel.locator('.status-pill')).toHaveText(id === 'kacper' ? 'Zastrzeżony od 14.08.2026' : 'Niezastrzeżony');
      await expect(pesel.locator('.status-pill svg')).toHaveCount(1);
      if (id === 'kacper') await zrzut(page, 'Z-003-prywatnosc-kacper.png');
      bezBledow(z);
    });
  }
});

/* ======================================================================= */
/* 10. Pisma (Halina)                                                       */
/* ======================================================================= */
test.describe('Z-003/10: Pisma', () => {
  test('Halina: licznik 1, nazwa „1 nowe”; po otwarciu licznik znika, karta znika ze Start; fokus po otwarciu na h1', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    const pisma = page.locator('#pasek [data-akcja=pisma]');
    await expect(pisma.locator('.licznik-nowych')).toHaveText('1');
    await expect(pisma).toHaveAccessibleName(/1\snowe/);
    await expect(page.locator('#ekran .karta-sprawy h3', { hasText: 'Nowa decyzja z Urzędu Miasta Lublin' })).toHaveCount(1);

    await pisma.click();
    await expect(h1(page)).toHaveText('Pisma');
    await expect(page.locator('#ekran [data-akcja=otworz-pismo]')).toContainText('Nowe');
    await page.locator('#ekran [data-akcja=otworz-pismo][data-arg=um-lublin]').click();
    await expect(h1(page)).toHaveText('Decyzja w sprawie podatku od nieruchomości na 2026 r.');
    await expect(pisma.locator('.licznik-nowych')).toHaveCount(0);
    await expect(page.locator('#pasek [data-akcja=pisma]')).not.toHaveAccessibleName(/now/);
    await expect(page.locator('#pasek [data-akcja=pisma]')).toHaveAccessibleName('Pisma');
    await page.waitForTimeout(150);
    const aktywny = await page.evaluate(() => `${document.activeElement?.tagName}${document.activeElement?.id ? '#' + document.activeElement.id : ''}`);
    expect.soft(aktywny, 'element z fokusem po otwarciu nowego pisma').toBe('H1');
    await expect.soft(h1(page), 'fokus na h1 pisma po oznaczeniu jako przeczytane').toBeFocused();
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await zrzut(page, 'Z-003-pismo-halina-prosciej.png');
    expect((await stan(page)).przeczytanePisma).toEqual(['halina:um-lublin']);

    await idzZakladka(page, 'start');
    await expect(page.locator('#ekran .karta-sprawy h3', { hasText: 'Nowa decyzja z Urzędu Miasta Lublin' })).toHaveCount(0);
    await expect(page.locator('#ekran .karta-sprawy')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('#pasek [data-akcja=pisma] .licznik-nowych')).toHaveCount(0);
    bezBledow(z);
  });

  test('karta „Przeczytaj pismo” na Start otwiera pismo; pozostałe osoby bez licznika', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await page.locator('#ekran .karta-sprawy .przycisk.glowny[data-akcja=otworz-pismo]').click();
    await expect(h1(page)).toHaveText('Decyzja w sprawie podatku od nieruchomości na 2026 r.');
    await expect(page.locator('#pasek [data-akcja=pisma] .licznik-nowych')).toHaveCount(0);
    for (const id of ['marta', 'ewa', 'kacper', 'jan']) {
      await wybierzOsobe(page, id);
      await expect(page.locator('#pasek [data-akcja=pisma] .licznik-nowych')).toHaveCount(0);
      await expect(page.locator('#pasek [data-akcja=pisma]')).toHaveAccessibleName('Pisma');
    }
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 11. O prototypie                                                         */
/* ======================================================================= */
test.describe('Z-003/11: O prototypie', () => {
  test('autorzy, dane fikcyjne, nieoficjalna aplikacja, MIT, Janusz Cieszyński; Wstecz', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await otworzMenu(page);
    await page.locator('#warstwy [data-akcja=o-prototypie]').click();
    await zamknijArkuszCzekaj(page);
    await expect(h1(page)).toHaveText('O prototypie');
    await expect(h1(page)).toBeFocused();
    const e = page.locator('#ekran');
    await expect(e).toContainText('Kamil Piejko');
    await expect(e).toContainText('Mateusz Grabowski');
    await expect(e).toContainText(/dane są fikcyjne/);
    await expect(e).toContainText('To nie jest oficjalna aplikacja');
    await expect(e).toContainText('MIT');
    await expect(e).toContainText('Janusz Cieszyński');
    await zrzut(page, 'Z-003-o-prototypie.png');
    await wstecz(page);
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 12. Zacznij pokaz od nowa                                                */
/* ======================================================================= */
test.describe('Z-003/12: Zacznij pokaz od nowa', () => {
  test('po zmianach (Prościej u Marty, kolejność u Ewy, pismo Haliny) wszystko wraca; osoba Marta; komunikat', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await ustawTryb(page, true);
    await wybierzOsobe(page, 'ewa');
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=uporzadkuj]').click();
    await page.locator('#ekran [data-akcja=przesun][data-arg="mdowod|1"]').click();
    await expect(page.locator('#ekran .porzadek-status')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await expect(page.locator('#ogloszenie')).toHaveText('mDowód jest teraz na pozycji 2 z 4.');
    await wybierzOsobe(page, 'halina');
    await page.locator('#pasek [data-akcja=pisma]').click();
    await page.locator('#ekran [data-akcja=otworz-pismo][data-arg=um-lublin]').click();
    await expect(page.locator('#pasek [data-akcja=pisma] .licznik-nowych')).toHaveCount(0);
    const przed = await stan(page);
    expect(przed.trybProsciej.marta).toBe(true);
    expect(przed.kolejnoscDokumentow.ewa).toBeTruthy();
    expect(przed.przeczytanePisma).toContain('halina:um-lublin');

    // Anuluj nic nie zmienia
    await otworzMenu(page);
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
    await expect(arkusz(page)).toContainText('Zacząć pokaz od nowa?');
    await page.locator('#warstwy .przycisk[data-akcja=zamknij-arkusz]').click();
    await zamknijArkuszCzekaj(page);
    expect((await stan(page)).przeczytanePisma).toContain('halina:um-lublin');

    await otworzMenu(page);
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click();
    await expect(arkusz(page)).toContainText('Zacząć pokaz od nowa?');
    await expect(arkusz(page)).toHaveAttribute('aria-modal', 'true');
    await zrzut(page, 'Z-003-reset-potwierdzenie.png');
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await zamknijArkuszCzekaj(page);

    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toHaveAccessibleName('Marta Kowalczyk. Zmień osobę w pokazie');
    await expect(page.locator('#komunikat')).toHaveText('Pokaz zaczyna się od nowa. Widzisz aplikację Marty Kowalczyk.');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'zwykly');
    await expect(prosciejBtn(page)).toHaveAttribute('aria-pressed', 'false');
    expect(new URL(page.url()).search).toBe('');
    const po = await stan(page);
    expect(po.osoba).toBe('marta');
    expect(po.trybProsciej).toEqual({ marta: false, halina: true, ewa: false, kacper: false, jan: false });
    expect(po.kolejnoscDokumentow).toEqual({});
    expect(po.przeczytanePisma).toEqual([]);
    // przeładowanie zaraz po resecie (adres bez ?osoba): Marta, tryb zwykły
    await page.reload();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'zwykly');

    await wybierzOsobe(page, 'ewa');
    await idzZakladka(page, 'dokumenty');
    await expect(page.locator('#ekran .karty-dokumentow .dok-nazwa')).toHaveText(OSOBY.ewa.dokumenty);
    await wybierzOsobe(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(page.locator('#pasek [data-akcja=pisma] .licznik-nowych')).toHaveText('1');
    await expect(page.locator('#ekran .karta-sprawy')).toHaveCount(2);
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 13. Brak poziomego przewijania                                           */
/* ======================================================================= */
test.describe('Z-003/13: brak poziomego przewijania 390 px', () => {
  for (const id of ID_OSOB) {
    test(`${id}: 4 zakładki × 2 tryby (oraz Uporządkuj, szczegóły dokumentu, menu)`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      const bledy = [];
      for (const prosciej of [false, true]) {
        await ustawTryb(page, prosciej);
        const t = prosciej ? 'prosciej' : 'zwykly';
        for (const zk of ZAKLADKI) { await idzZakladka(page, zk.id); bledy.push(...await zmierzPoziom(page, `${id}/${t}/${zk.id}`)); }
        await idzZakladka(page, 'dokumenty');
        await page.locator('#ekran [data-akcja=uporzadkuj]').click();
        bledy.push(...await zmierzPoziom(page, `${id}/${t}/uporzadkuj`));
        await idzZakladka(page, 'dokumenty');
        await page.locator('#ekran [data-akcja=dokument]').first().click();
        bledy.push(...await zmierzPoziom(page, `${id}/${t}/dokument`));
        await idzZakladka(page, 'dokumenty');
        await idzZakladka(page, 'start');
        await otworzMenu(page);
        await page.waitForTimeout(300);
        bledy.push(...await zmierzPoziom(page, `${id}/${t}/menu`));
        await page.keyboard.press('Escape');
        await zamknijArkuszCzekaj(page);
      }
      if (bledy.length) console.log(`[poziom ${id}]\n${bledy.join('\n')}`);
      expect.soft(bledy, 'elementy wystające poza 390 px').toEqual([]);
      bezBledow(z);
    });
  }
});

test.describe('Z-003/13: Halina w Prościej przy 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('4 zakładki, Uporządkuj, dokument, pisma, pismo, O prototypie, menu — bez wystawania; zrzut', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    const bledy = [];
    bledy.push(...await zmierzPoziom(page, '320/start'));
    await zrzut(page, 'Z-003-320-halina-prosciej.png');
    for (const zk of ZAKLADKI.slice(1)) { await idzZakladka(page, zk.id); bledy.push(...await zmierzPoziom(page, `320/${zk.id}`)); }
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=uporzadkuj]').click();
    bledy.push(...await zmierzPoziom(page, '320/uporzadkuj'));
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=dokument]').first().click();
    bledy.push(...await zmierzPoziom(page, '320/dokument'));
    await page.locator('#pasek [data-akcja=pisma]').click();
    bledy.push(...await zmierzPoziom(page, '320/pisma'));
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    bledy.push(...await zmierzPoziom(page, '320/pismo'));
    await otworzMenu(page);
    await page.waitForTimeout(300);
    bledy.push(...await zmierzPoziom(page, '320/menu'));
    await page.locator('#warstwy [data-akcja=o-prototypie]').click();
    await zamknijArkuszCzekaj(page);
    bledy.push(...await zmierzPoziom(page, '320/o-prototypie'));
    // cele dotykowe przy 320 px w Prościej
    const cele = [];
    for (const zk of ZAKLADKI) { await idzZakladka(page, zk.id); cele.push(...(await zmierzCele(page, 56, `320/${zk.id}`)).wyjatki); }
    if (bledy.length || cele.length) console.log(`[320]\n${[...bledy, ...cele].join('\n')}`);
    expect.soft(bledy, 'elementy wystające poza 320 px').toEqual([]);
    expect.soft(cele, 'cele < 56 px przy 320 px').toEqual([]);
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 14. Fokus widoczny i jeden h1                                            */
/* ======================================================================= */
test.describe('Z-003/14: fokus widoczny, jeden h1', () => {
  for (const [id, prosciej] of [['marta', false], ['halina', true]]) {
    const min = prosciej ? 4 : 3;
    test(`${id} (${prosciej ? 'Prościej' : 'zwykły'}): każdy przystanek Tab na 4 zakładkach ma obrys solid ≥ ${min} px`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, id);
      await expect(page.locator('#telefon')).toHaveAttribute('data-mode', prosciej ? 'prosciej' : 'zwykly');
      const zle = [];
      let przystanki = 0;
      for (const zk of ZAKLADKI) {
        await idzZakladka(page, zk.id);
        const widziane = new Set();
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press('Tab');
          const s = await page.evaluate(() => {
            const a = document.activeElement;
            if (!a || a === document.body) return null;
            const cs = getComputedStyle(a);
            return { klucz: `${a.tagName}|${a.dataset.akcja || ''}|${a.dataset.arg || ''}|${(a.innerText || '').trim().slice(0, 30)}`,
              styl: cs.outlineStyle, szer: parseFloat(cs.outlineWidth) };
          });
          if (!s) continue;
          if (widziane.has(s.klucz)) break;
          widziane.add(s.klucz);
          przystanki++;
          if (s.styl !== 'solid' || s.szer < min) zle.push(`${zk.id}: ${s.klucz.replace(/\n/g, ' ')} → ${s.styl} ${s.szer}px`);
        }
      }
      console.log(`[fokus ${id}] przystanków Tab: ${przystanki}; bez obrysu: ${zle.length}\n${zle.join('\n')}`);
      expect(przystanki).toBeGreaterThan(20);
      expect.soft(zle, `przystanki Tab bez obrysu solid ≥ ${min} px`).toEqual([]);
      bezBledow(z);
    });
  }

  test('pierwszy Tab na przycisku: solid 3 px (zwykły) i 4 px (Prościej)', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await page.keyboard.press('Tab');
    const obrys = () => page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return { tag: document.activeElement.tagName, styl: cs.outlineStyle, szer: parseFloat(cs.outlineWidth) }; });
    expect(await obrys()).toEqual({ tag: 'BUTTON', styl: 'solid', szer: 3 });
    await page.keyboard.press('Tab');
    await expect(prosciejBtn(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(prosciejBtn(page)).toBeFocused();
    const o = await obrys();
    expect(o.styl).toBe('solid');
    expect(o.szer).toBeGreaterThanOrEqual(4);
    bezBledow(z);
  });

  test('na każdym ekranie dokładnie jeden h1 (zakładki, dokument, Uporządkuj, Pisma, pismo, O prototypie, ekran zastępczy)', async ({ page }) => {
    const z = obserwuj(page);
    const liczH1 = () => page.evaluate(() => document.querySelectorAll('h1').length);
    const wyniki = [];
    const sprawdz = async (gdzie) => { await expect(h1(page)).toBeVisible(); wyniki.push([gdzie, await liczH1()]); };
    for (const id of ['marta', 'halina']) {
      await zaladuj(page, id);
      for (const zk of ZAKLADKI) { await idzZakladka(page, zk.id); await sprawdz(`${id}/${zk.id}`); }
      await idzZakladka(page, 'dokumenty');
      await page.locator('#ekran [data-akcja=dokument]').first().click(); await sprawdz(`${id}/dokument`);
      await idzZakladka(page, 'dokumenty');
      await page.locator('#ekran [data-akcja=uporzadkuj]').click(); await sprawdz(`${id}/uporzadkuj`);
      await page.locator('#pasek [data-akcja=pisma]').click(); await sprawdz(`${id}/pisma`);
      await page.locator('#ekran [data-akcja=otworz-pismo]').first().click(); await sprawdz(`${id}/pismo`);
      await idzZakladka(page, 'start');
      await page.locator('#ekran [data-akcja=asystent]').click(); await sprawdz(`${id}/brak`);
      await otworzMenu(page);
      wyniki.push([`${id}/menu (arkusz otwarty)`, await liczH1()]);
      await page.locator('#warstwy [data-akcja=o-prototypie]').click();
      await zamknijArkuszCzekaj(page);
      await sprawdz(`${id}/o-prototypie`);
    }
    expect(wyniki.filter(([, n]) => n !== 1)).toEqual([]);
    bezBledow(z);
  });
});

/* ======================================================================= */
/* 15. Przyciski przepływów z kolejnych zadań → ekran zastępczy             */
/* ======================================================================= */
test.describe('Z-003/15: ekran zastępczy dla przepływów z kolejnych zadań', () => {
  const PRZYPADKI = [
    { osoba: 'marta', zakladka: 'start', cel: (p) => p.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Sprawdź i potwierdź' }), opis: '„Sprawdź i potwierdź” (Marta)', h1Przed: 'Dzień dobry, Marto' },
    { osoba: 'marta', zakladka: 'start', cel: (p) => p.locator('#ekran .karta-sprawy .link', { hasText: 'Nie chcę składać wniosku teraz' }), opis: '„Nie chcę składać wniosku teraz” (Marta)', h1Przed: 'Dzień dobry, Marto' },
    { osoba: 'marta', zakladka: 'start', cel: (p) => p.locator('#ekran [data-akcja=asystent]'), opis: 'pole „Znajdź sprawę lub zapytaj”', h1Przed: 'Dzień dobry, Marto' },
    { osoba: 'jan', zakladka: 'start', cel: (p) => p.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Złóż wniosek o nowy dowód' }), opis: '„Złóż wniosek o nowy dowód” (Jan, Start)', h1Przed: 'Dzień dobry, Janie' },
    { osoba: 'kacper', zakladka: 'start', cel: (p) => p.locator('#ekran .karta-sprawy .przycisk.glowny'), opis: '„Zobacz, kto sprawdzał” (Kacper, Start)', h1Przed: 'Dzień dobry, Kacprze' },
    { osoba: 'halina', zakladka: 'start', cel: (p) => p.locator('#ekran .karta-sprawy .przycisk.glowny', { hasText: 'Upoważnij bliską osobę' }), opis: '„Upoważnij bliską osobę” (Halina, Start)', h1Przed: 'Dzień dobry, Halino' },
    { osoba: 'halina', zakladka: 'sprawy', cel: (p) => p.locator('#ekran [data-akcja=start-upowaznienie]'), opis: '„Upoważnij bliską osobę” (Halina, Sprawy)', h1Przed: 'Sprawy' },
    { osoba: 'kacper', zakladka: 'prywatnosc', cel: (p) => p.locator('#ekran [data-akcja=start-dziennik]'), opis: '„Kto sprawdzał Twoje dane” (Prywatność)', h1Przed: 'Prywatność' },
    { osoba: 'kacper', zakladka: 'prywatnosc', cel: (p) => p.locator('#ekran [data-akcja=start-18plus]'), opis: '„Potwierdź tylko wiek 18+” (Prywatność)', h1Przed: 'Prywatność' }
  ];
  for (const pr of PRZYPADKI) {
    test(`${pr.opis} → „${ZASTEPCZY}”, Wróć i Wstecz wracają`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, pr.osoba);
      if (pr.zakladka !== 'start') await idzZakladka(page, pr.zakladka);
      await expect(h1(page)).toHaveText(pr.h1Przed);
      await pr.cel(page).click();
      await expect(h1(page)).toHaveText(ZASTEPCZY);
      await expect(h1(page)).toBeFocused();
      const wroc = page.locator('#ekran button.wstecz', { hasText: 'Wróć' });
      await expect(wroc).toBeVisible();
      await wroc.click();
      await expect(h1(page)).toHaveText(pr.h1Przed);
      await expect(h1(page)).toBeFocused();
      // drugi raz: górny przycisk Wstecz
      await pr.cel(page).click();
      await expect(h1(page)).toHaveText(ZASTEPCZY);
      await page.locator('#ekran button.wstecz').click();
      await expect(h1(page)).toHaveText(pr.h1Przed);
      bezBledow(z);
    });
  }

  test('Jan: „Złóż wniosek o nowy dowód” w szczegółach mDowodu i Halina: „Wyjaśnij prostym językiem” w piśmie → ekran zastępczy, Wróć', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'jan');
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=dokument][data-arg=mdowod]').click();
    await expect(h1(page)).toHaveText('mDowód');
    await page.locator('#ekran [data-akcja=start-dowod]').click();
    await expect(h1(page)).toHaveText(ZASTEPCZY);
    await page.locator('#ekran button.wstecz').click();
    await expect(h1(page)).toHaveText('mDowód');
    await wybierzOsobe(page, 'halina');
    await page.locator('#pasek [data-akcja=pisma]').click();
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').click();
    await expect(h1(page)).toHaveText(ZASTEPCZY);
    await page.locator('#ekran button.wstecz').click();
    await expect(h1(page)).toHaveText('Decyzja w sprawie podatku od nieruchomości na 2026 r.');
    bezBledow(z);
  });
});

/* ======================================================================= */
/* Zrzut: ramka desktopowa z Haliną                                         */
/* ======================================================================= */
test.describe('Z-003: ramka desktopowa 1280×1000', () => {
  test.use({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
  test('Halina w Prościej w ramce; zrzut', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await expect(page.locator('.phone')).toBeVisible();
    await expect(page.locator('#ekran .karta-sprawy')).toHaveCount(2);
    const bledy = await zmierzPoziom(page, 'desktop/start').then((b) => b.filter((x) => !x.includes('dokument scrollWidth')));
    expect.soft(bledy.filter((b) => b.includes('#ekran'))).toEqual([]);
    await zrzut(page, 'Z-003-ramka-desktop-halina.png');
    bezBledow(z);
  });
});
