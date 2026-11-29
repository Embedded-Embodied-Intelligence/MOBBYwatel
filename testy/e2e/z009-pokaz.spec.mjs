// Z-009: pełny 3-minutowy pokaz (AUDYT B6, 12 kroków) od „Zacznij pokaz od nowa”. SPEC 9 (DoD) pkt 6 i 7.
// Pokaz idzie dwa razy: na laptopie (1280×800, Panel pokazu obok ramki) i na telefonie (390×844, arkusz pod awatarem).
// Na żadnym kroku nie może pojawić się ekran „Ta usługa nie jest częścią pokazu” ani błąd konsoli.
import { test, expect } from '@playwright/test';
import { obserwuj, bezBledow, h1, arkusz, ZASTEPCZY, zrzut } from './pomocnicze.mjs';

const WOLACZ = { marta: 'Marto', halina: 'Halino', ewa: 'Ewo', kacper: 'Kacprze', jan: 'Janie' };

for (const tryb of [
  { nazwa: 'laptop', viewport: { width: 1280, height: 800 }, panel: true },
  { nazwa: 'telefon', viewport: { width: 390, height: 844 }, panel: false }
]) {
  test.describe(`Pokaz 3 min (${tryb.nazwa})`, () => {
    test.use({ viewport: tryb.viewport });

    test('12 kroków AUDYT B6 bez ekranu zastępczego i bez błędów', async ({ page }) => {
      test.setTimeout(120_000);
      const z = obserwuj(page);
      const tytuly = [];
      const krok = async (nazwa) => {
        const t = (await h1(page).innerText()).trim();
        tytuly.push(t);
        expect(t, `krok „${nazwa}”`).not.toBe(ZASTEPCZY);
        await zrzut(page, `Z-009-pokaz-${tryb.nazwa}-${String(tytuly.length).padStart(2, '0')}-${nazwa}.png`, { czekaj: 250 });
      };
      const osoba = async (id) => {
        if (tryb.panel) {
          await page.locator(`#panel-pokazu [data-akcja=wybierz-osobe][data-arg=${id}]`).click();
        } else {
          await page.locator('#pasek [data-akcja=menu-osoby]').click();
          await page.locator(`#warstwy [data-akcja=wybierz-osobe][data-arg=${id}]`).click();
          await expect(arkusz(page)).toHaveCount(0);
        }
        await expect(h1(page)).toHaveText(`Dzień dobry, ${WOLACZ[id]}`);
      };
      const zakladka = (id) => page.locator(`#nawigacja [data-akcja=zakladka][data-arg=${id}]`).click();

      // start od „Zacznij pokaz od nowa”
      await page.goto('./');
      if (tryb.panel) await page.locator('#panel-pokazu [data-akcja=pokaz-od-nowa]').click();
      else { await page.locator('#pasek [data-akcja=menu-osoby]').click(); await page.locator('#warstwy [data-akcja=pokaz-od-nowa]').click(); }
      await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
      await expect(h1(page)).toHaveText('Dzień dobry, Marto');

      // 0:00–0:15 Start (Marta)
      await krok('start-marta');
      // 0:15–0:30 karta 800+ dla Zofii
      await page.locator('#ekran [data-akcja=start-800]').click();
      await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
      await krok('800-wniosek');
      // 0:30–0:45 weryfikacja konta → biometria
      await page.locator('label.kafelek-wyboru').click();
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      await krok('800-potwierdzenie');
      await page.locator('[data-akcja=wyslij-800][data-arg=biometria]').click();
      // 0:45–0:55 oś czasu 800+
      await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
      await krok('800-os-czasu');

      // 0:55–1:10 Halina, „Prościej”
      await osoba('halina');
      await expect(page.locator('#telefon')).toHaveAttribute('data-mode', 'prosciej');
      await krok('halina-prosciej');
      // 1:10–1:30 Upoważnij → 3 zakresy → Zatwierdź
      await page.locator('#ekran [data-akcja=start-upowaznienie]').first().click();
      await page.locator('[data-akcja=skanuj-kod-upow]').click();
      await page.locator('[data-akcja=upow-dalej]').click({ timeout: 4000 });
      await krok('upowaznienie-zakres');
      await page.locator('[data-akcja=upow-do-potwierdzenia]').click();
      await page.locator('[data-akcja=zatwierdz-upow][data-arg=biometria]').click();
      await expect(h1(page)).toHaveText('Ewa Nowak ma Twoje upoważnienie', { timeout: 4000 });
      await krok('upowaznienie-aktywne');

      // 1:30–1:50 Ewa: baner, QR recepty, wyjaśnij pismo
      await osoba('ewa');
      await page.locator('#ekran [data-akcja=dzialaj-w-imieniu]').click();
      await expect(page.locator('#kontekst')).toBeVisible();
      await krok('ewa-w-imieniu');
      await page.locator('#ekran [data-akcja=recepta-qr]').click();
      await krok('ewa-recepta');
      await page.locator('#ekran button.wstecz').click();
      await page.locator('#ekran [data-akcja=wyjasnij-pismo]').first().click();
      await expect(page.locator('#warstwy .wyjasnienie')).toBeVisible({ timeout: 3000 });
      await krok('ewa-wyjasnienie');
      await page.keyboard.press('Escape');

      // 1:50–2:10 Kacper: Prywatność → dziennik dostępu
      await osoba('kacper');
      await zakladka('prywatnosc');
      await page.locator('#ekran [data-akcja=start-dziennik]').click();
      await expect(h1(page)).toHaveText('Kto sprawdzał Twoje dane');
      await page.locator('[data-akcja=rozwin-wpis]').first().click();
      await krok('kacper-dziennik');
      // 2:10–2:25 18+ → jednorazowy kod
      await zakladka('prywatnosc');
      await page.locator('#ekran [data-akcja=start-18plus]').click();
      await page.locator('[data-akcja=pokaz-kod-18]').click();
      await expect(h1(page)).toHaveText('Twój jednorazowy kod 18+', { timeout: 4000 });
      await krok('kacper-kod18');

      // 2:25–2:45 Jan: karta dowodu → wniosek + termin → oś czasu
      await osoba('jan');
      await page.locator('#ekran [data-akcja=start-dowod]').click();
      await page.locator('[data-akcja=zdjecie-dowod][data-arg=aparat]').click();
      await expect(page.locator('.kryteria li.ton-ok')).toHaveCount(3, { timeout: 3000 });
      await krok('jan-wniosek');
      await page.locator('[data-akcja=do-potwierdzenia-dowod]').click();
      await page.locator('[data-akcja=wyslij-dowod][data-arg=biometria]').click();
      await expect(h1(page)).toHaveText('Wniosek o nowy dowód wysłany', { timeout: 4000 });
      await krok('jan-os-czasu');

      // 2:45–2:55 Uporządkuj (W górę / W dół)
      await zakladka('dokumenty');
      await page.locator('#ekran [data-akcja=uporzadkuj]').click();
      await page.locator('#ekran [data-akcja=przesun]').nth(1).click();
      await krok('jan-uporzadkuj');

      // 2:55–3:00 Start (drugie dotknięcie zakładki wraca na jej początek)
      await zakladka('start');
      await zakladka('start');
      await expect(h1(page)).toHaveText('Dzień dobry, Janie');
      await krok('jan-start');

      expect(tytuly.filter((t) => t === ZASTEPCZY)).toEqual([]);
      bezBledow(z);
    });
  });
}

/* audyt dostępności (Z-009): telefon w poziomie = pełny ekran (WCAG 1.3.4), nie ramka desktopowa */
for (const [w, h] of [[844, 390], [568, 320]]) {
  test.describe(`telefon w poziomie ${w}×${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    test('pełny ekran, bez zmniejszania, awatar i nawigacja w oknie', async ({ page }) => {
      const z = obserwuj(page);
      await page.goto('./?osoba=marta');
      await expect(h1(page)).toBeVisible();
      const r = await page.evaluate(() => {
        const t = document.querySelector('#telefon');
        const nav = document.querySelector('#nawigacja').getBoundingClientRect();
        const awatar = document.querySelector('#pasek [data-akcja=menu-osoby]').getBoundingClientRect();
        return { top: t.getBoundingClientRect().top, zoom: getComputedStyle(t).zoom, awatarTop: awatar.top, navBottom: nav.bottom, h: innerHeight };
      });
      expect(r.top).toBe(0);
      expect(Number(r.zoom)).toBe(1);
      expect(r.awatarTop).toBeGreaterThanOrEqual(0);
      expect(r.navBottom).toBeLessThanOrEqual(r.h + 0.5);
      bezBledow(z);
    });
  });
}
