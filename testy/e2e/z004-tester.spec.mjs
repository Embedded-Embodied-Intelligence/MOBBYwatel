// Z-004 (tester-e2e): uzupełnienie z004-800plus.spec.mjs. Fokus po każdej akcji, ARIA, klawiatura,
// spójność kwot i dat między ekranami, cele dotykowe na 1.1 i w arkuszach, Panel pokazu na desktopie,
// wyścig: zmiana osoby w Panelu pokazu w trakcie Face ID.
import { test, expect } from '@playwright/test';
import {
  obserwuj, bezBledow, zaladuj, h1, arkusz, ekran, zrzut, ustawTryb, stan, zmierzCele, zmierzPoziom
} from './pomocnicze.mjs';

const DESKTOP = { width: 1280, height: 1000 };
const karta800 = (page) => page.locator('#ekran .karta-sprawy', { hasText: '800+ dla Zofii' });
const oswiadczenie = (page) => page.locator('#oswiadczenie-800');
const kafelek = (page) => page.locator('label.kafelek-wyboru');
const przyciskFaceId = (page) => page.locator('[data-akcja=wyslij-800][data-arg=biometria]');
const przyciskPin = (page) => page.locator('[data-akcja=wyslij-800][data-arg=pin]');
const przelacznikZus = (page, w = '#panel-pokazu') => page.locator(`${w} [data-akcja=demo-blad-zus]`);
const ukryjToast = (page) => page.evaluate(() => document.querySelector('#komunikat').classList.remove('widoczny'));

async function doWniosku(page) {
  await karta800(page).locator('[data-akcja=start-800]').click();
  await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
}
async function doPotwierdzenia(page) {
  await doWniosku(page);
  await kafelek(page).click();
  await page.locator('[data-akcja=do-potwierdzenia-800]').click();
  await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');
}
async function poSukcesie(page) {
  await expect(h1(page)).toHaveText('Wniosek o 800+ wysłany do ZUS', { timeout: 4000 });
}

for (const prosciej of [false, true]) {
  const tryb = prosciej ? 'prosciej' : 'zwykly';
  const min = prosciej ? 56 : 48;

  test.describe(`390×844, tryb ${tryb}`, () => {
    test('1.2: fokus i ARIA pola wyboru, konta i błędów; klawiatura Space/Enter', async ({ page }) => {
      const z = obserwuj(page);
      const bledyCele = [];
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      await karta800(page).locator('[data-akcja=start-800]').focus();
      await page.keyboard.press('Space');
      await expect(h1(page)).toHaveText('Sprawdź dane do 800+');
      await expect(h1(page)).toBeFocused();

      // dotknięcie kafelka: zaznacza i zostawia fokus na polu mimo ponownego renderowania
      await kafelek(page).click();
      await expect(oswiadczenie(page)).toBeChecked();
      await expect(oswiadczenie(page)).toBeFocused();
      await page.keyboard.press('Space');
      await expect(oswiadczenie(page)).not.toBeChecked();
      await expect(oswiadczenie(page)).toBeFocused();

      // Enter na „Przejdź do potwierdzenia” bez oświadczenia
      await page.locator('[data-akcja=do-potwierdzenia-800]').focus();
      await page.keyboard.press('Enter');
      await expect(oswiadczenie(page)).toBeFocused();
      await expect(oswiadczenie(page)).toHaveAttribute('aria-invalid', 'true');
      await expect(oswiadczenie(page)).toHaveAttribute('aria-describedby', 'oswiadczenie-800-blad');
      await expect(page.locator('#oswiadczenie-800-blad')).toHaveText('Zaznacz potwierdzenie opieki nad dzieckiem, aby wysłać wniosek.');
      await expect(oswiadczenie(page)).toHaveAccessibleName('Zofia mieszka ze mną i pozostaje na moim utrzymaniu.');
      await page.keyboard.press('Space');
      await expect(oswiadczenie(page)).toBeChecked();
      await expect(oswiadczenie(page)).not.toHaveAttribute('aria-invalid', /.*/);
      await expect(oswiadczenie(page)).not.toHaveAttribute('aria-describedby', /.*/);
      await expect(page.locator('#oswiadczenie-800-blad')).toHaveCount(0);
      // fokus z klawiatury widać na kafelku
      expect(await kafelek(page).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');

      // konto: Enter otwiera edycję, fokus w polu; błąd z aria-describedby (podpowiedź + błąd)
      await page.locator('[data-akcja=zmien-konto-800]').focus();
      await page.keyboard.press('Enter');
      const pole = page.locator('#konto-800');
      await expect(pole).toBeFocused();
      await expect(pole).toHaveAccessibleName('Nowy numer konta');
      await page.keyboard.type('1234');
      await page.keyboard.press('Enter');
      await expect(pole).toBeFocused();
      await expect(pole).toHaveAttribute('aria-invalid', 'true');
      await expect(pole).toHaveAttribute('aria-describedby', 'konto-800-podpowiedz konto-800-blad');
      await expect(pole).toHaveValue('1234');
      await zrzut(page, `Z-004-tester-1-2-blad-konta-${tryb}.png`);
      // przejście dalej w trakcie edycji konta: fokus wraca do pola
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      await expect(pole).toBeFocused();
      await pole.fill('PL61 1090 1014 0000 0712 1981 2874');
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-akcja=zmien-konto-800]')).toBeFocused();
      await expect(page.locator('.konto-numer')).toHaveText(/PL\s61\s1090\s••••\s••••\s••••\s2874/);
      await expect(page.locator('#komunikat')).toHaveAttribute('aria-live', 'polite');
      await expect(page.locator('#komunikat')).toContainText('2874');
      // ta sama końcówka konta na ekranie potwierdzenia
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      await expect(h1(page)).toBeFocused();
      await expect(page.locator('.potwierdzenie')).toContainText('Numer konta z końcówką 2874');
      bezBledow(z);
    });

    test('arkusze: Esc i zamknięcie oddają fokus; PIN: pętla Tab, błąd z ARIA, sukces z fokusem na h1', async ({ page }) => {
      const z = obserwuj(page);
      const bledyCele = [];
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      // „Nie chcę składać wniosku teraz” → Esc
      await karta800(page).locator('[data-akcja=ukryj-800]').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#arkusz-tytul')).toBeFocused();
      await expect(arkusz(page)).toHaveAttribute('aria-modal', 'true');
      await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', true);
      await page.keyboard.press('Escape');
      await expect(arkusz(page)).toHaveCount(0);
      await expect(karta800(page).locator('[data-akcja=ukryj-800]')).toBeFocused();
      await expect(karta800(page)).toHaveCount(1);

      // „Zgłoś błąd w danych” → Rozumiem
      await doWniosku(page);
      const zglos = page.locator('[data-akcja=zglos-blad-danych][data-arg=rodzic]');
      await zglos.click();
      await expect(page.locator('#arkusz-tytul')).toBeFocused();
      bledyCele.push(...(await zmierzCele(page, min)).map((b) => `arkusz zgłoś błąd: ${b}`));
      await zrzut(page, `Z-004-tester-1-2-arkusz-zglos-${tryb}.png`);
      await page.locator('#warstwy .przycisk.glowny').click();
      await expect(arkusz(page)).toHaveCount(0);
      await expect(zglos).toBeFocused();

      await kafelek(page).click();
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      await expect(h1(page)).toHaveText('Potwierdź wysłanie wniosku');

      // PIN: fokus na tytule, Tab nie wychodzi z arkusza, Esc wraca na „Użyj kodu PIN”
      await przyciskPin(page).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#arkusz-tytul')).toBeFocused();
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement.closest('#warstwy .arkusz'))).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(przyciskPin(page)).toBeFocused();
      await przyciskPin(page).click();
      await page.locator('#pin').fill('12');
      await page.keyboard.press('Enter');
      await expect(page.locator('#pin')).toBeFocused();
      await expect(page.locator('#pin')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#pin')).toHaveAttribute('aria-describedby', 'pin-blad');
      await expect(page.locator('#pin')).toHaveAccessibleName('Kod PIN do aplikacji');
      bledyCele.push(...(await zmierzCele(page, min)).map((b) => `arkusz PIN: ${b}`));
      await page.locator('#pin').fill('1234');
      await page.keyboard.press('Enter');
      await poSukcesie(page);
      await expect(h1(page)).toBeFocused();
      await expect(page.locator('#ogloszenie')).toHaveText('Wniosek o 800+ wysłany do ZUS.');
      expect(bledyCele).toEqual([]);
      bezBledow(z);
    });

    test('Face ID: dialog modalny, fokus w nakładce, aplikacja nieaktywna; potem fokus na nagłówku sukcesu', async ({ page }) => {
      const z = obserwuj(page);
      const bledyCele = [];
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      await doPotwierdzenia(page);
      await przyciskFaceId(page).focus();
      await page.keyboard.press('Enter');
      const okno = page.locator('#weryfikacja .faceid');
      await expect(okno).toHaveAttribute('role', 'dialog');
      await expect(okno).toHaveAttribute('aria-modal', 'true');
      await expect(page.locator('#faceid-tekst')).toBeFocused();
      await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', true);
      await expect(page.locator('#ogloszenie')).toHaveText(/Sprawdzamy/);
      await page.keyboard.press('Enter');   // drugi Enter nie wysyła drugi raz
      await poSukcesie(page);
      await expect(h1(page)).toBeFocused();
      expect((await stan(page)).sprawy.filter((s) => s.id === '800plus')).toHaveLength(1);
      bezBledow(z);
    });

    test('spójność kwot, dat i numeru sprawy na 1.1–1.4, w Sprawach i na Start po wysłaniu', async ({ page }) => {
      const z = obserwuj(page);
      const bledyCele = [];
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      // 1.1
      await expect(karta800(page).locator('.licznik')).toHaveText(/Zostało 76\sdni · do 12\.02\.2027/);
      await expect(karta800(page)).toContainText(/12\slutego 2027/);
      await ukryjToast(page);
      await zrzut(page, `Z-004-tester-1-1-start-${tryb}.png`);
      // 1.2
      await doWniosku(page);
      const e = ekran(page);
      await expect(e.locator('.kwota-duza')).toHaveText(/506,70\szł/);
      await expect(e).toContainText('26311230521');
      await expect(e).toContainText('91041241824');
      await expect(e).toContainText('12.11.2026');
      await expect(e).toContainText(/31\smaja 2027/);
      await expect(e).toContainText(/20\sgrudnia 2026|20\.12\.2026/);
      // SPEC 7/P1: „Pierwsza wypłata 506,70 zł, potem 800,00 zł do 31.05.2027” (AUDYT 1.2: „potem 800,00 zł co miesiąc”)
      await expect.soft(e.locator('.wyplata'), 'SPEC 7/P1: kwota miesięczna w formacie 800,00 zł').toContainText(/800,00\szł/);
      // 1.3
      await kafelek(page).click();
      await page.locator('[data-akcja=do-potwierdzenia-800]').click();
      await expect(page.locator('.potwierdzenie')).toContainText(/506,70\szł/);
      await expect(page.locator('.potwierdzenie')).toContainText('Numer konta z końcówką 5678');
      await expect.soft(page.locator('.potwierdzenie'), 'SPEC 7/P1: kwota miesięczna w formacie 800,00 zł').toContainText(/800,00\szł/);
      // 1.4
      await przyciskFaceId(page).click();
      await poSukcesie(page);
      await expect(e).toContainText('ZUS/SW/2026/084921');
      await expect(page.locator('.os-czasu > li').nth(3)).toContainText(/506,70\szł/);
      await expect(page.locator('.os-czasu > li').nth(3)).toContainText(/20\sgrudnia 2026/);
      const wyslano = (await stan(page)).sprawy[0].wyslano;
      await expect(page.locator('.os-czasu > li').nth(0)).toContainText(wyslano);
      bledyCele.push(...await zmierzPoziom(page));
      await zrzut(page, `Z-004-tester-1-4-sukces-${tryb}.png`);
      // Wróć po wysłaniu: Start, bez drogi do formularza
      await page.locator('#ekran [data-akcja=wstecz]').click();
      await expect(h1(page)).toHaveText('Dzień dobry, Marto');
      await expect(page.locator('#ekran [data-akcja=wstecz]')).toHaveCount(0);
      await expect(karta800(page)).toContainText('ZUS sprawdza wniosek');
      await expect(karta800(page)).toContainText(/506,70\szł/);
      await expect(karta800(page)).toContainText(/20\sgrudnia 2026|20\.12\.2026/);
      await expect(karta800(page).locator('.przycisk.glowny')).toHaveCount(1);
      await expect(page.locator('[data-akcja=start-800]')).toHaveCount(0);
      // szczegóły sprawy: ten sam numer, data wysłania, kwota
      await karta800(page).locator('.przycisk.glowny').click();
      await expect(h1(page)).toHaveText('800+ dla Zofii');
      await expect(h1(page)).toBeFocused();
      await expect(e).toContainText('ZUS/SW/2026/084921');
      await expect(e).toContainText(wyslano);
      await expect(e).toContainText(/506,70\szł/);
      await page.locator('#ekran [data-akcja=wstecz]').click();
      await expect(h1(page)).toHaveText('Sprawy');
      expect(bledyCele).toEqual([]);
      bezBledow(z);
    });

    test('1.1: cele dotykowe i brak poziomego przewijania na Start, w arkuszu ukrycia i po ukryciu; przywrócenie', async ({ page }) => {
      const z = obserwuj(page);
      const bledyCele = [];
      await zaladuj(page);
      await ustawTryb(page, prosciej);
      const bledy = [...await zmierzCele(page, min), ...await zmierzPoziom(page)];
      await karta800(page).locator('[data-akcja=ukryj-800]').click();
      await expect(arkusz(page)).toBeVisible();
      bledy.push(...await zmierzCele(page, min));
      await ukryjToast(page);
      await zrzut(page, `Z-004-tester-1-1-arkusz-ukryj-${tryb}.png`);
      await page.locator('#warstwy [data-akcja=ukryj-800-tak]').click();
      const przywroc = page.locator('#ekran [data-akcja=przywroc-800]');
      await expect(przywroc).toBeFocused();
      await expect(ekran(page)).toContainText('Ukryłaś sprawę');
      await expect(ekran(page)).toContainText(/12\slutego 2027|12\.02\.2027/);
      bledy.push(...await zmierzCele(page, min), ...await zmierzPoziom(page));
      await ukryjToast(page);
      await zrzut(page, `Z-004-tester-1-1-ukryta-${tryb}.png`);
      // ukrycie przetrwa zmianę osoby i powrót
      await page.locator('#pasek [data-akcja=menu-osoby]').click();
      await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=kacper]').click();
      await page.locator('#pasek [data-akcja=menu-osoby]').click();
      await page.locator('#warstwy [data-akcja=wybierz-osobe][data-arg=marta]').click();
      await expect(przywroc).toBeVisible();
      await expect(karta800(page)).toHaveCount(0);
      await przywroc.focus();
      await page.keyboard.press('Enter');
      await expect(karta800(page)).toHaveCount(1);
      await expect(page.locator('#ekran [data-akcja=start-800]')).toBeFocused();
      expect(bledy).toEqual([]);
      bezBledow(z);
    });
  });
}

test.describe('320×640: najwęższy ekran', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('brak poziomego przewijania na 1.1–1.4', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const bledy = [...await zmierzPoziom(page)];
    await doWniosku(page);
    await page.locator('[data-akcja=zmien-konto-800]').click();
    bledy.push(...await zmierzPoziom(page));
    await page.locator('[data-akcja=anuluj-konto-800]').click();
    await kafelek(page).click();
    await page.locator('[data-akcja=do-potwierdzenia-800]').click();
    bledy.push(...await zmierzPoziom(page));
    await przyciskFaceId(page).click();
    await poSukcesie(page);
    bledy.push(...await zmierzPoziom(page));
    expect(bledy).toEqual([]);
    bezBledow(z);
  });
});

test.describe('desktop 1280×1000: Panel pokazu', () => {
  test.use({ viewport: DESKTOP });

  test('przełącznik „Następna wysyłka do ZUS się nie uda”: klawiatura, aria-pressed, błąd, ponowna próba, reset', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    const t = przelacznikZus(page);
    await expect(t).toBeVisible();
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    await t.focus();
    await page.keyboard.press('Space');
    await expect(t).toHaveAttribute('aria-pressed', 'true');
    await expect(t).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Enter');
    await expect(t).toHaveAttribute('aria-pressed', 'true');
    await zrzut(page, 'Z-004-tester-panel-przelacznik-1280.png');

    await doPotwierdzenia(page);
    await przyciskFaceId(page).click();
    const blad = page.locator('#ekran .blad-blok');
    await expect(blad).toBeVisible({ timeout: 4000 });
    // błąd jest ogłaszany raz przez stały region (bez role=alert wstawianego przy każdym renderze)
    await expect(page.locator('#ogloszenie')).toContainText('System ZUS chwilowo nie odpowiada');
    await expect(blad).toContainText('System ZUS chwilowo nie odpowiada.');
    await expect(h1(page)).toBeFocused();
    await expect(page.locator('#aplikacja')).toHaveJSProperty('inert', false);
    await expect(t).toHaveAttribute('aria-pressed', 'false');   // jednorazowy
    await expect(przyciskFaceId(page)).toHaveText(/Spróbuj ponownie/);
    expect((await stan(page)).wniosek800).toBe('gotowy');
    await zrzut(page, 'Z-004-tester-1-3-blad-zus-1280.png');

    await przyciskFaceId(page).click();
    await poSukcesie(page);
    await expect(t).toHaveCount(0);   // po wysłaniu przełącznik znika
    await zrzut(page, 'Z-004-tester-1-4-sukces-1280.png');

    await page.locator('#panel-pokazu [data-akcja=pokaz-od-nowa]').click();
    await page.locator('#warstwy [data-akcja=pokaz-od-nowa-tak]').click();
    await expect(h1(page)).toHaveText('Dzień dobry, Marto');
    await expect(h1(page)).toBeFocused();
    await expect(karta800(page).locator('h3')).toHaveText('800+ dla Zofii — gotowe do wysłania');
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    const s = await stan(page);
    expect(s.wniosek800).toBe('gotowy');
    expect(s.sprawy).toEqual([]);
    expect(s.konto800).toBeNull();
    bezBledow(z);
  });

  test('błąd ZUS przy ścieżce z kodem PIN', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await przelacznikZus(page).click();
    await doPotwierdzenia(page);
    await przyciskPin(page).click();
    await page.locator('#pin').fill('1234');
    await page.keyboard.press('Enter');
    await expect(page.locator('#ekran .blad-blok')).toBeVisible();
    await expect(arkusz(page)).toHaveCount(0);
    await expect(h1(page)).toBeFocused();
    await przyciskPin(page).click();
    await page.locator('#pin').fill('1234');
    await page.keyboard.press('Enter');
    await poSukcesie(page);
    bezBledow(z);
  });

  test('zmiana osoby w Panelu pokazu w trakcie Face ID nie pokazuje sprawy Marty innej osobie', async ({ page }) => {
    const z = obserwuj(page);
    await zaladuj(page);
    await doPotwierdzenia(page);
    await przyciskFaceId(page).click();
    await expect(page.locator('#weryfikacja .faceid')).toBeVisible();
    await page.locator('#panel-pokazu [data-akcja=wybierz-osobe][data-arg=jan]').click();
    await page.waitForTimeout(1700);   // animacja biometrii trwa 1,4 s
    await zrzut(page, 'Z-004-tester-wyscig-faceid-zmiana-osoby-1280.png');
    await expect(page.locator('#pasek .awatar')).toHaveAttribute('aria-label', /Jan Mazur/);
    await expect(h1(page), 'Jan nie powinien widzieć ekranu sukcesu wniosku Marty').toHaveText('Dzień dobry, Janie');
    await expect(ekran(page)).not.toContainText('ZUS/SW/2026/084921');
    bezBledow(z);
  });
});
