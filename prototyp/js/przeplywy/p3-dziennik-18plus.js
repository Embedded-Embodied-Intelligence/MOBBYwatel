/* Przepływ 3: dziennik dostępu do danych + potwierdzenie wieku 18+ (Kacper). AUDYT B2, ekrany 3.1–3.3.
   Prywatność → „Kto sprawdzał Twoje dane” (filtry, rozwijane szczegóły, zgłoszenie do UODO)
   oraz „Potwierdź tylko wiek 18+” (co przekażesz / co zostaje ukryte → biometria → jednorazowy kod z odliczaniem 60 s). */

const UODO_NAZWA = 'Urząd Ochrony Danych Osobowych (UODO)';
const FILTRY_DZIENNIKA = [
  { id: 'wszystkie', nazwa: 'Wszystkie' },
  { id: 'urzedy', nazwa: 'Urzędy i rejestry' },
  { id: 'pesel', nazwa: 'Zastrzeżenie PESEL' }
];

let filtrDziennika = 'wszystkie';
const rozwinieteWpisy = new Set();

const zgloszenieWpisu = (id) => Stan.dane.zgloszeniaUODO.find((z) => z.wpis === id);

AKCJE['start-dziennik'] = () => {
  if (wImieniu()) { Nav.doPoczatku('prywatnosc'); return; }   /* w kontekście mamy Prywatność jest poza upoważnieniem */
  filtrDziennika = 'wszystkie';
  rozwinieteWpisy.clear();
  Nav.idz('dziennik', {}, { zakladka: 'prywatnosc' });
};

/* ---------- 3.1 dziennik dostępu ---------- */
function wpisDziennika(w) {
  const otwarty = rozwinieteWpisy.has(w.id);
  const zgl = zgloszenieWpisu(w.id);
  return `<li class="karta wpis-dziennika${zgl ? ' zgloszony' : ''}">
    <button class="wpis-naglowek" data-akcja="rozwin-wpis" data-arg="${w.id}" aria-expanded="${otwarty}" aria-controls="wpis-${w.id}">
      <span class="kolko">${ikona(w.kategoria === 'pesel' ? 'klodka' : 'rejestr')}</span>
      <span class="tekst">
        <small class="wpis-rejestr">${esc(w.rejestr)}</small>
        <b>${esc(w.instytucja)}</b>
        <small class="liczby">${esc(w.data)}, ${esc(w.godzina)}</small>
        <span class="wpis-cel">Cel: ${esc(w.cel)}</span>
        ${zgl ? status('uwaga', 'Zgłoszone') : ''}
      </span>
      <span class="rozwin" aria-hidden="true">${ikona('rozwin')}</span>
      <span class="niewidoczne">Szczegóły</span>
    </button>
    <div class="wpis-szczegoly" id="wpis-${w.id}"${otwarty ? '' : ' hidden'}>
      ${listaDanych([
        ['Instytucja', w.instytucja], ['Wydział lub dział', w.jednostka], ['Rejestr', w.rejestr],
        ['Zakres danych', w.zakres], ['Cel', w.cel], ['Data i godzina', `${w.data}, ${w.godzina}`]
      ])}
      ${zgl
        ? `<p class="zgloszenie-info">${ikona('uwaga', 'ik-mala')}${rodz(Stan.osoba(), 'Zgłosiłaś', 'Zgłosiłeś')} to sprawdzenie do UODO ${dataSlownie(zgl.kiedy.split(', ')[0])} o ${esc(zgl.kiedy.split(', ')[1])}. Numer sprawy: <span class="liczby">${esc(zgl.nr)}</span>.</p>`
        : `<button class="przycisk drugi" data-akcja="zglos-wpis" data-arg="${w.id}">Nie rozpoznaję tego sprawdzenia — zgłoś</button>`}
    </div>
  </li>`;
}

EKRANY.dziennik = {
  tytul: () => 'Kto sprawdzał Twoje dane',
  render() {
    const os = Stan.osoba();
    const wszystkie = wpisyDziennika(os.id);
    const widoczne = wszystkie.filter((w) => filtrDziennika === 'wszystkie' || w.kategoria === filtrDziennika);
    const liczba = (id) => wszystkie.filter((w) => id === 'wszystkie' || w.kategoria === id).length;
    return `
      <h1 class="tytul" tabindex="-1">Kto sprawdzał Twoje dane</h1>
      <p class="podtytul">Zobacz, kto zaglądał do Twoich danych w rejestrach państwowych i po co. Jeśli nie rozpoznajesz wpisu, zgłoś go do Urzędu Ochrony Danych Osobowych (UODO).</p>
      ${wszystkie.length ? `
        <div class="filtry" role="group" aria-label="Pokaż wpisy">
          ${FILTRY_DZIENNIKA.map((f) => `<button class="filtr" data-akcja="filtr-dziennika" data-arg="${f.id}" aria-pressed="${f.id === filtrDziennika}">${f.nazwa}<span class="niewidoczne">, </span><span class="liczba">${liczba(f.id)}</span></button>`).join('')}
        </div>
        ${widoczne.length
          ? `<ul class="wpisy">${widoczne.map(wpisDziennika).join('')}</ul>`
          : stanPusty({ ikona: 'oko', tytul: 'Brak wpisów w tej grupie.', tresc: 'Wybierz „Wszystkie”, aby zobaczyć całą listę.' })}
        <p class="zrodlo">${ikona('info', 'ik-mala')}Pokazujemy sprawdzenia z ostatnich 90 dni.</p>`
      : stanPusty({ ikona: 'oko', ton: 'ok', tytul: 'W ciągu ostatnich 90 dni żadna instytucja nie sprawdzała Twoich danych.', tresc: 'Gdy ktoś sprawdzi Twoje dane w rejestrze, zobaczysz to tutaj.' })}`;
  }
};

AKCJE['filtr-dziennika'] = (id) => {
  filtrDziennika = id;
  App.render();
  const n = wpisyDziennika(Stan.osoba().id).filter((w) => id === 'wszystkie' || w.kategoria === id).length;
  oglos(`Widoczne: ${odmiana(n, 'wpis', 'wpisy', 'wpisów')}.`);
};

AKCJE['rozwin-wpis'] = (id) => {
  if (rozwinieteWpisy.has(id)) rozwinieteWpisy.delete(id); else rozwinieteWpisy.add(id);
  App.render();
};

/* ---------- zgłoszenie do UODO ---------- */
AKCJE['zglos-wpis'] = (id) => Nav.idz('zglos-uodo', { id });

EKRANY['zglos-uodo'] = {
  tytul: () => 'Zgłoś sprawdzenie do UODO',
  render({ id }) {
    const w = DZIENNIK_DOSTEPU.find((x) => x.id === id);
    if (!w) return EKRANY.brak.render();
    return `
      <h1 class="tytul" tabindex="-1">Zgłoś sprawdzenie do UODO</h1>
      <p class="podtytul">Urząd Ochrony Danych Osobowych (UODO) sprawdzi, czy ta instytucja miała prawo zajrzeć do Twoich danych.</p>
      <h2 class="sekcja">Co wyślesz</h2>
      ${potwierdzenie({
        odbiorca: UODO_NAZWA,
        kanal: 'Prosto z aplikacji do systemu UODO. Połączenie jest szyfrowane.',
        dane: ['Twoje imię, nazwisko i numer PESEL', `Wpis z dziennika: ${esc(w.instytucja)}, ${esc(w.data)}, ${esc(w.godzina)}`, esc(w.rejestr)],
        skutek: 'UODO sprawdzi, czy ta instytucja miała prawo zajrzeć do Twoich danych. UODO może poprosić ją o wyjaśnienia i pokazać jej Twoje zgłoszenie. Odpowiedź dostaniesz w Pismach.'
      })}
      <div class="przyciski odstep-gora">
        <button class="przycisk glowny" data-akcja="wyslij-uodo" data-arg="${w.id}|biometria">${ikona('faceid')}Potwierdź biometrią i wyślij</button>
        <button class="przycisk drugi" data-akcja="wyslij-uodo" data-arg="${w.id}|pin">Użyj kodu PIN</button>
      </div>`;
  }
};

AKCJE['wyslij-uodo'] = (arg) => {
  const [id, sposob] = arg.split('|');
  const poPotwierdzeniu = () => {
    const kiedy = Czas.dataGodzina();
    Stan.zmien((s) => {
      if (s.zgloszeniaUODO.some((z) => z.wpis === id)) return;
      const [prefiks, numer] = [NR_ZGLOSZENIA_UODO.replace(/\d+$/, ''), Number(NR_ZGLOSZENIA_UODO.match(/\d+$/)[0])];
      s.zgloszeniaUODO.push({ wpis: id, nr: `${prefiks}${numer + s.zgloszeniaUODO.length}`, kiedy });
      s.sprawy = s.sprawy.filter((x) => x.id !== `uodo-${id}`);
      s.sprawy.unshift({ id: `uodo-${id}`, osoba: Stan.dane.osoba, wyslano: kiedy });
    });
    rozwinieteWpisy.add(id);
    Nav.zastap('uodo-sukces', { id });
    oglos('Zgłoszenie wysłane do UODO.');
  };
  if (sposob === 'pin') Weryfikacja.pin({ przycisk: 'Potwierdź kodem PIN i wyślij', poSukcesie: poPotwierdzeniu });
  else Weryfikacja.biometria(poPotwierdzeniu);
};

EKRANY['uodo-sukces'] = {
  tytul: () => 'Zgłoszenie wysłane do UODO',
  render({ id }) {
    const zgl = zgloszenieWpisu(id);
    if (!zgl) return EKRANY.brak.render();
    return `
      ${banerSukcesu({
        tytul: 'Zgłoszenie wysłane do UODO',
        tresc: `UODO sprawdzi, czy ta instytucja miała prawo zajrzeć do Twoich danych. Numer sprawy: <span class="liczby">${esc(zgl.nr)}</span>.`
      })}
      <p class="odstep-gora">Odpowiedź dostaniesz w Pismach. Nie musisz zapisywać numeru. Sprawa jest na Twojej liście w zakładce Sprawy.</p>
      <button class="przycisk glowny odstep-gora" data-akcja="wstecz">Wróć do listy sprawdzeń</button>`;
  }
};

/* zgłoszenia do UODO w zakładce Sprawy */
DZIENNIK_DOSTEPU.forEach((w) => {
  DEFINICJE_SPRAW[`uodo-${w.id}`] = {
    ikona: 'tarcza',
    tytul: `Zgłoszenie do UODO: ${w.instytucja}`,
    etap: () => 'UODO sprawdza zgłoszenie',
    get numer() { return zgloszenieWpisu(w.id)?.nr || ''; },
    urzad: UODO_NAZWA,
    etapy: (sp) => [
      { tytul: 'Zgłoszenie wysłane', stan: 'gotowe', opis: esc(sp.wyslano) },
      { tytul: 'UODO sprawdza zgłoszenie', stan: 'trwa', opis: 'UODO może poprosić instytucję o wyjaśnienia.' },
      { tytul: 'Odpowiedź UODO', stan: 'czeka', opis: 'Odpowiedź przyjdzie do Pism. Wyślemy Ci powiadomienie.' }
    ]
  };
});

/* ---------- 3.2 potwierdzenie wieku 18+ ---------- */
const osoba18 = (os) => {
  const [d, m, r] = os.dataUrodzenia.split('.').map(Number);
  const { rok, miesiac, dzien } = DATA_POKAZU;
  return rok - r - ((miesiac < m || (miesiac === m && dzien < d)) ? 1 : 0) >= 18;
};

AKCJE['start-18plus'] = () => (wImieniu() ? Nav.doPoczatku('prywatnosc') : Nav.idz('wiek18', {}, { zakladka: 'prywatnosc' }));

EKRANY.wiek18 = {
  tytul: () => 'Potwierdź tylko wiek 18+',
  render() {
    const os = Stan.osoba();
    if (!osoba18(os)) {
      return `<h1 class="tytul" tabindex="-1">Potwierdź tylko, że masz ukończone 18 lat</h1>
        ${bladBlok({ tytul: 'Nie możesz wygenerować potwierdzenia 18+, ponieważ nie masz ukończonych 18 lat.' })}`;
    }
    return `
      <h1 class="tytul" tabindex="-1">Potwierdź tylko, że masz ukończone 18 lat</h1>
      <p class="podtytul">Sklep prosi tylko o potwierdzenie wieku. Nie przekażemy Twojego imienia, nazwiska, adresu ani numeru PESEL. Potwierdź tożsamość, aby pokazać kod.</p>
      <section class="blok-ujawnienia przekazesz" aria-labelledby="przekazesz">
        <h2 id="przekazesz"><span class="kolko">${ikona('ok')}</span>Przekażesz wyłącznie</h2>
        <p class="ujawnienie">Potwierdzenie „Ukończone 18 lat”</p>
      </section>
      <section class="blok-ujawnienia ukryte" aria-labelledby="ukryte">
        <h2 id="ukryte"><span class="kolko">${ikona('klodka')}</span>Zostaje ukryte</h2>
        <ul><li>Imię i nazwisko</li><li>Numer PESEL</li><li>Dokładna data urodzenia</li><li>Zdjęcie</li><li>Adres</li></ul>
      </section>
      <p class="zrodlo">${ikona('info', 'ik-mala')}Kod działa jednorazowo. Nie zapisujemy, gdzie go użyjesz.</p>
      <button class="przycisk glowny odstep-gora" data-akcja="pokaz-kod-18">${ikona('faceid')}Pokaż jednorazowy kod 18+</button>`;
  }
};

/* ---------- 3.3 jednorazowy kod z odliczaniem 60 s ---------- */
const CZAS_KODU = 60;
let kod18 = null;   // { ziarno, wygasa (ms) }
let zegarKodu = null;

function sekundyKodu() { return kod18 ? Math.max(0, Math.ceil((kod18.wygasa - Date.now()) / 1000)) : 0; }
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function nowyKod() {
  kod18 = { ziarno: Math.floor(Math.random() * 200000) + 11, wygasa: Date.now() + CZAS_KODU * 1000 };
}

AKCJE['pokaz-kod-18'] = () => Weryfikacja.biometria(() => {
  nowyKod();
  if (Nav.biezacy().ekran === 'kod18') App.render({ fokus: 'tytul' }); else Nav.idz('kod18');
});

AKCJE['nowy-kod-18'] = AKCJE['pokaz-kod-18'];

AKCJE['ukryj-kod-18'] = () => {
  kod18 = null;
  Nav.wstecz();
  komunikat('Kod 18+ jest ukryty.');
};

function tyknijKod() {
  const ekranKodu = $('#ekran .kod18');
  if (!ekranKodu || !kod18) { clearInterval(zegarKodu); zegarKodu = null; return; }
  const s = sekundyKodu();
  if (s <= 0) { clearInterval(zegarKodu); zegarKodu = null; App.render(); oglos('Kod wygasł ze względów bezpieczeństwa.'); return; }
  $('.kod18-czas', ekranKodu).textContent = mmss(s);
  $('.kod18-pasek i', ekranKodu).style.width = `${(s / CZAS_KODU) * 100}%`;
  if (s <= 10 && !kod18.ostrzezenie) { kod18.ostrzezenie = true; oglos('Kod wygaśnie za 10 sekund.'); }
}

EKRANY.kod18 = {
  tytul: () => 'Kod 18+',
  render() {
    const s = sekundyKodu();
    const wygasl = !kod18 || s <= 0;
    return `
      <div class="kod18${wygasl ? ' wygasl' : ''}">
        <h1 class="tytul" tabindex="-1">Twój jednorazowy kod 18+</h1>
        <div class="kod18-karta">
          <span class="pieczec">${ikona('tarcza')}Tylko wiek 18+</span>
          <div class="kod18-obraz">${kodQr(kod18?.ziarno || 1, wygasl ? 'Kod 18+ wygasł' : 'Jednorazowy kod QR. Potwierdza tylko wiek 18+.')}</div>
          ${wygasl
            ? `<p class="kod18-wygasl">${ikona('zegar', 'ik-mala')}Kod wygasł ze względów bezpieczeństwa.</p>`
            : `<p class="kod18-licznik">Kod wygaśnie za <b class="kod18-czas liczby">${mmss(s)}</b></p>
               <span class="kod18-pasek" aria-hidden="true"><i style="width:${(s / CZAS_KODU) * 100}%"></i></span>`}
        </div>
        <p class="podtytul odstep-gora">Pokaż kod sprzedawcy albo przyłóż telefon do czytnika w kasie. Nie przekazujesz imienia ani numeru PESEL.</p>
        <div class="przyciski">
          ${wygasl ? `<button class="przycisk glowny" data-akcja="nowy-kod-18">${ikona('od_nowa')}Wygeneruj nowy kod</button>` : ''}
          <button class="przycisk ${wygasl ? 'drugi' : 'glowny'}" data-akcja="ukryj-kod-18">Zakończ i ukryj kod</button>
        </div>
      </div>`;
  },
  po() {
    clearInterval(zegarKodu);
    zegarKodu = kod18 && sekundyKodu() > 0 ? setInterval(tyknijKod, 250) : null;
  }
};
