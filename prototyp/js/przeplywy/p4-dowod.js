/* Przepływ 4: wymiana dowodu osobistego (Jan). AUDYT B2, ekrany 4.1–4.4.
   Start → wniosek (zdjęcie z kontrolą 3 kryteriów, podpis osobisty, wizyta na odciski) → potwierdzenie
   (Odbiorca / Kanał / Dane / Skutek, biometria albo PIN) → oś czasu dowodu, plik .ics z wizytą, „Zmień termin”. */

/* formularz 4.2: stan roboczy ekranu (zdjęcie, podpis, błędy) */
const FormularzDowod = {
  zdjecie: null,        // null | 'sprawdzanie' | 'dobre' | 'cien'
  podpis: true,
  bladZdjecia: '',
  wyczysc() { Object.assign(this, { zdjecie: null, podpis: true, bladZdjecia: '' }); }
};

const dowodJana = () => OSOBY.jan.dokumenty.find((d) => d.id === 'mdowod');
const urzadDowodu = (id) => URZEDY_DOWOD.find((u) => u.id === id) || URZEDY_DOWOD[0];

/* „02.12.2026” + „09:20” → „środa, 2 grudnia 2026 r., godz. 09:20” */
function terminSlownie({ data, godzina }) {
  const [d, m, r] = data.split('.').map(Number);
  const dzien = DNI_TYGODNIA[new Date(r, m - 1, d).getDay()];
  return `${dzien}, ${dataSlownie(data)}, godz. ${godzina}`;
}
const terminKrotko = ({ data, godzina }) => `${data}, ${godzina}`;

/* ---------- 4.1 karta na Start (wywoływana z kartyNaStart) ---------- */
function kartyStartDowod(osoba, s) {
  if (osoba.id !== 'jan') return [];
  const dowod = dowodJana();
  const w = s.wniosekDowod;
  if (w.status === 'wyslany') {
    if (w.poWizycie) {
      const u = urzadDowodu(w.wizyta?.urzad);
      return [{
        id: 'dowod', ton: 'ok', ikona: 'dowod', rodzaj: 'Sprawa w toku', tytul: 'Nowy dowód osobisty',
        stan: { typ: 'ok', tekst: 'Gotowy do odbioru' },
        tresc: `Odbierz go w ${u.nazwa === 'Urząd Miasta Krakowa' ? 'UM Kraków' : esc(u.nazwa)}, ${esc(u.adres)}. Zabierz stary dowód osobisty.`,
        przycisk: { tekst: 'Zobacz postęp sprawy', akcja: 'otworz-sprawe', arg: 'dowod' }
      }];
    }
    return [{
      id: 'dowod', ton: 'info', ikona: 'dowod', rodzaj: 'Sprawa w toku', tytul: 'Nowy dowód osobisty',
      stan: { typ: 'uwaga', tekst: 'Czeka na odciski palców' },
      tresc: w.wizyta
        ? `Wizyta: ${terminSlownie(w.wizyta)}, ${esc(urzadDowodu(w.wizyta.urzad).adres)}. Przyjdź najpóźniej do ${WNIOSEK_DOWOD.terminOstateczny}.`
        : `Przyjdź do urzędu gminy najpóźniej do ${WNIOSEK_DOWOD.terminOstateczny}. Bez odcisków palców wniosek wygaśnie.`,
      przycisk: { tekst: 'Zobacz postęp sprawy', akcja: 'otworz-sprawe', arg: 'dowod' }
    }];
  }
  const dni = dniOdPokazu(dowod.waznyDo);
  return [{
    id: 'dowod', ton: 'uwaga', ikona: 'zegar', rodzaj: 'Ważny termin',
    tytul: `Twój dowód osobisty wygasa za ${dniSlownie(dni)}`,
    tresc: `Dokument ${dowod.dowodOsobisty} straci ważność ${dataSlownie(dowod.waznyDo)} Wniosek złożysz tutaj w 2 minuty — Twoje dane są już wpisane.`,
    licznik: `${zostalo(dni)} · do ${dowod.waznyDo}`,
    przycisk: { tekst: 'Złóż wniosek o nowy dowód', akcja: 'start-dowod' }
  }];
}

AKCJE['start-dowod'] = () => {
  if (Stan.dane.wniosekDowod.status === 'wyslany') { AKCJE['otworz-sprawe']('dowod'); return; }
  FormularzDowod.wyczysc();
  Nav.idz('dowod-wniosek', {}, { zakladka: Nav.zakladka === 'dokumenty' ? 'dokumenty' : 'start' });
};

/* ---------- 4.2 wniosek ---------- */
const KRYTERIA_ZDJECIA = [
  { id: 'twarz', tekst: 'Twarz na wprost' },
  { id: 'tlo', tekst: 'Jasne, jednolite tło' },
  { id: 'ostrosc', tekst: 'Dobra ostrość, bez cieni' }
];

function zdjecieHtml(stan) {
  return `<span class="zdjecie-dowod${stan === 'cien' ? ' z-cieniem' : ''}" aria-hidden="true">${sylwetka()}<span class="cien"></span></span>`;
}

function sekcjaZdjecia() {
  const f = FormularzDowod;
  const przyciski = `<div class="przyciski-rzad">
      <button class="przycisk ${f.zdjecie ? 'drugi' : 'glowny'}" data-akcja="zdjecie-dowod" data-arg="aparat">${ikona('aparat')}Zrób zdjęcie</button>
      <button class="przycisk drugi" data-akcja="zdjecie-dowod" data-arg="galeria">${ikona('obraz')}Z galerii</button>
    </div>`;
  if (!f.zdjecie) {
    return `<p>Zrób nowe zdjęcie albo wybierz je z galerii. Sprawdzimy je, zanim wyślesz wniosek.</p>
      ${przyciski}
      ${bladPola('zdjecie-dowod', f.bladZdjecia)}`;
  }
  if (f.zdjecie === 'sprawdzanie') {
    return `<div class="zdjecie-wiersz">${zdjecieHtml('dobre')}<p role="status">${ikona('zegar', 'ik-mala')}Sprawdzamy zdjęcie…</p></div>`;
  }
  const cien = f.zdjecie === 'cien';
  return `<div class="zdjecie-wiersz">
      ${zdjecieHtml(f.zdjecie)}
      <ul class="kryteria" aria-label="Wynik sprawdzenia zdjęcia">${KRYTERIA_ZDJECIA.map((k) => {
        const zle = cien && k.id === 'ostrosc';
        return `<li class="${zle ? 'ton-blad' : 'ton-ok'}">${ikona(zle ? 'blad' : 'ok', 'ik-mala')}${zle ? 'Cień na twarzy' : k.tekst}</li>`;
      }).join('')}</ul>
    </div>
    ${cien ? bladBlok({
      tytul: 'Na zdjęciu widać cień na twarzy.',
      tresc: 'Zrób zdjęcie przy oknie, na jasnym tle. Wtedy urząd nie odrzuci wniosku.'
    }) : `<p class="ton-ok wynik-zdjecia" role="status">${ikona('ok', 'ik-mala')}Zdjęcie spełnia wymagania.</p>`}
    ${przyciski}`;
}

EKRANY['dowod-wniosek'] = {
  tytul: () => 'Wniosek o nowy dowód',
  render() {
    const os = OSOBY.jan;
    const f = FormularzDowod;
    const w = Stan.dane.wniosekDowod;
    const u = w.wizyta ? urzadDowodu(w.wizyta.urzad) : null;
    return `
      <h1 class="tytul" tabindex="-1">Wniosek o nowy dowód</h1>
      <p class="podtytul">Wniosek jest bezpłatny. Twoje dane wpisaliśmy z rejestru PESEL. Dodaj zdjęcie i wybierz termin wizyty.</p>

      <section class="karta karta-danych" aria-labelledby="dowod-dane">
        <h2 class="karta-tytul" id="dowod-dane"><span class="kolko">${ikona('osoba')}</span>Twoje dane</h2>
        ${listaDanych([['Imię i nazwisko', `${os.imie} ${os.nazwisko}`], ['PESEL', os.pesel], ['Data urodzenia', os.dataUrodzenia], ['Miejsce urodzenia', os.miejsceUrodzenia]])}
        <p class="zrodlo">${ikona('rejestr', 'ik-mala')}Dane z rejestru PESEL</p>
      </section>

      <section class="karta karta-danych krok" aria-labelledby="krok-zdjecie" id="zdjecie-dowod" tabindex="-1">
        <h2 class="karta-tytul" id="krok-zdjecie"><span class="kolko numer">1</span>Zdjęcie</h2>
        ${sekcjaZdjecia()}
      </section>

      <section class="karta karta-danych krok" aria-labelledby="krok-podpis">
        <h2 class="karta-tytul" id="krok-podpis"><span class="kolko numer">2</span>Podpis osobisty</h2>
        <label class="kafelek-wyboru">
          <input type="checkbox" id="podpis-dowod" data-akcja="podpis-dowod"${f.podpis ? ' checked' : ''}>
          <span class="pole-wyboru" aria-hidden="true">${ikona('ptaszek')}</span>
          <span>Chcę bezpłatny podpis osobisty w dowodzie. Podpiszesz nim pisma do urzędów.</span>
        </label>
      </section>

      <section class="karta karta-danych krok" aria-labelledby="krok-wizyta">
        <h2 class="karta-tytul" id="krok-wizyta"><span class="kolko numer">3</span>Wizyta na odciski palców</h2>
        <p>Musisz złożyć odciski palców w urzędzie do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Zajmie to około 5 minut.</p>
        ${w.wizyta ? `<div class="wizyta">
            <span class="kolko">${ikona('kalendarz')}</span>
            <div><p class="wizyta-termin">${terminSlownie(w.wizyta)}</p><p>${esc(u.nazwa)}, ${esc(u.adres)}</p></div>
          </div>` : `<div class="wizyta"><span class="kolko">${ikona('kalendarz')}</span>
            <div><p class="wizyta-termin">Bez rezerwacji</p><p>Przyjdź do urzędu do ${WNIOSEK_DOWOD.terminOstateczny}.</p></div></div>`}
        <button class="przycisk drugi" data-akcja="zmien-termin-dowod">${ikona('kalendarz')}Zmień urząd lub termin</button>
      </section>

      <button class="przycisk glowny odstep-gora" data-akcja="do-potwierdzenia-dowod">Sprawdź i wyślij wniosek</button>`;
  }
};

/* zdjęcie z aparatu jest dobre; stare zdjęcie z galerii ma cień na twarzy (pokazowy stan błędu) */
AKCJE['zdjecie-dowod'] = (zrodlo) => {
  const f = FormularzDowod;
  f.zdjecie = 'sprawdzanie';
  f.bladZdjecia = '';
  App.render();
  oglos('Sprawdzamy zdjęcie.');
  setTimeout(() => {
    f.zdjecie = zrodlo === 'galeria' ? 'cien' : 'dobre';
    if (Nav.biezacy().ekran === 'dowod-wniosek') App.render();
    const przycisk = $(`[data-akcja="zdjecie-dowod"][data-arg="${zrodlo === 'galeria' ? 'aparat' : zrodlo}"]`);
    przycisk?.focus({ preventScroll: true });
    oglos(f.zdjecie === 'cien'
      ? 'Na zdjęciu widać cień na twarzy. Zrób nowe zdjęcie.'
      : 'Zdjęcie spełnia wymagania: twarz na wprost, jasne tło, dobra ostrość.');
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 700);
};

AKCJE['podpis-dowod'] = (arg, el) => { FormularzDowod.podpis = el.checked; App.render(); };

AKCJE['zmien-termin-dowod'] = () => Nav.idz('dowod-termin');

AKCJE['do-potwierdzenia-dowod'] = () => {
  const f = FormularzDowod;
  if (f.zdjecie === 'sprawdzanie') return;
  if (f.zdjecie !== 'dobre') {
    /* brak zdjęcia: błąd pod przyciskami; zdjęcie z cieniem ma już widoczny opis błędu */
    if (!f.zdjecie) f.bladZdjecia = 'Dodaj zdjęcie, aby wysłać wniosek.';
    App.render();
    const sekcja = $('#zdjecie-dowod');
    sekcja?.scrollIntoView({ block: 'start' });
    ($('[data-akcja="zdjecie-dowod"][data-arg="aparat"]') || sekcja)?.focus({ preventScroll: true });
    oglos(f.zdjecie === 'cien' ? 'Zdjęcie ma cień na twarzy. Zrób nowe zdjęcie, aby wysłać wniosek.' : 'Dodaj zdjęcie, aby wysłać wniosek.');
    return;
  }
  Nav.idz('dowod-potwierdz');
};

/* ---------- wybór urzędu i terminu ---------- */
let wybranyUrzad = null;
let wybranyDzien = null;

EKRANY['dowod-termin'] = {
  tytul: () => 'Zmień urząd lub termin',
  render() {
    const w = Stan.dane.wniosekDowod;
    const urzadId = wybranyUrzad || w.wizyta?.urzad || 'powstania';
    const terminy = WOLNE_TERMINY[urzadId];
    const dzien = terminy.find((t) => t.data === wybranyDzien) || terminy.find((t) => t.data === w.wizyta?.data) || terminy[0];
    const wysylany = w.status === 'wyslany';
    return `
      <h1 class="tytul" tabindex="-1">Zmień urząd lub termin</h1>
      <p class="podtytul">Wizyta trwa około 5 minut. Wybierz termin do ${WNIOSEK_DOWOD.terminOstateczny}.</p>

      <h2 class="sekcja">Urząd</h2>
      <div class="wybor-lista">
        ${URZEDY_DOWOD.map((u) => `<button class="opcja" aria-pressed="${u.id === urzadId}" data-akcja="wybierz-urzad-dowod" data-arg="${u.id}">
          <span class="znacznik-opcji" aria-hidden="true"></span>
          <span class="tekst"><b>${esc(u.adres)}</b><small>${esc(u.nazwa)}</small></span>
        </button>`).join('')}
      </div>

      <h2 class="sekcja">Dzień</h2>
      <div class="dni">
        ${terminy.map((t) => {
          const [d, m, r] = t.data.split('.').map(Number);
          const dt = DNI_TYGODNIA[new Date(r, m - 1, d).getDay()];
          return `<button class="dzien" aria-pressed="${t.data === dzien.data}" data-akcja="wybierz-dzien-dowod" data-arg="${t.data}" aria-label="${dt}, ${dataSlownie(t.data)}, ${t.godziny.length ? odmiana(t.godziny.length, 'wolny termin', 'wolne terminy', 'wolnych terminów') : 'brak wolnych terminów'}">
            <span aria-hidden="true">${dt.slice(0, 3)}.</span><b aria-hidden="true">${d}</b><span aria-hidden="true">${MIESIACE_DOP[m - 1].slice(0, 3)}.</span>
            <small aria-hidden="true">${t.godziny.length ? odmiana(t.godziny.length, 'termin', 'terminy', 'terminów') : 'brak'}</small>
          </button>`;
        }).join('')}
      </div>

      <h2 class="sekcja">Godzina</h2>
      ${dzien.godziny.length ? `<div class="godziny">
        ${dzien.godziny.map((g) => {
          const biezaca = w.wizyta && w.wizyta.urzad === urzadId && w.wizyta.data === dzien.data && w.wizyta.godzina === g;
          return `<button class="przycisk ${biezaca ? 'glowny' : 'drugi'}" data-akcja="zapisz-termin-dowod" data-arg="${urzadId}|${dzien.data}|${g}"${biezaca ? ' aria-current="true"' : ''}
            aria-label="${esc(terminSlownie({ data: dzien.data, godzina: g }))}${biezaca ? ', wybrany termin' : ''}">${g}</button>`;
        }).join('')}
      </div>` : stanPusty({
        ikona: 'kalendarz',
        tytul: 'Brak wolnych godzin online w tym dniu.',
        tresc: `Wybierz inny dzień albo przyjdź bez rezerwacji. Masz na to 30 dni, do ${WNIOSEK_DOWOD.terminOstateczny}.`
      })}

      ${wysylany ? '' : `<button class="link wysrodkowany odstep-gora" data-akcja="bez-rezerwacji-dowod">Przyjdę bez rezerwacji</button>`}`;
  }
};

AKCJE['wybierz-urzad-dowod'] = (id) => { wybranyUrzad = id; wybranyDzien = null; App.render(); };
AKCJE['wybierz-dzien-dowod'] = (data) => {
  wybranyDzien = data;
  wybranyUrzad = wybranyUrzad || Stan.dane.wniosekDowod.wizyta?.urzad || 'powstania';
  App.render();
};

AKCJE['zapisz-termin-dowod'] = (arg) => {
  const [urzad, data, godzina] = arg.split('|');
  const byl = Stan.dane.wniosekDowod.wizyta;
  const zmiana = Stan.dane.wniosekDowod.status === 'wyslany' && byl;
  Stan.zmien((s) => { s.wniosekDowod.wizyta = { urzad, data, godzina }; });
  wybranyUrzad = null;
  wybranyDzien = null;
  Nav.wstecz();
  komunikat(zmiana
    ? `Zmieniliśmy termin wizyty na ${terminSlownie({ data, godzina })}.`
    : `Wybrany termin: ${terminSlownie({ data, godzina })}.`);
};

AKCJE['bez-rezerwacji-dowod'] = () => {
  Stan.zmien((s) => { s.wniosekDowod.wizyta = null; });
  wybranyUrzad = null;
  wybranyDzien = null;
  Nav.wstecz();
  komunikat(`Wyślesz wniosek bez rezerwacji. Przyjdź do urzędu do ${WNIOSEK_DOWOD.terminOstateczny}.`);
};

/* ---------- 4.3 podsumowanie i podpis ---------- */
EKRANY['dowod-potwierdz'] = {
  tytul: () => 'Potwierdź wniosek o nowy dowód',
  render() {
    const w = Stan.dane.wniosekDowod;
    const u = w.wizyta ? urzadDowodu(w.wizyta.urzad) : null;
    return `
      <h1 class="tytul" tabindex="-1">Potwierdź wniosek o nowy dowód</h1>
      <div class="karta">${listaDanych([
        ['Urząd', u ? 'UM Kraków' : 'dowolny urząd gminy'],
        ['Koszt', '0 zł'],
        ['Podpis osobisty', FormularzDowod.podpis ? 'Tak' : 'Nie'],
        ['Wizyta na odciski', w.wizyta ? terminKrotko(w.wizyta) : 'bez rezerwacji']
      ])}</div>

      <div class="uwaga-blok odstep-gora" role="note">
        <span class="kolko" aria-hidden="true">${ikona('uwaga')}</span>
        <p>Produkcja dowodu ruszy dopiero po złożeniu odcisków palców. Jeśli nie przyjdziesz do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}, wniosek wygaśnie.</p>
      </div>

      <h2 class="sekcja">Co wyślesz</h2>
      ${potwierdzenie({
        odbiorca: u ? `${esc(u.nazwa)}, Wydział Spraw Administracyjnych` : 'Urząd gminy, który wybierzesz przy wizycie',
        kanal: 'Prosto z aplikacji do Rejestru Dowodów Osobistych. Połączenie jest szyfrowane.',
        dane: ['Twoje imię, nazwisko i PESEL', 'Zdjęcie do dowodu', `Podpis osobisty: ${FormularzDowod.podpis ? 'tak' : 'nie'}`,
          w.wizyta ? `Termin wizyty: ${terminKrotko(w.wizyta)}` : 'Wizyta bez rezerwacji'],
        skutek: 'Urząd przyjmie wniosek o nowy dowód osobisty. Obecny dowód działa do końca ważności albo do odbioru nowego.'
      })}
      <div class="przyciski odstep-gora">
        <button class="przycisk glowny" data-akcja="wyslij-dowod" data-arg="biometria">${ikona('faceid')}Potwierdź biometrią i wyślij</button>
        <button class="przycisk drugi" data-akcja="wyslij-dowod" data-arg="pin">Użyj kodu PIN</button>
      </div>`;
  }
};

AKCJE['wyslij-dowod'] = (sposob) => {
  const poPotwierdzeniu = () => {
    const wyslano = Czas.dataGodzina();
    Stan.zmien((s) => {
      s.wniosekDowod.status = 'wyslany';
      s.wniosekDowod.poWizycie = false;
      s.wniosekDowod.podpis = FormularzDowod.podpis;
      s.sprawy = s.sprawy.filter((x) => x.id !== 'dowod');
      s.sprawy.unshift({ id: 'dowod', osoba: 'jan', wyslano });
    });
    FormularzDowod.wyczysc();
    Nav.poWyslaniu('dowod-sukces');
    oglos('Wniosek o nowy dowód wysłany.');
  };
  if (sposob === 'pin') Weryfikacja.pin({ przycisk: 'Potwierdź kodem PIN i wyślij', poSukcesie: poPotwierdzeniu });
  else Weryfikacja.biometria(poPotwierdzeniu);
};

/* ---------- 4.4 oś czasu dowodu ---------- */
function etapyDowod(sprawa) {
  const w = Stan.dane.wniosekDowod;
  const u = w.wizyta ? urzadDowodu(w.wizyta.urzad) : null;
  const po = w.poWizycie;
  const przyciskiWizyty = po ? '' : `<div class="przyciski odstep-gora-maly">
      ${w.wizyta ? `<button class="przycisk drugi" data-akcja="kalendarz-dowod">${ikona('pobierz')}Dodaj wizytę do kalendarza</button>` : ''}
      <button class="przycisk drugi" data-akcja="zmien-termin-dowod">${ikona('kalendarz')}${w.wizyta ? 'Zmień termin' : 'Zarezerwuj termin'}</button>
    </div>`;
  return [
    { tytul: 'Wniosek wysłany', stan: 'gotowe', opis: esc(sprawa.wyslano.split(',')[0]) },
    {
      tytul: 'Złóż odciski palców w urzędzie',
      stan: po ? 'gotowe' : 'trwa',
      opis: po
        ? `Odciski złożone ${w.wizyta ? w.wizyta.data : ''}.`.replace(' .', '.')
        : (w.wizyta
          ? `Zaplanowano na <b>${terminKrotko(w.wizyta)}</b> (${u.nazwa === 'Urząd Miasta Krakowa' ? 'UM Kraków' : esc(u.nazwa)}, ${esc(u.adres)}, ${esc(u.stanowisko)}). Termin ostateczny: ${WNIOSEK_DOWOD.terminOstateczny}.`
          : `Przyjdź do urzędu gminy do ${WNIOSEK_DOWOD.terminOstateczny}. Weź obecny dowód.`),
      akcja: przyciskiWizyty
    },
    { tytul: 'Produkcja dokumentu', stan: po ? 'gotowe' : 'czeka', opis: po ? 'Dowód jest wyprodukowany.' : 'Ruszy po wizycie. Trwa do 30 dni.' },
    {
      tytul: 'Gotowy do odbioru',
      stan: po ? 'gotowe' : 'czeka',
      opis: po
        ? `Twój nowy dowód jest gotowy do odbioru w UM Kraków (z kodem PUK). Zabierz stary dowód.`
        : 'Wyślemy Ci powiadomienie. Zabierz wtedy stary dowód.'
    }
  ];
}

EKRANY['dowod-sukces'] = {
  tytul: () => 'Wniosek wysłany',
  render() {
    const sprawa = Stan.dane.sprawy.find((x) => x.id === 'dowod');
    if (!sprawa) return EKRANY.brak.render();
    return `
      ${banerSukcesu({ tytul: 'Wniosek o nowy dowód wysłany', tresc: 'Nie musisz zapisywać numeru wniosku. Postęp sprawy zobaczysz tutaj i w zakładce Sprawy.' })}
      <h2 class="sekcja">Twój nowy dowód — postęp sprawy</h2>
      <div class="karta">${osCzasu(etapyDowod(sprawa))}</div>
      <button class="przycisk glowny odstep-gora" data-akcja="na-start">Wróć na ekran Start</button>`;
  }
};

DEFINICJE_SPRAW.dowod = {
  ikona: 'dowod',
  tytul: 'Nowy dowód osobisty',
  etap: () => (Stan.dane.wniosekDowod.poWizycie ? 'Gotowy do odbioru' : 'Odciski palców w urzędzie'),
  numer: WNIOSEK_DOWOD.nrWniosku,
  urzad: 'Urząd Miasta Krakowa',
  etapy: etapyDowod
};

/* ---------- plik .ics z wizytą (generowany lokalnie) ---------- */
function plikIcs(wizyta) {
  const u = urzadDowodu(wizyta.urzad);
  const [d, m, r] = wizyta.data.split('.').map(Number);
  const [g, min] = wizyta.godzina.split(':').map(Number);
  const poczatek = new Date(r, m - 1, d, g, min);
  const koniec = new Date(poczatek.getTime() + 10 * 60000);
  const utc = (t) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const tekst = (t) => t.replace(/[\\;,]/g, (c) => `\\${c}`);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prototyp konkursowy//mObywatel//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${WNIOSEK_DOWOD.nrWniosku.replace(/\//g, '-')}@prototyp.mobywatel`,
    `DTSTAMP:${utc(Czas.teraz())}`,
    `DTSTART:${utc(poczatek)}`,
    `DTEND:${utc(koniec)}`,
    `SUMMARY:${tekst('Odciski palców do nowego dowodu')}`,
    `LOCATION:${tekst(`${u.nazwa}, ${u.adres}, Kraków`)}`,
    `DESCRIPTION:${tekst(`${u.stanowisko[0].toUpperCase()}${u.stanowisko.slice(1)}. Wizyta trwa około 5 minut. Zabierz obecny dowód osobisty.`)}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${tekst('Jutro: odciski palców do nowego dowodu')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
}

AKCJE['kalendarz-dowod'] = () => {
  const w = Stan.dane.wniosekDowod.wizyta;
  if (!w) return;
  const url = URL.createObjectURL(new Blob([plikIcs(w)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `wizyta-dowod-${w.data.split('.').reverse().join('-')}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  komunikat('Pobrano plik z wizytą. Otwórz go, aby dodać wizytę do kalendarza.');
};

/* ---------- Panel pokazu: „Pokaż: po wizycie” ---------- */
KONTROLKI_POKAZU.push((osoba) => (osoba.id !== 'jan' || Stan.dane.wniosekDowod.status !== 'wyslany' ? '' : `
  <button class="przelacznik" data-akcja="demo-po-wizycie" aria-pressed="${!!Stan.dane.wniosekDowod.poWizycie}">
    <span class="przelacznik-tor" aria-hidden="true"></span>
    <span>Pokaż: po wizycie w urzędzie</span>
  </button>`));

AKCJE['demo-po-wizycie'] = () => {
  Stan.zmien((s) => { s.wniosekDowod.poWizycie = !s.wniosekDowod.poWizycie; });
  komunikat(Stan.dane.wniosekDowod.poWizycie ? 'Pokaz: dowód jest gotowy do odbioru.' : 'Pokaz: dowód czeka na odciski palców.');
};
