/* Przepływ 4: wymiana dowodu osobistego (Jan). AUDYT B2, ekrany 4.1-4.4.
   Start → wniosek (zdjęcie z kontrolą 3 kryteriów, podpis osobisty, wizyta na odciski) → potwierdzenie
   (Odbiorca / Kanał / Dane / Skutek, biometria albo PIN) → oś czasu dowodu, plik .ics z wizytą, „Zmień termin”. */

/* formularz 4.2: stan roboczy ekranu (zdjęcie, podpis, błędy) */
const FormularzDowod = {
  zdjecie: null,        // null | 'sprawdzanie' | 'dobre' | 'cien'
  podpis: true,
  bladZdjecia: '',
  proba: 0,             // numer sprawdzania zdjęcia: stary wynik po wyjściu z ekranu nie wraca
  wyczysc() { Object.assign(this, { zdjecie: null, podpis: true, bladZdjecia: '', proba: this.proba + 1 }); }
};

const dowodJana = () => OSOBY.jan.dokumenty.find((d) => d.id === 'mdowod');
const urzadDowodu = (id) => URZEDY_DOWOD.find((u) => u.id === id) || URZEDY_DOWOD[0];

const DNI_BIERNIK = ['niedzielę', 'poniedziałek', 'wtorek', 'środę', 'czwartek', 'piątek', 'sobotę'];
const DNI_SKROT = ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
const MIESIACE_SKROT = ['sty.', 'lut.', 'mar.', 'kwi.', 'maj', 'cze.', 'lip.', 'sie.', 'wrz.', 'paź.', 'lis.', 'gru.'];
const dzienTygodnia = (data) => { const [d, m, r] = data.split('.').map(Number); return new Date(r, m - 1, d).getDay(); };
const godzinaSlownie = (g) => g.replace(/^0/, '');

/* „02.12.2026” + „09:20” → „środa, 2 grudnia 2026 r., godz. 9:20”; przypadek: 'mianownik' | 'biernik' („na środę”) */
function terminSlownie({ data, godzina }, przypadek = 'mianownik') {
  const dzien = (przypadek === 'biernik' ? DNI_BIERNIK : DNI_TYGODNIA)[dzienTygodnia(data)];
  return `${dzien}, ${dataSlownie(data)}, godz. ${godzinaSlownie(godzina)}`;
}
/* „w środę, 2 grudnia 2026 r., o 9:20” („we wtorek”) */
function wTerminie({ data, godzina }) {
  const dt = dzienTygodnia(data);
  return `${dt === 2 ? 'we' : 'w'} ${DNI_BIERNIK[dt]}, ${dataSlownie(data)}, o ${godzinaSlownie(godzina)}`;
}
const terminKrotko = ({ data, godzina }) => `${data}, ${godzina}`;
/* urząd z wizyty albo wybrany przy wniosku bez rezerwacji */
const urzadWniosku = (w = Stan.dane.wniosekDowod) => urzadDowodu(w.wizyta?.urzad || w.urzad);

/* ---------- 4.1 karta na Start (wywoływana z kartyNaStart) ---------- */
function kartyStartDowod(osoba, s) {
  if (osoba.id !== 'jan') return [];
  const dowod = dowodJana();
  const w = s.wniosekDowod;
  if (w.status === 'wyslany') {
    if (w.poWizycie) {
      const u = urzadWniosku(w);
      return [{
        id: 'dowod', ton: 'ok', ikona: 'dowod', rodzaj: 'Sprawa w toku', tytul: 'Nowy dowód osobisty',
        stan: { typ: 'ok', tekst: 'Gotowy do odbioru' },
        tresc: `Odbierz go w Urzędzie Miasta Krakowa, ${esc(u.adres)}. Zabierz obecny dowód osobisty.`,
        przycisk: { tekst: 'Zobacz postęp sprawy', akcja: 'otworz-sprawe', arg: 'dowod' }
      }];
    }
    return [{
      id: 'dowod', ton: 'info', ikona: 'dowod', rodzaj: 'Sprawa w toku', tytul: 'Nowy dowód osobisty',
      stan: { typ: 'uwaga', tekst: 'Czeka na odciski palców' },
      tresc: w.wizyta
        ? `Złóż odciski palców ${wTerminie(w.wizyta)}. Urząd Miasta Krakowa, ${esc(urzadDowodu(w.wizyta.urzad).adres)}.`
        : `Złóż odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Urząd Miasta Krakowa, ${esc(urzadWniosku(w).adres)}. Bez tego wniosek wygaśnie.`,
      przycisk: { tekst: 'Zobacz postęp sprawy', akcja: 'otworz-sprawe', arg: 'dowod' }
    }];
  }
  const dni = dniOdPokazu(dowod.waznyDo);
  return [{
    id: 'dowod', ton: 'uwaga', ikona: 'zegar', rodzaj: 'Ważny termin',
    tytul: `Twój dowód osobisty wygasa za ${dniSlownie(dni)}`,
    tresc: `Dokument ${dowod.dowodOsobisty} straci ważność ${dataSlownie(dowod.waznyDo)} Wniosek złożysz tutaj w 2 minuty. Twoje dane są już wpisane.`,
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
  const przyciski = `<div class="przyciski">
      <button class="przycisk ${f.zdjecie ? 'drugi' : 'glowny'}" data-akcja="zdjecie-dowod" data-arg="aparat">${ikona('aparat')}Zrób zdjęcie</button>
      <button class="przycisk drugi" data-akcja="zdjecie-dowod" data-arg="galeria">${ikona('obraz')}Wybierz z galerii</button>
    </div>`;
  if (!f.zdjecie) {
    return `<p>Zrób nowe zdjęcie albo wybierz je z galerii. Sprawdzimy je, zanim wyślesz wniosek.</p>
      ${przyciski}
      ${bladPola('zdjecie-dowod', f.bladZdjecia)}`;
  }
  if (f.zdjecie === 'sprawdzanie') {
    return `<div class="zdjecie-wiersz">${zdjecieHtml('dobre')}<p>${ikona('zegar', 'ik-mala')}Sprawdzamy zdjęcie…</p></div>`;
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
      tresc: 'Zrób zdjęcie twarzą do okna, na jasnym tle. Wtedy urząd nie odrzuci wniosku.',
      alarm: false
    }) : `<p class="ton-ok wynik-zdjecia">${ikona('ok', 'ik-mala')}Zdjęcie spełnia wymagania.</p>`}
    ${przyciski}`;
}

EKRANY['dowod-wniosek'] = {
  tytul: () => 'Wniosek o nowy dowód',
  render() {
    const os = OSOBY.jan;
    const f = FormularzDowod;
    const w = Stan.dane.wniosekDowod;
    const u = urzadWniosku(w);
    return `
      <h1 class="tytul" tabindex="-1">Wniosek o nowy dowód</h1>
      <p class="podtytul">Dodaj zdjęcie i sprawdź termin wizyty. Wniosek jest bezpłatny. Twoje dane pobraliśmy z Rejestru PESEL.</p>

      <section class="karta karta-danych" aria-labelledby="dowod-dane">
        <h2 class="karta-tytul" id="dowod-dane"><span class="kolko">${ikona('osoba')}</span>Twoje dane</h2>
        ${listaDanych([['Imię i nazwisko', `${os.imie} ${os.nazwisko}`], ['PESEL', os.pesel], ['Data urodzenia', os.dataUrodzenia], ['Miejsce urodzenia', os.miejsceUrodzenia]])}
        <p class="zrodlo">${ikona('rejestr', 'ik-mala')}Dane z Rejestru PESEL</p>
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
          <span class="kafelek-tresc"><b>Chcę bezpłatny podpis osobisty w dowodzie.</b> <span>Podpiszesz nim elektronicznie pisma do urzędów.</span></span>
        </label>
      </section>

      <section class="karta karta-danych krok" aria-labelledby="krok-wizyta">
        <h2 class="karta-tytul" id="krok-wizyta"><span class="kolko numer">3</span>Wizyta na odciski palców</h2>
        <p>Złóż odciski palców w urzędzie do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Zajmie to około 5 minut.</p>
        ${w.wizyta ? `<div class="wizyta">
            <span class="kolko">${ikona('kalendarz')}</span>
            <div><p class="wizyta-termin">${terminSlownie(w.wizyta)}</p><p>${esc(u.nazwa)}, ${esc(u.adres)}</p></div>
          </div>` : `<div class="wizyta"><span class="kolko">${ikona('kalendarz')}</span>
            <div><p class="wizyta-termin">Bez rezerwacji</p><p>${esc(u.nazwa)}, ${esc(u.adres)}. Przyjdź na odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}</p></div></div>`}
        <button class="przycisk drugi" data-akcja="zmien-termin-dowod">${ikona('kalendarz')}${w.wizyta ? 'Zmień urząd lub termin' : 'Zarezerwuj termin'}</button>
      </section>

      <button class="przycisk glowny odstep-gora" data-akcja="do-potwierdzenia-dowod">Przejdź do potwierdzenia</button>`;
  }
};

/* zdjęcie z aparatu jest dobre; stare zdjęcie z galerii ma cień na twarzy (pokazowy stan błędu) */
AKCJE['zdjecie-dowod'] = (zrodlo) => {
  const f = FormularzDowod;
  const proba = ++f.proba;
  f.zdjecie = 'sprawdzanie';
  f.bladZdjecia = '';
  App.render();
  $('#zdjecie-dowod')?.focus({ preventScroll: true });   /* przyciski znikają na czas sprawdzania: fokus zostaje w sekcji */
  oglos('Sprawdzamy zdjęcie.');
  setTimeout(() => {
    /* wynik tylko dla tego samego sprawdzania, osoby i ekranu */
    if (proba !== f.proba || Stan.dane.osoba !== 'jan' || Nav.biezacy().ekran !== 'dowod-wniosek') return;
    f.zdjecie = zrodlo === 'galeria' ? 'cien' : 'dobre';
    App.render();
    const przycisk = $(`[data-akcja="zdjecie-dowod"][data-arg="${zrodlo === 'galeria' ? 'aparat' : zrodlo}"]`);
    przycisk?.focus({ preventScroll: true });
    oglos(f.zdjecie === 'cien'
      ? 'Na zdjęciu widać cień na twarzy. Zrób nowe zdjęcie.'
      : 'Zdjęcie spełnia wymagania: twarz na wprost, jasne tło, dobra ostrość.');
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 700);
};

/* pole wyboru zmienia tylko stan formularza: bez ponownego renderowania (komunikaty nie są ogłaszane od nowa) */
AKCJE['podpis-dowod'] = (arg, el) => { FormularzDowod.podpis = el.checked; };

AKCJE['zmien-termin-dowod'] = () => {
  wybranyUrzad = null;   /* porzucony wcześniej wybór nie wraca */
  wybranyDzien = null;
  Nav.idz('dowod-termin');
};

AKCJE['do-potwierdzenia-dowod'] = () => {
  const f = FormularzDowod;
  if (f.zdjecie === 'sprawdzanie') { komunikat('Poczekaj chwilę, sprawdzamy zdjęcie.'); return; }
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
    const urzadId = wybranyUrzad || w.wizyta?.urzad || w.urzad || 'powstania';
    const terminy = WOLNE_TERMINY[urzadId];
    const dzien = terminy.find((t) => t.data === wybranyDzien) || terminy.find((t) => t.data === w.wizyta?.data) || terminy[0];
    const wysylany = w.status === 'wyslany';
    return `
      <h1 class="tytul" tabindex="-1">Zmień urząd lub termin</h1>
      <p class="podtytul">Wybierz termin wizyty do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Wizyta trwa około 5 minut.</p>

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
          const [d, m] = t.data.split('.').map(Number);
          const dt = DNI_TYGODNIA[dzienTygodnia(t.data)];
          /* nazwa dostępna zaczyna się od widocznego skrótu (WCAG 2.5.3), potem pełna data */
          return `<button class="dzien" aria-pressed="${t.data === dzien.data}" data-akcja="wybierz-dzien-dowod" data-arg="${t.data}" aria-label="${DNI_SKROT[dzienTygodnia(t.data)]} ${d} ${MIESIACE_SKROT[m - 1]}: ${dt}, ${dataSlownie(t.data)}, ${t.godziny.length ? odmiana(t.godziny.length, 'wolny termin', 'wolne terminy', 'wolnych terminów') : 'brak wolnych terminów'}">
            <span aria-hidden="true">${DNI_SKROT[dzienTygodnia(t.data)]}</span><b aria-hidden="true">${d}</b><span aria-hidden="true">${MIESIACE_SKROT[m - 1]}</span>
            <small aria-hidden="true">${t.godziny.length ? odmiana(t.godziny.length, 'termin', 'terminy', 'terminów') : 'brak'}</small>
          </button>`;
        }).join('')}
      </div>

      <h2 class="sekcja">Godzina</h2>
      ${dzien.godziny.length ? `<div class="godziny">
        ${dzien.godziny.map((g) => {
          const biezaca = w.wizyta && w.wizyta.urzad === urzadId && w.wizyta.data === dzien.data && w.wizyta.godzina === g;
          return `<button class="przycisk ${biezaca ? 'glowny' : 'drugi'}" data-akcja="zapisz-termin-dowod" data-arg="${urzadId}|${dzien.data}|${g}"${biezaca ? ' aria-current="true"' : ''}
            aria-label="${godzinaSlownie(g)}, ${esc(terminSlownie({ data: dzien.data, godzina: g }).replace(/, godz\. .*$/, ''))}${biezaca ? ', wybrany termin' : ''}">${godzinaSlownie(g)}</button>`;
        }).join('')}
      </div>` : stanPusty({
        ikona: 'kalendarz',
        tytul: 'Brak wolnych godzin online w tym dniu.',
        tresc: wysylany
          ? `Wybierz inny dzień. Masz czas do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}`
          : `Wybierz inny dzień albo przyjdź bez rezerwacji. Masz czas do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}`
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
  Stan.zmien((s) => {
    s.wniosekDowod.wizyta = { urzad, data, godzina };
    if (zmiana) s.wniosekDowod.zmianyTerminu = (s.wniosekDowod.zmianyTerminu || 0) + 1;
  });
  wybranyUrzad = null;
  wybranyDzien = null;
  Nav.wstecz();
  komunikat(zmiana
    ? `Zmieniliśmy termin wizyty na ${terminSlownie({ data, godzina }, 'biernik')}.`
    : `Wybrany termin: ${terminSlownie({ data, godzina })}.`);
};

AKCJE['bez-rezerwacji-dowod'] = () => {
  const urzad = wybranyUrzad || Stan.dane.wniosekDowod.wizyta?.urzad || Stan.dane.wniosekDowod.urzad || 'powstania';
  Stan.zmien((s) => { s.wniosekDowod.wizyta = null; s.wniosekDowod.urzad = urzad; });
  wybranyUrzad = null;
  wybranyDzien = null;
  Nav.wstecz();
  komunikat(`Wyślesz wniosek bez rezerwacji. Przyjdź na odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}`);
};

/* ---------- 4.3 podsumowanie i podpis ---------- */
EKRANY['dowod-potwierdz'] = {
  tytul: () => 'Potwierdź wniosek o nowy dowód',
  render() {
    const w = Stan.dane.wniosekDowod;
    const u = urzadWniosku(w);
    return `
      <h1 class="tytul" tabindex="-1">Potwierdź wniosek o nowy dowód</h1>
      <p class="podtytul">Wyślesz wniosek do Urzędu Miasta Krakowa. Sprawdź, jakie dane przekażemy.</p>
      <div class="karta">${listaDanych([
        ['Urząd', `${u.nazwa}, ${u.adres}`],
        ['Koszt', '0 zł'],
        ['Podpis osobisty', FormularzDowod.podpis ? 'Tak' : 'Nie'],
        ['Wizyta na odciski', w.wizyta ? terminKrotko(w.wizyta) : 'Bez rezerwacji']
      ])}</div>

      <div class="uwaga-blok odstep-gora" role="note">
        <span class="kolko" aria-hidden="true">${ikona('uwaga')}</span>
        <p>Złóż odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Bez tego urząd nie zrobi dowodu, a wniosek wygaśnie.</p>
      </div>

      <h2 class="sekcja">Co wyślesz</h2>
      ${potwierdzenie({
        odbiorca: `${esc(u.nazwa)}, Wydział Spraw Administracyjnych`,
        kanal: 'Prosto z aplikacji do Rejestru Dowodów Osobistych. Połączenie jest szyfrowane.',
        dane: ['Twoje imię, nazwisko, PESEL, data i miejsce urodzenia', 'Zdjęcie do dowodu', `Podpis osobisty: ${FormularzDowod.podpis ? 'tak' : 'nie'}`,
          w.wizyta ? `Termin wizyty: ${terminKrotko(w.wizyta)}` : 'Wizyta bez rezerwacji'],
        skutek: `Urząd przyjmie wniosek. Nowy dowód zrobi po Twojej wizycie na odciski palców. Obecny dowód jest ważny do ${dataSlownie(dowodJana().waznyDo)} albo do odbioru nowego.`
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
      s.wniosekDowod.urzad = urzadWniosku(s.wniosekDowod).id;
      s.sprawy = s.sprawy.filter((x) => x.id !== 'dowod');
      s.sprawy.unshift({ id: 'dowod', osoba: 'jan', wyslano });
    });
    FormularzDowod.wyczysc();
    Nav.poWyslaniu('dowod-sukces');
    oglos('Wniosek o nowy dowód wysłany do Urzędu Miasta Krakowa.');
  };
  if (sposob === 'pin') Weryfikacja.pin({ przycisk: 'Potwierdź kodem PIN i wyślij', poSukcesie: poPotwierdzeniu });
  else Weryfikacja.biometria(poPotwierdzeniu);
};

/* ---------- 4.4 oś czasu dowodu ---------- */
function etapyDowod(sprawa) {
  const w = Stan.dane.wniosekDowod;
  const u = urzadWniosku(w);
  const po = w.poWizycie;
  const jan = OSOBY.jan;
  const przyciskiWizyty = po ? '' : `<div class="przyciski odstep-gora-maly">
      ${w.wizyta ? `<button class="przycisk drugi" data-akcja="kalendarz-dowod">${ikona('pobierz')}Dodaj wizytę do kalendarza</button>` : ''}
      <button class="przycisk drugi" data-akcja="zmien-termin-dowod">${ikona('kalendarz')}${w.wizyta ? 'Zmień termin' : 'Zarezerwuj termin'}</button>
    </div>`;
  return [
    { tytul: 'Wniosek wysłany', stan: 'gotowe', opis: esc(sprawa.wyslano) },
    {
      tytul: po ? 'Odciski palców złożone' : 'Złóż odciski palców w urzędzie',
      stan: po ? 'gotowe' : 'trwa',
      opis: po
        ? `${rodz(jan, 'Złożyłaś', 'Złożyłeś')} odciski palców${w.wizyta ? ` ${dataSlownie(w.wizyta.data)}` : ''}.`.replace(' r..', ' r.')
        : (w.wizyta
          ? `Twoja wizyta: <b>${terminSlownie(w.wizyta)}</b>. ${esc(u.nazwa)}, ${esc(u.adres)}, ${esc(u.stanowisko)}. Termin ostateczny: ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)}`
          : `Złóż odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} ${esc(u.nazwa)}, ${esc(u.adres)}. Zabierz obecny dowód osobisty.`),
      akcja: przyciskiWizyty
    },
    { tytul: 'Produkcja dokumentu', stan: po ? 'gotowe' : 'czeka', opis: po ? 'Urząd ma już Twój nowy dowód.' : 'Ruszy po wizycie. Trwa do 30 dni.' },
    {
      tytul: 'Gotowy do odbioru',
      stan: po ? 'gotowe' : 'czeka',
      opis: po
        ? `Odbierz go w Urzędzie Miasta Krakowa, ${esc(u.adres)}. Zabierz obecny dowód osobisty. Przy odbiorze dostaniesz kod PUK i ustawisz kody PIN.`
        : 'Gdy dowód będzie gotowy, wyślemy Ci powiadomienie. Na odbiór zabierz obecny dowód osobisty.'
    }
  ];
}

EKRANY['dowod-sukces'] = {
  tytul: () => 'Wniosek o nowy dowód wysłany',
  render() {
    const sprawa = Stan.dane.sprawy.find((x) => x.id === 'dowod');
    if (!sprawa) return EKRANY.brak.render();
    return `
      ${banerSukcesu({ tytul: 'Wniosek o nowy dowód wysłany', tresc: `Teraz złóż odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Numer sprawy: ${WNIOSEK_DOWOD.nrWniosku}. Nie musisz go zapisywać. Sprawa jest na Twojej liście w zakładce Sprawy.` })}
      <h2 class="sekcja">Postęp sprawy: nowy dowód osobisty</h2>
      <div class="karta">${osCzasu(etapyDowod(sprawa))}</div>
      <button class="przycisk glowny odstep-gora" data-akcja="na-start">Wróć na ekran Start</button>`;
  }
};

DEFINICJE_SPRAW.dowod = {
  ikona: 'dowod',
  tytul: 'Nowy dowód osobisty',
  etap: () => (Stan.dane.wniosekDowod.poWizycie ? 'Gotowy do odbioru' : 'Czeka na odciski palców'),
  numer: WNIOSEK_DOWOD.nrWniosku,
  urzad: 'Urząd Miasta Krakowa',
  etapy: etapyDowod
};

/* ---------- plik .ics z wizytą (generowany lokalnie) ---------- */
AKCJE['kalendarz-dowod'] = () => {
  const w = Stan.dane.wniosekDowod;
  if (!w.wizyta) return;
  const u = urzadDowodu(w.wizyta.urzad);
  pobierzKalendarz({
    plik: `wizyta-dowod-${w.wizyta.data.split('.').reverse().join('-')}.ics`,
    uid: `${WNIOSEK_DOWOD.nrWniosku.replace(/\//g, '-')}@prototyp.mobywatel`,
    sekwencja: w.zmianyTerminu || 0,
    data: w.wizyta.data, godzina: w.wizyta.godzina, minuty: 10,
    tytul: 'Odciski palców do nowego dowodu',
    miejsce: `${u.nazwa}, ${u.adres}, Kraków`,
    opis: `Złóż odciski palców do wniosku o nowy dowód osobisty. ${u.stanowisko[0].toUpperCase()}${u.stanowisko.slice(1)}. Wizyta trwa około 5 minut. Zabierz obecny dowód osobisty.`,
    przypomnienie: 'Jutro: odciski palców do nowego dowodu'
  });
  komunikat('Plik z wizytą jest w Pobranych. Otwórz go, aby dodać wizytę do kalendarza.');
};

/* ---------- Panel pokazu: „Pokaż: po wizycie” ---------- */
KONTROLKI_POKAZU.push((osoba) => (osoba.id !== 'jan' || Stan.dane.wniosekDowod.status !== 'wyslany' ? '' : `
  <button class="przelacznik" data-akcja="demo-po-wizycie" aria-pressed="${!!Stan.dane.wniosekDowod.poWizycie}">
    <span class="przelacznik-tor" aria-hidden="true"></span>
    <span>Pokaż: po wizycie w urzędzie</span>
  </button>`));

AKCJE['demo-po-wizycie'] = () => {
  Stan.zmien((s) => { s.wniosekDowod.poWizycie = !s.wniosekDowod.poWizycie; });
  komunikatPokazu(Stan.dane.wniosekDowod.poWizycie ? 'Pokaz: dowód jest gotowy do odbioru.' : 'Pokaz: dowód czeka na odciski palców.');
};
