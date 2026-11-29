// Z-008 — testy testera e2e: szuflada asystenta (SPEC rozdz. 6 i 7/Wspólne).
// 5 osób (+ Ewa w kontekście mamy), 390×844 w obu trybach, 320 px, 1280 px; odpowiedzi zależne od stanu, pytania pisane,
// escapowanie, przyciski w odpowiedziach, .ics, mikrofon, fokus, aria-live, przewijanie, klawiatura, cele, wyścigi.
// Testy oznaczone [BŁĄD] opisują zachowanie oczekiwane — nie przechodzą, dopóki błąd jest w kodzie.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, zrzut, ustawTryb, stan, zmierzCele, zmierzPoziom, KLUCZ_STANU
} from './pomocnicze.mjs';

const P = 'Z-008-tester-';
const odpowiedzi = (page) => page.locator('#warstwy .rozmowa .asystent-dymek:not(.pisze)');
const moje = (page) => page.locator('#warstwy .rozmowa .moj-dymek');
const wpis = (page) => page.locator('#asystent-wpis');
const chip = (page, id) => page.locator(`#warstwy [data-akcja=asystent-podpowiedz][data-arg="${id}"]`);
const fokus = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return { tag: a?.tagName, id: a?.id || '', akcja: a?.dataset?.akcja || '', arg: a?.dataset?.arg || '', wPanelu: !!a?.closest('#panel-pokazu') };
});

/* stan startowy ustawiony w przeglądarce (bez przeklikiwania całych przepływów) */
const STANY = {
  'marta-wyslany': `s.wniosek800 = 'wyslany'; s.sprawy = [{ id: '800plus', osoba: 'marta', wyslano: '28.11.2026, 10:20' }];`,
  'jan-wizyta': `s.wniosekDowod = { status: 'wyslany', wizyta: { ...WNIOSEK_DOWOD.wizyta }, poWizycie: false, podpis: true, urzad: 'powstania' };
    s.sprawy = [{ id: 'dowod', osoba: 'jan', wyslano: '28.11.2026, 10:20' }];`,
  'jan-bez-rezerwacji': `s.wniosekDowod = { status: 'wyslany', wizyta: null, poWizycie: false, podpis: true, urzad: 'powstania' };
    s.sprawy = [{ id: 'dowod', osoba: 'jan', wyslano: '28.11.2026, 10:20' }];`,
  'jan-po-wizycie': `s.wniosekDowod = { status: 'wyslany', wizyta: { ...WNIOSEK_DOWOD.wizyta }, poWizycie: true, podpis: true, urzad: 'powstania' };
    s.sprawy = [{ id: 'dowod', osoba: 'jan', wyslano: '28.11.2026, 10:20' }];`,
  upow: `s.upowaznienie = { nr: UPOWAZNIENIE.nr, od: 'halina', dla: 'ewa', zakres: ['recepty', 'pisma', 'gmina'], do: '30.11.2027',
    status: 'aktywne', nadano: '28.11.2026, 10:15', cofnieto: null, dziennik: [] };`,
  'upow-mama': `s.upowaznienie = { nr: UPOWAZNIENIE.nr, od: 'halina', dla: 'ewa', zakres: ['recepty', 'pisma', 'gmina'], do: '30.11.2027',
    status: 'aktywne', nadano: '28.11.2026, 10:15', cofnieto: null, dziennik: [] }; s.dzialamWImieniu = 'halina';`
};

async function ustaw(page, osoba, nazwa) {
  await page.goto(`./?osoba=${osoba}`);
  await page.evaluate(([k, kod, os]) => {
    const s = Stan.poczatkowy();
    s.osoba = os;
    new Function('s', kod)(s);
    localStorage.setItem(k, JSON.stringify(s));
  }, [KLUCZ_STANU, nazwa ? STANY[nazwa] : '', osoba]);
  await zaladuj(page, osoba);
}

/* strażnik: Face ID / PIN nigdy nie pojawia się w czasie rozmowy z asystentem */
async function strazFaceId(page) {
  await page.addInitScript(() => {
    window.__weryfikacje = 0;
    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(() => {
        if (document.querySelector('#weryfikacja').children.length || document.querySelector('#warstwy #pin')) window.__weryfikacje += 1;
      }).observe(document.body, { childList: true, subtree: true });
    });
  });
}
const weryfikacje = (page) => page.evaluate(() => window.__weryfikacje);

async function otworzZStart(page) {
  await page.locator('#ekran [data-akcja=asystent]').click();
  await expect(arkusz(page)).toBeVisible();
  await expect(wpis(page)).toBeFocused();
}

async function zapytaj(page, tekst) {
  const przed = await odpowiedzi(page).count();
  await wpis(page).fill(tekst);
  await wpis(page).press('Enter');
  await expect(odpowiedzi(page)).toHaveCount(przed + 1, { timeout: 3000 });
  await expect(page.locator('#warstwy .pisze')).toHaveCount(0);
  return odpowiedzi(page).last();
}

/* D-21: chipy zależą od osoby; trzy pytania z SPEC zadajemy chipem, a gdy go nie ma — wpisując to samo pytanie */
const PYTANIA_SPEC = { pismo: 'Wyjaśnij pismo', 800: 'Kiedy dostanę 800+?', odciski: 'Jak złożyć odciski palców?' };
async function kliknijChip(page, id) {
  if (!(await chip(page, id).count()) && PYTANIA_SPEC[id]) return zapytaj(page, PYTANIA_SPEC[id]);
  const przed = await odpowiedzi(page).count();
  await chip(page, id).click();
  await expect(odpowiedzi(page)).toHaveCount(przed + 1, { timeout: 3000 });
  return odpowiedzi(page).last();
}

/* poziome wystawanie także w przewijanej treści arkusza i w dymkach */
const poziomArkusza = (page) => page.evaluate(() => {
  const b = [];
  const t = document.querySelector('#warstwy .arkusz-tresc');
  if (t && t.scrollWidth > t.clientWidth + 1) b.push(`.arkusz-tresc scrollWidth ${t.scrollWidth} > ${t.clientWidth}`);
  const a = document.querySelector('#warstwy .arkusz');
  if (a) for (const d of a.querySelectorAll('.dymek, .chip, .przycisk')) {
    const r = d.getBoundingClientRect(), ra = a.getBoundingClientRect();
    if (r.right > ra.right + 1 || r.left < ra.left - 1) b.push(`${d.className} wystaje (${r.left.toFixed(0)}–${r.right.toFixed(0)} poza ${ra.left.toFixed(0)}–${ra.right.toFixed(0)})`);
  }
  return b;
});

/* ------------------------------------------------------------------------------------------------------------------ */
/* Macierz: osoby × szerokości. Trzy chipy, każdy daje odpowiedź, układ, cele, zrzut. */
const CHIPY = {
  marta: ['Kiedy dostanę 800+?', 'Jak zmienić konto do wypłaty?', 'Co, jeśli dane Zofii się nie zgadzają?'],
  halina: ['Wyjaśnij pismo', 'Jak odebrać receptę?', 'Co obejmuje upoważnienie?'],
  ewa: ['Wyjaśnij pismo', 'Kiedy zrobić badanie techniczne?', 'Co obejmuje upoważnienie?'],
  'ewa-mama': ['Wyjaśnij pismo', 'Jak odebrać receptę?', 'Co obejmuje upoważnienie?'],
  kacper: ['Kto sprawdzał moje dane?', 'Jak pokazać tylko wiek 18+?', 'Jak zgłosić sprawdzenie do UODO?'],
  jan: ['Jak złożyć odciski palców?', 'Jakie zdjęcie do dowodu?', 'Kiedy odbiorę nowy dowód?']
};
const OSOBY = [
  { id: 'marta' }, { id: 'halina' }, { id: 'ewa' }, { id: 'ewa', stan: 'upow-mama', nazwa: 'ewa-mama' }, { id: 'kacper' }, { id: 'jan' }
];
const WIDOKI = [
  { nazwa: '390-zwykly', w: 390, h: 844, prosciej: false },
  { nazwa: '390-prosciej', w: 390, h: 844, prosciej: true },
  { nazwa: '320', w: 320, h: 640, prosciej: null },
  { nazwa: '1280', w: 1280, h: 1000, prosciej: null }
];

for (const o of OSOBY) {
  for (const v of WIDOKI) {
    const nazwa = o.nazwa || o.id;
    test(`macierz ${nazwa} @ ${v.nazwa}: 3 chipy działają, układ i cele, bez Face ID`, async ({ page }) => {
      await strazFaceId(page);
      await page.setViewportSize({ width: v.w, height: v.h });
      const z = obserwuj(page);
      await ustaw(page, o.id, o.stan);
      if (v.prosciej !== null) await ustawTryb(page, v.prosciej);
      const prosciej = (await page.locator('#telefon').getAttribute('data-mode')) === 'prosciej';
      const przed = await stan(page);
      if (o.stan === 'upow-mama') {
        await expect(page.locator('#ekran [data-akcja=asystent]')).toHaveCount(0);   // obserwacja: brak pola na „Sprawach mamy”
        await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
        await expect(arkusz(page)).toBeVisible();
        await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
      } else {
        await otworzZStart(page);
      }
      const chipy = page.locator('#warstwy [data-akcja=asystent-podpowiedz]');
      await expect(chipy).toHaveCount(3);
      await expect(chipy).toHaveText(CHIPY[nazwa]);
      await expect(page.locator('#warstwy [data-akcja=asystent-mikrofon]')).toBeVisible();
      await zrzut(page, `${P}${nazwa}-${v.nazwa}-otwarta.png`);
      // każdy chip tej osoby ma odpowiedź; trzy pytania z SPEC też (chipem albo wpisane)
      for (const id of [...await chipy.evaluateAll((els) => els.map((e) => e.dataset.arg)), 'pismo', '800', 'odciski']) {
        const odp = await kliknijChip(page, id);
        expect((await odp.innerText()).trim().length, `odpowiedź na ${id}`).toBeGreaterThan(20);
      }
      expect.soft(await zmierzCele(page, prosciej ? 56 : 48), 'cele dotykowe').toEqual([]);
      expect.soft([...await zmierzPoziom(page), ...await poziomArkusza(page)], 'poziome przewijanie').toEqual([]);
      await zrzut(page, `${P}${nazwa}-${v.nazwa}-po-chipach.png`);
      expect(await weryfikacje(page), 'Face ID / PIN wywołany przez asystenta').toBe(0);
      const po = await stan(page);
      expect(po.wniosek800).toBe(przed.wniosek800);
      expect(po.wniosekDowod).toEqual(przed.wniosekDowod);
      expect(po.sprawy).toEqual(przed.sprawy);
      await page.keyboard.press('Escape');
      await expect(arkusz(page)).toHaveCount(0);
      bezBledow(z);
    });
  }
}

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Odpowiedzi zależne od stanu', () => {
  test('800+: Marta przed wysłaniem → „Sprawdź wniosek o 800+”; po wysłaniu → „Zobacz postęp sprawy” prowadzi do sprawy', async ({ page }) => {
    await strazFaceId(page);
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    let odp = await kliknijChip(page, '800');
    await expect(odp).toContainText('Najpierw wyślij wniosek');
    await expect(odp.locator('[data-akcja=asystent-idz]')).toHaveText('Sprawdź wniosek o 800+');
    await ustaw(page, 'marta', 'marta-wyslany');
    await otworzZStart(page);
    odp = await kliknijChip(page, '800');
    await expect(odp).toContainText('ZUS sprawdza Twój wniosek');
    await expect(odp).toContainText(/506,70\szł/);
    await expect(odp).not.toContainText('Najpierw wyślij');
    await zrzut(page, `${P}800-po-wyslaniu.png`);
    await odp.locator('[data-akcja=asystent-idz]', { hasText: 'Zobacz postęp sprawy' }).click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#nawigacja [data-arg=sprawy]')).toHaveAttribute('aria-current', 'page');
    await expect(h1(page)).toContainText('800+');
    await expect(h1(page)).toBeFocused();
    expect(await weryfikacje(page)).toBe(0);
    bezBledow(z);
  });

  test('800+ po wysłaniu przez UI (pełny przepływ) → asystent zna nowy stan', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await page.locator('#ekran [data-akcja=start-800]').click();
    await page.locator('label.kafelek-wyboru').click();
    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');
    await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
    await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
    await page.locator('[data-akcja=na-start]').click();
    await expect(page.locator('#ekran .karta-sprawy').first()).toContainText('ZUS sprawdza wniosek');
    await otworzZStart(page);
    const odp = await kliknijChip(page, '800');
    await expect(odp).toContainText('ZUS sprawdza Twój wniosek');
    const naStart = await zapytaj(page, 'pogoda');
    await expect(naStart.locator('button')).toHaveText(['800+ dla Zofii']);
    bezBledow(z);
  });

  test('dowód: Jan przed wysłaniem / z rezerwacją / bez rezerwacji', async ({ page }) => {
    await strazFaceId(page);
    const z = obserwuj(page);
    await ustaw(page, 'jan');
    await otworzZStart(page);
    let odp = await kliknijChip(page, 'odciski');
    await expect(odp.locator('[data-akcja=asystent-idz]')).toHaveText('Złóż wniosek o nowy dowód');
    await expect(odp).toContainText(/15\sstycznia 2027/);

    await ustaw(page, 'jan', 'jan-wizyta');
    await otworzZStart(page);
    odp = await kliknijChip(page, 'odciski');
    await expect(odp).toContainText(/w\sśrodę,\s2\sgrudnia\s2026\sr\.,\so\s9:20/);
    await expect(odp).toContainText('al. Powstania Warszawskiego 10');
    await expect(odp).toContainText(/stanowisko\s4/);
    await zrzut(page, `${P}odciski-z-rezerwacja.png`);
    const [plik] = await Promise.all([page.waitForEvent('download'), odp.locator('[data-akcja=kalendarz-dowod]').click()]);
    expect(plik.suggestedFilename()).toBe('wizyta-dowod-2026-12-02.ics');
    const ics = readFileSync(await plik.path(), 'utf8').replace(/\r\n /g, '');
    expect(ics).toContain('DTSTART:20261202T082000Z');
    await expect(arkusz(page), 'kalendarz zostawia szufladę otwartą').toBeVisible();

    await ustaw(page, 'jan', 'jan-bez-rezerwacji');
    await otworzZStart(page);
    odp = await kliknijChip(page, 'odciski');
    await expect(odp).toContainText(/do\s28\sgrudnia 2026/);
    await expect(odp.locator('[data-akcja=asystent-idz]')).toHaveText('Zarezerwuj termin');
    await zrzut(page, `${P}odciski-bez-rezerwacji.png`);
    await odp.locator('[data-akcja=asystent-idz]').click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(h1(page)).toBeFocused();
    await zrzut(page, `${P}odciski-zarezerwuj-cel.png`);
    expect(await weryfikacje(page)).toBe(0);
    expect((await stan(page)).wniosekDowod.wizyta).toBeNull();
    bezBledow(z);
  });

  test('[BŁĄD] dowód: po wizycie (Panel pokazu „Pokaż: po wizycie”) asystent nie każe iść na odciski', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'jan', 'jan-po-wizycie');
    await expect(page.locator('#ekran .karta-sprawy').first()).toContainText('Gotowy do odbioru');
    await otworzZStart(page);
    const odp = await kliknijChip(page, 'odciski');
    await zrzut(page, `${P}odciski-po-wizycie.png`);
    await expect(odp).not.toContainText('Złóż odciski palców');
    await expect(odp).toContainText(/odbior|Odbierz/);
    bezBledow(z);
  });

  test('pismo: Marta / Kacper / Jan — „Nie masz nowych pism”; Ewa z upoważnieniem — „Działaj w imieniu mamy”', async ({ page }) => {
    const z = obserwuj(page);
    for (const os of ['marta', 'kacper', 'jan']) {
      await ustaw(page, os);
      await otworzZStart(page);
      await expect(await kliknijChip(page, 'pismo')).toContainText('Nie masz nowych pism');
    }
    await ustaw(page, 'ewa', 'upow');
    await otworzZStart(page);
    const odp = await kliknijChip(page, 'pismo');
    await expect(odp).toContainText('Mama upoważniła Cię do pomocy');
    await odp.locator('[data-akcja=asystent-idz]', { hasText: 'Działaj w imieniu mamy' }).click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#kontekst')).toBeVisible();
    await expect(h1(page)).toHaveText('Sprawy mamy');
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Kontekst mamy (Ewa po upoważnieniu od Haliny)', () => {
  test('upoważnienie nadane przez UI u Haliny → Ewa w imieniu mamy: wyjaśnienie dla mamy, wpis w dzienniku, .ics z terminem', async ({ page }) => {
    await strazFaceId(page);
    const z = obserwuj(page);
    await ustaw(page, 'halina');
    await page.locator('#ekran [data-akcja=start-upowaznienie]').first().click();
    await page.locator('[data-akcja=skanuj-kod-upow]').click();
    await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
    await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
    await page.locator('[data-akcja=zatwierdz-upow][data-arg=biometria]').click();
    await expect(page.locator('[data-akcja=cofnij-upow]')).toBeVisible({ timeout: 4000 });
    const faceIdHaliny = await weryfikacje(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=ewa]').click();
    await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
    await expect(h1(page)).toHaveText('Sprawy mamy');
    const link = page.locator('#ekran [data-akcja=wyjasnij-pismo]').first();
    await link.click();
    const odp = odpowiedzi(page).last();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    await expect(odp).toContainText('Mama musi dopłacić');
    await expect(odp).toContainText('może się odwołać');
    await expect(odp.locator('.wyjasnienie li')).toHaveCount(3);
    await zrzut(page, `${P}ewa-mama-wyjasnienie.png`);
    const [plik] = await Promise.all([page.waitForEvent('download'), odp.locator('[data-akcja=kalendarz-pismo]').click()]);
    expect(plik.suggestedFilename()).toBe('termin-2026-12-10.ics');
    const ics = readFileSync(await plik.path(), 'utf8').replace(/\r\n /g, '');
    expect(ics).toMatch(/BEGIN:VCALENDAR[\s\S]*BEGIN:VEVENT[\s\S]*BEGIN:VALARM[\s\S]*END:VCALENDAR/);
    expect(ics).toContain('DTSTART:20261210T080000Z');
    expect(ics).toContain('UID:FN-PN-3120-4417-2026@prototyp.mobywatel');
    expect(ics).toContain('DESCRIPTION:Decyzja FN-PN.3120.4417.2026. Zapłać przelewem albo w kasie Urzędu Miasta Lublin.');
    for (const linia of ics.split('\r\n')) expect(new TextEncoder().encode(linia).length).toBeLessThanOrEqual(75 * 3);
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
    const s = await stan(page);
    expect(s.upowaznienie.dziennik.some((w) => /asystenta o wyjaśnienie pisma/.test(w.tekst))).toBe(true);
    expect(await weryfikacje(page)).toBe(faceIdHaliny);
    bezBledow(z);
  });

  test('w kontekście mamy przycisk do sprawy Ewy najpierw „Wraca do siebie” (18+ i dziennik)', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'ewa', 'upow-mama');
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    let odp = await zapytaj(page, 'jak potwierdzić wiek 18+?');
    await odp.locator('[data-akcja=asystent-idz]').click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#kontekst')).toBeHidden();
    await expect(page.locator('#nawigacja [data-arg=prywatnosc]')).toHaveAttribute('aria-current', 'page');
    await expect(h1(page)).toContainText(/18/);
    expect((await stan(page)).dzialamWImieniu).toBeNull();

    await ustaw(page, 'ewa', 'upow-mama');
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    odp = await zapytaj(page, 'kto sprawdzał moje dane?');
    await odp.locator('[data-akcja=asystent-idz]').click();
    await expect(page.locator('#kontekst')).toBeHidden();
    await expect(h1(page)).toContainText('Kto sprawdzał');
    bezBledow(z);
  });

  test('[BŁĄD] w kontekście mamy pytanie spoza zakresu proponuje karty spraw (mamy)', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'ewa', 'upow-mama');
    await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    const odp = await zapytaj(page, 'Jaka będzie jutro pogoda?');
    await expect(odp).toContainText('Nie wiem tego.');
    await zrzut(page, `${P}ewa-mama-poza-zakresem.png`);
    expect(await odp.locator('button').count(), 'karty spraw jako przyciski').toBeGreaterThan(0);
    bezBledow(z);
  });

  test('upoważnienie bez pism: w kontekście mamy „nie obejmuje pism mamy”, bez wpisu w dzienniku', async ({ page }) => {
    const z = obserwuj(page);
    await page.goto('./?osoba=ewa');
    await page.evaluate((k) => {
      const s = Stan.poczatkowy();
      s.osoba = 'ewa';
      s.upowaznienie = { nr: 'UPW/2026/003819', od: 'halina', dla: 'ewa', zakres: ['recepty'], do: '30.11.2027', status: 'aktywne', nadano: '28.11.2026, 10:15', cofnieto: null, dziennik: [] };
      s.dzialamWImieniu = 'halina';
      localStorage.setItem(k, JSON.stringify(s));
    }, KLUCZ_STANU);
    await zaladuj(page, 'ewa');
    /* brak pola asystenta i linku do pisma: asystent otwieramy akcją bezpośrednio */
    await page.evaluate(() => AKCJE.asystent());
    await expect(arkusz(page)).toBeVisible();
    const odp = await kliknijChip(page, 'pismo');
    await expect(odp).toContainText('nie obejmuje pism mamy');
    expect((await stan(page)).upowaznienie.dziennik).toEqual([]);
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Pytania pisane', () => {
  test('słowa kluczowe u każdej osoby; spoza zakresu = „Nie wiem tego” + karty spraw z Start', async ({ page }) => {
    const z = obserwuj(page);
    const oczek = {
      marta: ['800+ dla Zofii'],
      kacper: ['Urząd sprawdził Twoje dane'],
      jan: ['Twój dowód osobisty wygasa za 48\u00a0dni'],
      halina: null,   // karty Haliny: „Upoważnij…”, „Przeczytaj pismo” (max 2 w Prościej)
      ewa: null
    };
    for (const os of Object.keys(oczek)) {
      await ustaw(page, os);
      await otworzZStart(page);
      const odp = await zapytaj(page, 'Jaka będzie jutro pogoda w Warszawie?');
      await expect(odp).toContainText('Nie wiem tego.');
      // uwagi 009: przycisk nazywa sprawę (tytuł karty do „ — ”)
      const naStart = await page.evaluate(() => kartyNaStart(Stan.osoba(), Stan.dane).map((k) => k.tytul.replace(/<[^>]+>/g, '').split(' — ')[0]));
      await expect(odp.locator('button')).toHaveText(naStart);
      if (oczek[os]) expect(naStart).toEqual(oczek[os]);
      await zrzut(page, `${P}poza-zakresem-${os}.png`);
    }
    await ustaw(page, 'halina');
    await otworzZStart(page);
    await expect(await zapytaj(page, 'co to za decyzja z urzędu?')).toContainText('Musisz dopłacić');
    await expect(await zapytaj(page, 'jak dać upoważnienie córce?')).toContainText('Bliska osoba może za Ciebie');
    await expect(await zapytaj(page, 'PODATEK')).toContainText('Musisz dopłacić');
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await expect(await zapytaj(page, 'kiedy ZUS wypłaci pieniądze na Zofię')).toContainText('Najpierw wyślij wniosek');
    await expect(await zapytaj(page, 'ŚWIADCZENIE')).toContainText('Najpierw wyślij wniosek');
    bezBledow(z);
  });

  test('literówki i formy potoczne (raport, miękkie asercje)', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'jan');
    await otworzZStart(page);
    const przypadki = [
      ['odciksi palców', 'urzędzie gminy'],
      ['dowud osobisty', 'urzędzie gminy'],
      ['odcisk palcow', 'urzędzie gminy'],
      ['kiedy 800 plus', '800+'],
      ['osiemset plus', '800+'],
      ['wyjasnij psimo', 'pism']
    ];
    const wyniki = [];
    for (const [q, ocz] of przypadki) {
      const t = await (await zapytaj(page, q)).innerText();
      wyniki.push(`${q} → ${t.includes(ocz) ? 'OK' : 'NIE: ' + t.replace(/\s+/g, ' ').slice(0, 60)}`);
      expect.soft(t, `literówka „${q}”`).toContain(ocz);
    }
    console.log(wyniki.join('\n'));
    bezBledow(z);
  });

  test('[BŁĄD] fałszywe trafienia słów kluczowych: „człowiek” ≠ 18+, „Wyjaśnij, kiedy dostanę 800+” ≠ pismo', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    const a = await zapytaj(page, 'Chcę porozmawiać z człowiekiem');
    expect.soft(await a.innerText(), '„człowiek” trafia w regułę 18+ (wiek)').toContain('Nie wiem tego');
    const b = await zapytaj(page, 'Wyjaśnij mi, kiedy dostanę 800+');
    expect.soft(await b.innerText(), '„Wyjaśnij” wygrywa z „800”').toContain('Najpierw wyślij wniosek');
    await zrzut(page, `${P}falszywe-trafienia.png`);
    bezBledow(z);
  });

  test('puste i białe znaki: nic nie wysyła, fokus zostaje w polu; przycisk „Wyślij” myszą też', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'kacper');
    await otworzZStart(page);
    await wpis(page).fill('    ');
    await wpis(page).press('Enter');
    await page.locator('#warstwy [type=submit]').click();
    await page.waitForTimeout(800);
    await expect(moje(page)).toHaveCount(0);
    await expect(wpis(page)).toBeFocused();
    await wpis(page).fill('dziennik');
    await page.locator('#warstwy [type=submit]').click();
    await expect(odpowiedzi(page)).toHaveCount(2);
    await expect(wpis(page)).toBeFocused();
    await expect(wpis(page)).toHaveValue('');
    bezBledow(z);
  });

  test('HTML/skrypt w pytaniu jest escapowany (tekst dosłownie, brak elementów, brak wykonania)', async ({ page }) => {
    await page.addInitScript(() => { window.__xss = 0; });
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    const ataki = [
      '<img src=x onerror="window.__xss++">',
      '<script>window.__xss++</script>',
      '"><svg onload="window.__xss++"></svg>',
      '<b>pismo</b> &lt;i&gt; & \' "',
      '<button data-akcja="wyslij-800" data-arg="biometria">wyślij</button>',
      '{{7*7}} ${7*7} </li></ol><h1>x</h1>'
    ];
    for (const a of ataki) {
      await zapytaj(page, a);
      const ost = moje(page).last();
      const tekst = (await ost.locator('p').textContent()).replace(/ /g, ' ');
      expect(tekst).toBe(a);
      await expect(ost.locator('img, script, svg, b, button, h1')).toHaveCount(0);
    }
    await expect(page.locator('#warstwy .rozmowa > li')).toHaveCount(1 + ataki.length * 2);
    await zrzut(page, `${P}escapowanie.png`);
    expect(await page.evaluate(() => window.__xss)).toBe(0);
    expect(await weryfikacje(page).catch(() => 0)).toBeFalsy();
    expect((await stan(page)).wniosek800).toBe('gotowy');
    bezBledow(z);
  });

  for (const w of [320, 390]) {
    test(`bardzo długie pytanie @ ${w}: bez poziomego przewijania (słowa i ciąg bez spacji)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      const z = obserwuj(page);
      await ustaw(page, 'marta');
      await otworzZStart(page);
      await zapytaj(page, 'Bardzo długie pytanie o różne sprawy urzędowe '.repeat(60));
      expect.soft([...await zmierzPoziom(page), ...await poziomArkusza(page)], 'długi tekst ze spacjami').toEqual([]);
      await zapytaj(page, 'https://przyklad.gov.pl/' + 'a'.repeat(400));
      await zrzut(page, `${P}dlugie-pytanie-${w}.png`);
      expect.soft([...await zmierzPoziom(page), ...await poziomArkusza(page)], 'ciąg bez spacji (adres)').toEqual([]);
      bezBledow(z);
    });
  }
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Przyciski w odpowiedziach: zamykają szufladę i prowadzą do sprawy, bez Face ID', () => {
  const PRZYPADKI = [
    { os: 'marta', q: 'pogoda', btn: '800+ dla Zofii', h1: 'Sprawdź dane do 800+' },
    { os: 'kacper', q: 'wiek 18', btn: 'Potwierdź tylko wiek 18+', h1: /18\slat/ },
    { os: 'kacper', q: 'dziennik', btn: 'Zobacz, kto sprawdzał', h1: /Kto sprawdzał/ },
    { os: 'halina', q: 'upoważnienie', btn: 'Upoważnij bliską osobę', h1: 'Upoważnij bliską osobę' },
    { os: 'halina', q: 'pogoda', btn: 'Nowa decyzja z Urzędu Miasta Lublin', h1: /Decyzja/ },
    { os: 'jan', q: 'dowód', btn: 'Złóż wniosek o nowy dowód', h1: 'Wniosek o nowy dowód' }
  ];
  for (const c of PRZYPADKI) {
    test(`${c.os}: „${c.q}” → „${c.btn}”`, async ({ page }) => {
      await strazFaceId(page);
      const z = obserwuj(page);
      await ustaw(page, c.os);
      const przed = await stan(page);
      await otworzZStart(page);
      const odp = await zapytaj(page, c.q);
      await odp.locator('button', { hasText: c.btn }).click();
      await expect(arkusz(page)).toHaveCount(0);
      await expect(h1(page)).toHaveText(c.h1);
      await expect(h1(page)).toBeFocused();
      expect(await page.evaluate(() => document.querySelector('#aplikacja').inert)).toBe(false);
      expect(await weryfikacje(page)).toBe(0);
      const po = await stan(page);
      expect([po.wniosek800, po.wniosekDowod.status, po.upowaznienie]).toEqual([przed.wniosek800, przed.wniosekDowod.status, przed.upowaznienie]);
      bezBledow(z);
    });
  }

  test('Ewa (bez kontekstu): karta stacji kontroli z „Nie wiem” pobiera .ics i zostawia szufladę', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'ewa');
    await otworzZStart(page);
    const odp = await zapytaj(page, 'pogoda');
    const btn = odp.locator('[data-akcja=kalendarz-stacja]');
    if (await btn.count()) {
      const [plik] = await Promise.all([page.waitForEvent('download'), btn.click()]);
      expect(plik.suggestedFilename()).toMatch(/\.ics$/);
      await expect(arkusz(page)).toBeVisible();
    }
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Mikrofon, fokus, klawiatura, aria', () => {
  test('mikrofon: komunikat „tylko pytania pisane”, fokus zostaje na mikrofonie, cel ≥ 48 px', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    const mik = page.locator('#warstwy [data-akcja=asystent-mikrofon]');
    await mik.click();
    await expect(page.locator('#ogloszenie')).toHaveText('W pokazie asystent przyjmuje tylko pytania pisane.');
    await expect(page.locator('#komunikat')).toHaveAttribute('aria-live', 'polite');
    const r = await mik.boundingBox();
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48);
    await expect(mik).toBeFocused();
    await zrzut(page, `${P}mikrofon.png`);
    bezBledow(z);
  });

  test('fokus: pole po otwarciu, po wysłaniu, po chipie na chipie, po zamknięciu (Zamknij / Esc / zasłona) na wejściu', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    const pole = page.locator('#ekran [data-akcja=asystent]');
    await otworzZStart(page);
    await zapytaj(page, '800');
    await expect(wpis(page)).toBeFocused();
    await kliknijChip(page, 'konto');
    await expect(chip(page, 'konto')).toBeFocused();
    await page.locator('#warstwy .zamknij').click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(pole).toBeFocused();
    await otworzZStart(page);
    await page.mouse.click(10, 10);   // zasłona
    await expect(arkusz(page)).toHaveCount(0);
    await expect(pole).toBeFocused();
    /* wejście z karty pisma Haliny i z ekranu pisma */
    await ustaw(page, 'halina');
    const link = page.locator('#ekran .karta-sprawy [data-akcja=wyjasnij-pismo]');
    await link.click();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    const f = await fokus(page);
    console.log('fokus po wejściu z linku karty pisma:', JSON.stringify(f));
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
    await page.locator('#ekran [data-akcja=otworz-pismo]').first().click();
    const przycisk = page.locator('#ekran [data-akcja=wyjasnij-pismo]');
    await przycisk.click();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    await page.keyboard.press('Escape');
    await expect(przycisk).toBeFocused();
    bezBledow(z);
  });

  test('klawiatura: Tab i Shift+Tab krążą w szufladzie; Enter na chipie; Esc z pola zamyka', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await page.locator('#ekran [data-akcja=asystent]').focus();
    await page.keyboard.press('Enter');
    await expect(wpis(page)).toBeFocused();
    const odwiedzone = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => ({ w: !!document.activeElement.closest('#warstwy .arkusz'), t: document.activeElement.dataset.akcja || document.activeElement.id || document.activeElement.tagName }));
      expect(f.w, `Tab #${i + 1} poza szufladą (${f.t})`).toBe(true);
      odwiedzone.push(f.t);
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !!document.activeElement.closest('#warstwy .arkusz'))).toBe(true);
    }
    expect(odwiedzone).toContain('zamknij-arkusz');
    expect(odwiedzone).toContain('asystent-podpowiedz');
    await chip(page, '800').focus();
    await page.keyboard.press('Enter');
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    await wpis(page).focus();
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#ekran [data-akcja=asystent]')).toBeFocused();
    bezBledow(z);
  });

  test('[BŁĄD] fokus nie ginie, gdy odpowiedź przychodzi przy fokusie na „Zamknij”', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await page.locator('#warstwy .zamknij').focus();
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    const f = await fokus(page);
    expect(f.tag, `fokus po odpowiedzi: ${JSON.stringify(f)}`).toBe('BUTTON');
    expect(f.akcja).toBe('zamknij-arkusz');
    bezBledow(z);
  });

  test('aria: dialog z nazwą, role=log + aria-live=polite, „Asystent pisze” dla czytnika, dymki z prefiksem Ty/Asystent', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await expect(arkusz(page)).toHaveAttribute('aria-modal', 'true');
    await expect(arkusz(page)).toHaveAccessibleName(/Asystent/);
    const log = page.locator('#warstwy .rozmowa');
    await expect(log).toHaveAttribute('role', 'log');
    await expect(log).toHaveAttribute('aria-live', 'polite');
    await expect(wpis(page)).toHaveAccessibleName('Twoje pytanie');
    await expect(page.locator('#warstwy [type=submit]')).toHaveAccessibleName('Wyślij');
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await expect(page.locator('#warstwy .pisze')).toContainText('Asystent pisze');
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    await expect(moje(page).last().locator('.niewidoczne')).toHaveText('Ty:');
    await expect(odpowiedzi(page).last().locator('.niewidoczne').first()).toHaveText('Asystent:');
    expect(await page.evaluate(() => document.querySelector('#aplikacja').inert)).toBe(true);
    bezBledow(z);
  });

  test('[BŁĄD] aria-live: region role=log trwa w DOM — odpowiedź dopisywana do tego samego węzła (ogłaszana raz)', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await page.evaluate(() => { window.__log = document.querySelector('#warstwy .rozmowa'); });
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    const ten = await page.evaluate(() => window.__log.isConnected && window.__log === document.querySelector('#warstwy .rozmowa'));
    expect(ten, 'cały <ol role=log> jest podmieniany przez innerHTML przy każdym odświeżeniu').toBe(true);
    bezBledow(z);
  });

  test('przewijanie: po odpowiedzi widać najnowszą wiadomość (dół i początek) — 320 px, Prościej, kilka pytań', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const z = obserwuj(page);
    await ustaw(page, 'halina');
    await otworzZStart(page);
    for (const id of ['800', 'odciski', 'pismo']) await kliknijChip(page, id);
    const m = await page.evaluate(() => {
      const t = document.querySelector('#warstwy .arkusz-tresc');
      const ost = [...document.querySelectorAll('#warstwy .asystent-dymek')].pop();
      const pole = document.querySelector('#warstwy .asystent-pole');
      const rt = t.getBoundingClientRect(), ro = ost.getBoundingClientRect(), rp = pole.getBoundingClientRect();
      return { naDole: Math.abs(t.scrollTop + t.clientHeight - t.scrollHeight) < 2, gora: ro.top >= rt.top - 1, dolWidoczny: ro.bottom <= rp.top + 1 && ro.bottom > rt.top,
        przewiniete: t.scrollHeight > t.clientHeight, ro: [ro.top, ro.bottom], rt: [rt.top, rt.bottom] };
    });
    console.log('przewijanie:', JSON.stringify(m));
    await zrzut(page, `${P}przewijanie-320-prosciej.png`);
    // przyjęte rozwiązanie: długa odpowiedź jest pokazana od początku (dalej czyta się, przewijając w dół)
    expect(m.przewiniete).toBe(true);
    expect(m.gora, 'początek najnowszej odpowiedzi jest widoczny').toBe(true);
    bezBledow(z);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
test.describe('Wyścigi', () => {
  test('zamknięcie w trakcie „pisze…”: odpowiedź nie pojawia się nigdzie, brak błędów', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    await expect(arkusz(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelector('#aplikacja').inert)).toBe(false);
    bezBledow(z);
  });

  test('[BŁĄD] zamknięcie w trakcie „pisze…” i szybkie ponowne otwarcie: brak osieroconej odpowiedzi', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await page.keyboard.press('Escape');
    await page.locator('#ekran [data-akcja=asystent]').click();
    await page.waitForTimeout(900);
    await zrzut(page, `${P}wyscig-osierocona-odpowiedz.png`);
    await expect(moje(page)).toHaveCount(0);
    await expect(odpowiedzi(page), 'tylko powitanie — bez odpowiedzi na pytanie z zamkniętej rozmowy').toHaveCount(1);
    bezBledow(z);
  });

  test('szybkie wielokrotne pytania: każde pytanie dostaje odpowiedź', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    for (const q of ['800', 'dowód', 'pogoda']) {
      await wpis(page).fill(q);
      await wpis(page).press('Enter');
    }
    await chip(page, 'konto').click();   // D-21: chipy Marty
    await page.waitForTimeout(1200);
    await zrzut(page, `${P}wyscig-szybkie-pytania.png`);
    await expect(moje(page)).toHaveCount(4);
    await expect(page.locator('#warstwy .pisze')).toHaveCount(0);
    expect(await odpowiedzi(page).count() - 1, 'liczba odpowiedzi = liczba pytań').toBe(4);
    bezBledow(z);
  });

  test('pisanie kolejnego pytania w trakcie „pisze…”: wpisany tekst nie znika po przyjściu odpowiedzi', async ({ page }) => {
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await otworzZStart(page);
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await page.keyboard.type('a kiedy dowód', { delay: 20 });
    await expect(odpowiedzi(page)).toHaveCount(2, { timeout: 3000 });
    await page.waitForTimeout(100);
    await expect(wpis(page)).toBeFocused();
    await expect(wpis(page)).toHaveValue('a kiedy dowód');
    bezBledow(z);
  });

  test('1280: zmiana osoby w Panelu pokazu przy otwartej szufladzie (także w trakcie „pisze…”)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    const z = obserwuj(page);
    await ustaw(page, 'marta');
    await expect(page.locator('#panel-pokazu')).toBeVisible();
    await otworzZStart(page);
    await zrzut(page, `${P}1280-otwarta.png`);
    await wpis(page).fill('800');
    await wpis(page).press('Enter');
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=jan]').click();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(h1(page)).toHaveText('Dzień dobry, Janie');
    await page.waitForTimeout(900);
    await expect(arkusz(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelector('#aplikacja').inert)).toBe(false);
    const f = await fokus(page);
    console.log('fokus po zmianie osoby z Panelu:', JSON.stringify(f));
    expect.soft(f.wPanelu, `fokus powinien zostać w Panelu pokazu (jest: ${JSON.stringify(f)})`).toBe(true);
    await otworzZStart(page);
    await expect(chip(page, 'odciski')).toHaveText('Jak złożyć odciski palców?');
    await expect(page.locator('#warstwy [data-akcja=asystent-podpowiedz]').first()).toHaveText('Jak złożyć odciski palców?');
    await expect(moje(page)).toHaveCount(0);
    await zrzut(page, `${P}1280-po-zmianie-osoby.png`);
    /* przełącznik demo z Panelu przy otwartej szufladzie (Jan: najpierw wysłany wniosek) */
    await ustaw(page, 'jan', 'jan-wizyta');
    await otworzZStart(page);
    await wpis(page).fill('napisany tekst');
    await page.locator('#panel-pokazu [data-akcja=demo-po-wizycie]').click();
    await expect(arkusz(page)).toBeVisible();
    expect.soft(await wpis(page).inputValue(), 'tekst w polu po zmianie stanu z Panelu').toBe('napisany tekst');
    bezBledow(z);
  });
});
