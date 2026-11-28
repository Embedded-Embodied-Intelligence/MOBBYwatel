// Z-003, poprawki z uwag 003 (PK1): P1 Panel pokazu poza telefonem + awatar, P2 odstęp podpisów nawigacji, P3 dane.
import { test, expect } from '@playwright/test';
import { obserwuj, bezBledow, zaladuj, h1, arkusz, rect, zrzut, idzZakladka, ustawTryb, stan } from './pomocnicze.mjs';

const OSOBY = ['marta', 'halina', 'ewa', 'kacper', 'jan'];
const NAZWISKA = { marta: 'Marta Kowalczyk', halina: 'Halina Wiśniewska', ewa: 'Ewa Nowak', kacper: 'Kacper Zieliński', jan: 'Jan Mazur' };

async function sprawdzPanelObokRamki(page, szer, wys) {
  const panel = page.locator('#panel-pokazu');
  await expect(panel).toBeVisible();
  await expect(panel.locator('h2')).toHaveText('Panel pokazu');
  await expect(panel.locator('[data-akcja=wybierz-osobe]')).toHaveCount(5);
  await expect(panel.locator('[data-akcja=pokaz-od-nowa]')).toBeVisible();
  await expect(panel.locator('[data-akcja=o-prototypie]')).toBeVisible();
  const p = await rect(panel);
  const t = await rect(page.locator('#telefon'));
  const zoom = Number(await page.locator('#telefon').evaluate((el) => getComputedStyle(el).zoom));
  const podpis = await rect(page.locator('.podpis'));
  expect(p.right, 'panel po lewej, nie nachodzi na ramkę z pierścieniem').toBeLessThanOrEqual(t.left - 11 * zoom);
  expect(p.right).toBeLessThanOrEqual(podpis.left);
  expect(p.top).toBeGreaterThanOrEqual(0);
  expect(p.bottom, 'panel mieści się w oknie').toBeLessThanOrEqual(wys);
  const ostatni = await rect(panel.locator('[data-akcja=o-prototypie]'));
  expect(ostatni.bottom, '„O prototypie” widoczny bez przewijania panelu').toBeLessThanOrEqual(p.bottom);
  const strona = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth }));
  expect(strona.sh).toBeLessThanOrEqual(wys);
  expect(strona.sw).toBeLessThanOrEqual(szer);
  // w aplikacji nie ma słowa „Osoba:” (D-14)
  await expect(page.locator('#telefon')).not.toContainText('Osoba:');
}

test.describe('P1: Panel pokazu na desktopie', () => {
  test.use({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });

  test('1280×1000: panel po lewej, awatar w pasku, wybór osoby z panelu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await sprawdzPanelObokRamki(page, 1280, 1000);
    const awatar = page.locator('#pasek [data-akcja=menu-osoby]');
    await expect(awatar).toHaveText('M');
    await expect(awatar).toHaveAccessibleName('Marta Kowalczyk. Zmień osobę w pokazie');
    await expect(page.locator('#panel-pokazu [data-arg=marta]')).toHaveAttribute('aria-current', 'true');
    await zrzut(page, 'Z-003-panel-desktop-1280.png');

    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=halina]').click();
    await expect(h1(page)).toHaveText('Dzień dobry, Halino');
    await expect(page.locator('#panel-pokazu [data-arg=halina]')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#panel-pokazu [data-arg=halina]')).toBeFocused();
    await expect(awatar).toHaveAccessibleName('Halina Wiśniewska. Zmień osobę w pokazie');
    await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
    await zrzut(page, 'Z-003-panel-desktop-1280-halina.png');

    // „O prototypie” z panelu otwiera ekran w telefonie
    await page.locator('#panel-pokazu [data-akcja=o-prototypie]').click();
    await expect(h1(page)).toHaveText('O prototypie');
    // reset z panelu: potwierdzenie w arkuszu, po resecie Marta
    await page.locator('#panel-pokazu [data-akcja=pokaz-od-nowa]').click();
    await expect(arkusz(page)).toBeVisible();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(page.locator('#panel-pokazu [data-arg=marta]')).toHaveAttribute('aria-current', 'true');
    bezBledow(z);
  });

  test('1280×720: panel i ramka mieszczą się w oknie', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await sprawdzPanelObokRamki(page, 1280, 720);
    await zrzut(page, 'Z-003-panel-desktop-720.png');
    bezBledow(z);
  });

  test('awatar na desktopie też otwiera arkusz Panelu pokazu', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await page.locator('#pasek [data-akcja=menu-osoby]').click();
    await expect(arkusz(page)).toBeVisible();
    await expect(arkusz(page).locator('[data-akcja=wybierz-osobe]')).toHaveCount(5);
    await page.keyboard.press('Escape');
    await expect(arkusz(page)).toHaveCount(0);
    await expect(page.locator('#pasek [data-akcja=menu-osoby]')).toBeFocused();
    bezBledow(z);
  });
});

test.describe('P1: telefon 390×844', () => {
  test('panel ukryty, awatar z inicjałem otwiera arkusz „Panel pokazu”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await expect(page.locator('#panel-pokazu')).toBeHidden();
    await expect(page.locator('#telefon')).not.toContainText('Osoba:');
    const awatar = page.locator('#pasek [data-akcja=menu-osoby]');
    const r = await rect(awatar);
    expect(r.w).toBeGreaterThanOrEqual(48);
    expect(r.h).toBeGreaterThanOrEqual(48);
    expect(await awatar.evaluate((el) => getComputedStyle(el).borderStyle)).not.toContain('dashed');
    await awatar.click();
    await expect(arkusz(page)).toBeVisible();
    await expect(arkusz(page).locator('.dopisek')).toHaveText('Panel pokazu');
    await zrzut(page, 'Z-003-awatar-arkusz-390.png');
    for (const id of OSOBY) {
      await expect(arkusz(page).locator(`[data-arg=${id}]`)).toContainText(NAZWISKA[id]);
    }
    bezBledow(z);
  });
});

test.describe('P2: podpisy dolnej nawigacji', () => {
  for (const prosciej of [false, true]) {
    test(`odstęp etykiet od krawędzi ramki ≥ 8 px (${prosciej ? 'Prościej' : 'zwykły'})`, async ({ page }) => {
      const z = obserwuj(page);
      await zaladuj(page, 'halina');
      await ustawTryb(page, prosciej);
      const odstepy = await page.evaluate(() => {
        const t = document.querySelector('#telefon').getBoundingClientRect();
        return [...document.querySelectorAll('.zakladka > span:last-child')].map((s) => {
          const zakres = document.createRange();
          zakres.selectNodeContents(s);
          const r = zakres.getBoundingClientRect();
          return { tekst: s.textContent, lewy: r.left - t.left, prawy: t.right - r.right, wiersze: zakres.getClientRects().length };
        });
      });
      for (const o of odstepy) {
        expect.soft(o.lewy, `${o.tekst} od lewej`).toBeGreaterThanOrEqual(8);
        expect.soft(o.prawy, `${o.tekst} od prawej`).toBeGreaterThanOrEqual(8);
      }
      const fs = await page.locator('.zakladka').first().evaluate((el) => getComputedStyle(el).fontSize);
      expect(fs).toBe(prosciej ? '16px' : '14px');
      bezBledow(z);
    });
  }
});

test.describe('P3: dane', () => {
  test('pismo Haliny: decyzja podatkowa, 86 zł do 10.12.2026', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'halina');
    await expect(page.locator('#ekran .karta-sprawy', { hasText: 'Nowa decyzja z Urzędu Miasta Lublin' })).toContainText('podatku od nieruchomości na 2026 r.');
    await page.locator('#ekran [data-akcja=otworz-pismo]').click();
    await expect(h1(page)).toHaveText('Decyzja w sprawie podatku od nieruchomości na 2026 r.');
    const e = page.locator('#ekran');
    await expect(e).toContainText('FN-PN.3120.4417.2026');
    await expect(e).toContainText('26.11.2026');
    await expect(e).toContainText('e-Doręczenia');
    await expect(e).toContainText(/48,20\sm² na 52,70\sm²/);
    await expect(e).toContainText(/86,00\szł/);
    await expect(e).toContainText('10.12.2026');
    await expect(e).not.toContainText('osłonow');
    bezBledow(z);
  });

  test('pojazd: „Badanie techniczne” zamiast „Przegląd techniczny”', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page, 'marta');
    await idzZakladka(page, 'dokumenty');
    await page.locator('#ekran [data-akcja=dokument][data-arg=pojazd]').click();
    await expect(page.locator('#ekran')).toContainText('Badanie techniczne');
    await expect(page.locator('#ekran')).not.toContainText('Przegląd');
    bezBledow(z);
  });

  test('stan z poprzedniej wersji (stare identyfikatory dziennika) zostaje zastąpiony', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => localStorage.setItem('mobywatel-prototyp:stan', JSON.stringify({ wersja: 1, osoba: 'kacper', dziennikDostepu: ['gdansk', 'warta', 'millennium'] })));
    const z = obserwuj(page);
    await zaladuj(page);
    expect((await stan(page)).dziennikDostepu).toEqual(['gdansk', 'ubezpieczyciel', 'bank']);
    bezBledow(z);
  });
});
