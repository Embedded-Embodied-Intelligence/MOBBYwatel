/* Stan pokazu: jeden obiekt, wspólny dla wszystkich osób (przepływ 2 dzieje się u dwóch osób).
   Zapis w localStorage; każdy odczyt i zapis w try/catch, przy błędzie stan żyje tylko w pamięci. */

const Stan = (() => {
  const KLUCZ = 'mobywatel-prototyp:stan';
  const WERSJA = 4;
  const sluchacze = [];
  let stan = null;

  function poczatkowy() {
    const trybProsciej = {};
    KOLEJNOSC_OSOB.forEach((id) => { trybProsciej[id] = OSOBY[id].prosciejNaStart; });
    return {
      wersja: WERSJA,
      osoba: 'marta',
      startPokazu: Date.now(),
      trybProsciej,
      ukryteKarty: {},                 // { marta: ['800plus'] }
      sprawy: [],                      // sprawy w toku (800+, dowód)
      wniosek800: 'gotowy',            // gotowy | wyslany
      konto800: null,                  // IBAN zmieniony we wniosku (domyślnie konto Marty)
      demo: {},                        // przełączniki z Panelu pokazu, np. { bladZus: true }
      wniosekDowod: { status: 'brak', wizyta: { ...WNIOSEK_DOWOD.wizyta }, poWizycie: false },   // status: brak | wyslany; wizyta: null = bez rezerwacji
      upowaznienie: null,              // { od, dla, zakres[], do, status, dziennik[] }
      dzialamWImieniu: null,           // 'halina', gdy Ewa działa w imieniu mamy
      dziennikDostepu: DZIENNIK_DOSTEPU.map((w) => w.id),
      zgloszeniaUODO: [],              // [{ wpis, nr, kiedy }]
      kolejnoscDokumentow: {},         // { ewa: ['nauczyciel', 'mdowod', ...] }
      przeczytanePisma: []             // ['halina:um-lublin']
    };
  }

  function wczytaj() {
    try {
      const zapis = JSON.parse(localStorage.getItem(KLUCZ));
      if (zapis && zapis.wersja === WERSJA && OSOBY[zapis.osoba]) return { ...poczatkowy(), ...zapis };
    } catch (e) { /* brak dostępu do pamięci przeglądarki: zaczynamy od stanu początkowego */ }
    return poczatkowy();
  }

  function zapisz() {
    try { localStorage.setItem(KLUCZ, JSON.stringify(stan)); } catch (e) { /* stan zostaje w pamięci */ }
  }

  function powiadom() { sluchacze.forEach((fn) => fn(stan)); }

  stan = wczytaj();
  /* zegar pokazu z poprzedniego dnia stałby na 23:59: po 12 h zaczyna od 10:14 (reszta stanu bez zmian) */
  if (!(Date.now() - stan.startPokazu < 12 * 3600000)) stan.startPokazu = Date.now();
  zapisz();   /* zapis od razu zastępuje stan ze starszej wersji prototypu */

  /* pokaz w dwóch oknach (Halina i Ewa obok siebie): zmiana w jednym oknie od razu trafia do drugiego */
  try {
    addEventListener('storage', (e) => {
      if (e.key !== KLUCZ || !e.newValue) return;
      try {
        const nowy = JSON.parse(e.newValue);
        if (nowy && nowy.wersja === WERSJA && OSOBY[nowy.osoba]) { stan = { ...poczatkowy(), ...nowy, osoba: stan.osoba }; powiadom(); }
      } catch (blad) { /* uszkodzony zapis z innego okna: zostaje bieżący stan */ }
    });
  } catch (e) { /* bez nasłuchu */ }

  /* ?osoba=jan w adresie wybiera osobę (jak we wzorcu) */
  try {
    const zAdresu = new URLSearchParams(location.search).get('osoba');
    if (zAdresu && OSOBY[zAdresu]) { stan.osoba = zAdresu; zapisz(); }
  } catch (e) { /* adres bez parametrów */ }

  return {
    get dane() { return stan; },
    osoba() { return OSOBY[stan.osoba]; },
    prosciej() { return !!stan.trybProsciej[stan.osoba]; },
    zmien(fn) { fn(stan); zapisz(); powiadom(); },
    reset() { stan = poczatkowy(); zapisz(); powiadom(); },
    nasluchuj(fn) { sluchacze.push(fn); },
    poczatkowy
  };
})();

/* Zegar pokazu: startuje o 10:14 w dniu pokazu i płynie razem z prawdziwym czasem od rozpoczęcia pokazu.
   Data się nie zmienia (najpóźniej 23:59), więc liczniki dni zawsze się zgadzają. */
const Czas = {
  teraz() {
    const { rok, miesiac, dzien, godzina, minuta } = DATA_POKAZU;
    const start = new Date(rok, miesiac - 1, dzien, godzina, minuta).getTime();
    const koniecDnia = new Date(rok, miesiac - 1, dzien, 23, 59).getTime();
    const uplynelo = Math.max(0, Date.now() - Stan.dane.startPokazu);
    return new Date(Math.min(start + uplynelo, koniecDnia));
  },
  godzina() {
    const t = this.teraz();
    return `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
  },
  dataGodzina() {
    const t = this.teraz();
    const dd = String(t.getDate()).padStart(2, '0');
    const mm = String(t.getMonth() + 1).padStart(2, '0');
    return `${dd}.${mm}.${t.getFullYear()}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  }
};
