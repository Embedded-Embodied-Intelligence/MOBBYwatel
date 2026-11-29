/* Nawigacja: 4 zakładki, w każdej stos ekranów. Ekran = { tytul, render(param) → HTML, po?(korzen, param) }.
   Zmiana ekranu przenosi fokus na nagłówek h1; zmiana stanu odświeża ekran i zachowuje fokus. */

const EKRANY = {};
const AKCJE = {};
/* przełączniki stanów demo w Panelu pokazu; przepływy dopisują: (osoba) => HTML albo '' */
const KONTROLKI_POKAZU = [];
/* sprawy w toku: id → { ikona, tytul, etap(sprawa), numer, urzad, etapy(sprawa) } (dopisują przepływy) */
const DEFINICJE_SPRAW = {};

const ZAKLADKI = [
  { id: 'start', nazwa: 'Start', ikona: 'start' },
  { id: 'dokumenty', nazwa: 'Dokumenty', ikona: 'dokumenty' },
  { id: 'sprawy', nazwa: 'Sprawy', ikona: 'sprawy' },
  { id: 'prywatnosc', nazwa: 'Prywatność', ikona: 'prywatnosc' }
];

const Nav = (() => {
  const korzenie = () => Object.fromEntries(ZAKLADKI.map((z) => [z.id, [{ ekran: z.id, param: {} }]]));
  let zakladka = 'start';
  let stosy = korzenie();

  const stos = () => stosy[zakladka];
  const biezacy = () => stos()[stos().length - 1];
  const zapamietaj = () => { biezacy().przewiniecie = $('#ekran').scrollTop; };

  return {
    get zakladka() { return zakladka; },
    biezacy,
    glebokosc: () => stos().length,

    /* nowy ekran na stosie; { zakladka } przenosi do innej zakładki (stos: jej początek + ekran) */
    idz(ekran, param = {}, opcje = {}) {
      zapamietaj();
      if (opcje.zakladka && opcje.zakladka !== zakladka) {
        zakladka = opcje.zakladka;
        stosy[zakladka] = [{ ekran: zakladka, param: {} }];
      }
      stos().push({ ekran, param });
      App.render({ fokus: 'tytul' });
    },

    /* zamiana bieżącego ekranu (kroki przepływu, po których nie wracamy) */
    zastap(ekran, param = {}) {
      stos()[stos().length - 1] = { ekran, param };
      App.render({ fokus: 'tytul' });
    },

    /* ekran po wysłaniu wniosku: Wróć prowadzi na początek zakładki, nie z powrotem do formularza */
    poWyslaniu(ekran, param = {}) {
      stosy[zakladka] = [{ ekran: zakladka, param: {} }, { ekran, param }];
      App.render({ fokus: 'tytul' });
    },

    wstecz() {
      if (stos().length < 2) return;
      stos().pop();
      App.render({ fokus: 'tytul', przewiniecie: biezacy().przewiniecie || 0 });
    },

    /* dotknięcie zakładki; ponowne dotknięcie aktywnej wraca na jej początek */
    zakladkaIdz(id) {
      if (id === zakladka) {
        stosy[id] = [{ ekran: id, param: {} }];
        App.render({ fokus: 'tytul' });
        return;
      }
      zapamietaj();
      zakladka = id;
      App.render({ fokus: 'tytul', przewiniecie: biezacy().przewiniecie || 0 });
    },

    /* powrót na początek zakładki (np. „Wróć na ekran główny”) */
    doPoczatku(id = 'start') {
      zakladka = id;
      stosy[id] = [{ ekran: id, param: {} }];
      App.render({ fokus: 'tytul' });
    },

    resetuj() { zakladka = 'start'; stosy = korzenie(); }
  };
})();

AKCJE.wstecz = () => Nav.wstecz();
AKCJE.zakladka = (id) => Nav.zakladkaIdz(id);
AKCJE['zamknij-arkusz'] = () => Arkusz.zamknij();
AKCJE['zamknij-zaslona'] = () => Arkusz.zamknij();   /* osobna akcja: zasłona nie przejmuje klucza fokusu przycisku „Zamknij” */

/* ekran zastępczy dla usług spoza pokazu: uczciwy stan zamiast pustki */
EKRANY.brak = {
  tytul: () => 'Usługa poza pokazem',
  render: () => `
    <h1 class="tytul" tabindex="-1">Ta usługa nie jest częścią pokazu</h1>
    <p class="podtytul">W prawdziwej aplikacji znajdziesz ją w tym miejscu. Wróć i wybierz inną sprawę.</p>`
};
