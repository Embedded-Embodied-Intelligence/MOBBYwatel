/* Przepływ 1: proaktywne 800+ (Marta). AUDYT B2, ekrany 1.1-1.4.
   Start → „Sprawdź dane do 800+” (dane z rejestrów tylko do odczytu, konto do zmiany, oświadczenie)
   → „Potwierdź wysłanie wniosku” (Odbiorca / Kanał / Dane / Skutek, biometria albo PIN) → sukces z osią czasu. */

const ZUS_NAZWA = 'Zakład Ubezpieczeń Społecznych (ZUS)';

/* formularz 1.2: stan roboczy ekranu (nie trafia do zapisu, przetrwa ponowne renderowanie) */
const Formularz800 = {
  oswiadczenie: false,
  edycjaKonta: false,
  wpisaneKonto: '',
  bladKonta: '',
  bladOswiadczenia: '',
  bladWysylki: false,
  wyczysc() {
    Object.assign(this, { oswiadczenie: false, edycjaKonta: false, wpisaneKonto: '', bladKonta: '', bladOswiadczenia: '', bladWysylki: false });
  }
};

const konto800 = () => Stan.dane.konto800 || OSOBY.marta.konto.iban;
const bankKonta = (iban) => (iban === OSOBY.marta.konto.iban ? OSOBY.marta.konto.bank : '');

/* ---------- 1.1 karty na Start (dopisywane do kartyNaStart w start.js) ---------- */
function kartyStart800(osoba, s) {
  if (osoba.id !== 'marta') return [];
  const sw = SWIADCZENIE_800;
  if (s.wniosek800 === 'wyslany') {
    const sprawa = s.sprawy.find((x) => x.id === '800plus');
    return [{
      id: '800plus', ton: 'info', ikona: 'swiadczenie', rodzaj: 'Sprawa w toku',
      tytul: '800+ dla Zofii',
      stan: { typ: 'info', tekst: 'ZUS sprawdza wniosek' },
      tresc: `Wysłałaś wniosek ${sprawa ? `${dataKrotko(sprawa.wyslano.split(', ')[0])} o ${esc(sprawa.wyslano.split(', ')[1])}` : ''}. Zwykle trwa to kilka dni. ZUS planuje pierwszy przelew, ${kwota(sw.pierwszaWyplata)}, do ${dataSlownie(sw.planowanyPrzelew)}`,
      przycisk: { tekst: 'Zobacz postęp sprawy', akcja: 'otworz-sprawe', arg: '800plus' }
    }];
  }
  if ((s.ukryteKarty.marta || []).includes('800plus')) return [];
  const dni = dniOdPokazu(sw.terminWyrownania);
  return [{
    id: '800plus', ton: 'info', ikona: 'swiadczenie', rodzaj: 'Nowe świadczenie',
    tytul: '800+ dla Zofii: gotowe do wysłania',
    nazwa: '800+ dla Zofii',
    tresc: `Urząd Stanu Cywilnego nadał Zofii numer PESEL. Zakład Ubezpieczeń Społecznych (ZUS) może wypłacać Ci 800 zł miesięcznie. Potwierdź wniosek do ${dataSlownie(sw.terminWyrownania)}, aby dostać wyrównanie od dnia narodzin.`,
    licznik: `${zostalo(dni)} · do ${sw.terminWyrownania}`,
    przycisk: { tekst: 'Sprawdź i potwierdź', akcja: 'start-800' },
    link: { tekst: 'Nie chcę składać wniosku teraz', akcja: 'ukryj-800' }
  }];
}

/* ukryte karty: krótka informacja na Start z przyciskiem przywrócenia */
function ukryteNaStart(osoba, s) {
  if (osoba.id !== 'marta' || s.wniosek800 === 'wyslany' || !(s.ukryteKarty.marta || []).includes('800plus')) return '';
  return `<div class="karta ukryte-sprawy">
    <span class="kolko">${ikona('oko')}</span>
    <p>Ukryłaś sprawę <b>800+ dla Zofii</b>. Wyślij wniosek do ${dataSlownie(SWIADCZENIE_800.terminWyrownania)}, aby dostać wyrównanie.</p>
    <button class="przycisk drugi" data-akcja="przywroc-800">Pokaż sprawę znowu</button>
  </div>`;
}

AKCJE['start-800'] = () => {
  Formularz800.wyczysc();
  Nav.idz('800-wniosek', {}, { zakladka: 'start' });
};

AKCJE['ukryj-800'] = () => Arkusz.otworz({
  tytul: 'Ukryć sprawę 800+?',
  tresc: () => `
    <p>Wniosek możesz złożyć później, do ${dataSlownie(SWIADCZENIE_800.terminWyrownania)} Po tym terminie nie dostaniesz wyrównania od dnia narodzin Zofii.</p>
    <p>Ukrytą sprawę pokażesz znowu na ekranie Start.</p>
    <div class="przyciski">
      <button class="przycisk glowny" data-akcja="ukryj-800-tak">Ukryj sprawę</button>
      <button class="przycisk drugi" data-akcja="zamknij-arkusz">Zostaw sprawę</button>
    </div>`
});

AKCJE['ukryj-800-tak'] = () => {
  Arkusz.zamknij();
  Stan.zmien((s) => { s.ukryteKarty.marta = [...new Set([...(s.ukryteKarty.marta || []), '800plus'])]; });
  $('[data-akcja="przywroc-800"]')?.focus({ preventScroll: true });
  komunikat('Ukryliśmy sprawę 800+ dla Zofii. Pokażesz ją znowu na ekranie Start.');
};

AKCJE['przywroc-800'] = () => {
  Stan.zmien((s) => { s.ukryteKarty.marta = (s.ukryteKarty.marta || []).filter((k) => k !== '800plus'); });
  $('[data-akcja="start-800"]')?.focus({ preventScroll: true });
  komunikat('Sprawa 800+ dla Zofii jest znowu na ekranie Start.');
};

/* ---------- 1.2 gotowy wniosek ---------- */
function kartaDanych({ ikona: ik, tytul, wiersze, zrodlo, klucz }) {
  return `<section class="karta karta-danych" aria-labelledby="dane-${klucz}">
    <h2 class="karta-tytul" id="dane-${klucz}"><span class="kolko">${ikona(ik)}</span>${tytul}</h2>
    ${listaDanych(wiersze)}
    <p class="zrodlo">${ikona('rejestr', 'ik-mala')}${zrodlo}</p>
    <button class="link" data-akcja="zglos-blad-danych" data-arg="${klucz}" aria-describedby="dane-${klucz}">Zgłoś błąd w danych</button>
  </section>`;
}

EKRANY['800-wniosek'] = {
  tytul: () => 'Sprawdź dane do 800+',
  render() {
    const os = OSOBY.marta;
    const z = os.dziecko;
    const sw = SWIADCZENIE_800;
    const f = Formularz800;
    const iban = konto800();
    const bank = bankKonta(iban);

    const konto = f.edycjaKonta ? `
      <form class="edycja-konta" data-formularz="zapisz-konto-800" novalidate>
        <label class="etykieta" for="konto-800">Nowy numer konta</label>
        <p class="podpowiedz" id="konto-800-podpowiedz">Wpisz 26 cyfr. Konto musi należeć do Ciebie.</p>
        <input class="pole liczby" id="konto-800" inputmode="numeric" autocomplete="off" spellcheck="false" value="${esc(f.wpisaneKonto)}"
          aria-describedby="konto-800-podpowiedz${f.bladKonta ? ' konto-800-blad' : ''}"${f.bladKonta ? ' aria-invalid="true"' : ''}>
        ${bladPola('konto-800', f.bladKonta)}
        <div class="przyciski-rzad odstep-gora">
          <button class="przycisk glowny" type="submit">Zapisz konto</button>
          <button class="przycisk drugi" type="button" data-akcja="anuluj-konto-800">Anuluj</button>
        </div>
      </form>` : `
      <div class="konto">
        <p class="konto-numer liczby">${esc(ibanMaska(iban))}</p>
        ${bank ? `<p class="drugorzedny-tekst">${esc(bank)}</p>` : ''}
      </div>
      <button class="przycisk drugi" data-akcja="zmien-konto-800">Zmień konto</button>`;

    return `
      <h1 class="tytul" tabindex="-1">Sprawdź dane do 800+</h1>
      <p class="podtytul">Wpisaliśmy za Ciebie dane z rejestrów. Sprawdź je i numer konta, a potem potwierdź wniosek.</p>

      ${kartaDanych({ ikona: 'dziecko', tytul: 'Dziecko', klucz: 'dziecko', zrodlo: 'Dane z Urzędu Stanu Cywilnego',
        wiersze: [['Imię i nazwisko', `${z.imie} ${z.nazwisko}`], ['PESEL', z.pesel], ['Data urodzenia', z.dataUrodzenia]] })}

      ${kartaDanych({ ikona: 'osoba', tytul: 'Rodzic (Ty)', klucz: 'rodzic', zrodlo: 'Dane z Rejestru PESEL',
        wiersze: [['Imię i nazwisko', `${os.imie} ${os.nazwisko}`], ['PESEL', os.pesel]] })}

      <section class="karta karta-danych wyplata" aria-labelledby="dane-wyplata">
        <h2 class="karta-tytul" id="dane-wyplata"><span class="kolko">${ikona('swiadczenie')}</span>Ile dostaniesz</h2>
        <p class="kwota-duza liczby">${kwota(sw.pierwszaWyplata)}</p>
        <p>Pierwsza wypłata za listopad 2026 r., liczona od dnia narodzin Zofii.</p>
        <p>Potem ${kwota(sw.kwota)} co miesiąc do ${dataSlownie(sw.okresDo)}</p>
        <p class="drugorzedny-tekst">Zakład Ubezpieczeń Społecznych (ZUS) planuje pierwszy przelew do ${dataSlownie(sw.planowanyPrzelew)}</p>
      </section>

      <section class="karta karta-danych" aria-labelledby="dane-konto">
        <h2 class="karta-tytul" id="dane-konto"><span class="kolko">${ikona('karta')}</span>Konto do wypłat</h2>
        ${konto}
      </section>

      <h2 class="sekcja">Oświadczenie</h2>
      <label class="kafelek-wyboru${f.bladOswiadczenia ? ' z-bledem' : ''}">
        <input type="checkbox" id="oswiadczenie-800" data-akcja="oswiadczenie-800"${f.oswiadczenie ? ' checked' : ''}${atrybutyBledu('oswiadczenie-800', f.bladOswiadczenia)}>
        <span class="pole-wyboru" aria-hidden="true">${ikona('ptaszek')}</span>
        <span>Zofia mieszka ze mną i pozostaje na moim utrzymaniu.</span>
      </label>
      ${bladPola('oswiadczenie-800', f.bladOswiadczenia)}

      <button class="przycisk glowny odstep-gora" data-akcja="do-potwierdzenia-800">Przejdź do potwierdzenia</button>`;
  },
  po(korzen) {
    /* wpisywany numer konta przetrwa ponowne renderowanie */
    $('#konto-800', korzen)?.addEventListener('input', (e) => { Formularz800.wpisaneKonto = e.target.value; });
  }
};

AKCJE['zglos-blad-danych'] = (klucz) => {
  const dziecko = klucz === 'dziecko';
  Arkusz.otworz({
    tytul: 'Dane się nie zgadzają?',
    tresc: () => `
      <p>${dziecko
        ? 'Dane Zofii pochodzą z aktu urodzenia. Poproś o poprawkę w Urzędzie Stanu Cywilnego w Warszawie.'
        : 'Twoje dane pochodzą z Rejestru PESEL. Poproś o poprawkę w urzędzie gminy, w której mieszkasz.'}</p>
      <p>Po poprawce dane zmienią się tu same. Wtedy wyślij wniosek o 800+. Zrób to do ${dataSlownie(SWIADCZENIE_800.terminWyrownania)}, aby dostać wyrównanie.</p>
      <div class="przyciski">
        <button class="przycisk glowny" data-akcja="zamknij-arkusz">Rozumiem</button>
      </div>`
  });
};

AKCJE['oswiadczenie-800'] = (arg, el) => {
  Formularz800.oswiadczenie = el.checked;
  if (el.checked) Formularz800.bladOswiadczenia = '';
  App.render();
};

AKCJE['zmien-konto-800'] = () => {
  Object.assign(Formularz800, { edycjaKonta: true, wpisaneKonto: '', bladKonta: '' });
  App.render();
  $('#konto-800')?.focus();
};

AKCJE['anuluj-konto-800'] = () => {
  Object.assign(Formularz800, { edycjaKonta: false, wpisaneKonto: '', bladKonta: '' });
  App.render();
  $('[data-akcja="zmien-konto-800"]')?.focus();
};

AKCJE['zapisz-konto-800'] = (arg, form) => {
  Formularz800.wpisaneKonto = form.querySelector('input').value;
  const wynik = sprawdzIban(Formularz800.wpisaneKonto);
  if (wynik.blad) {
    Formularz800.bladKonta = wynik.blad;
    App.render();
    $('#konto-800')?.focus();
    return;
  }
  Object.assign(Formularz800, { edycjaKonta: false, wpisaneKonto: '', bladKonta: '' });
  Stan.zmien((s) => { s.konto800 = wynik.iban; });
  $('[data-akcja="zmien-konto-800"]')?.focus();
  komunikat(`Zapisaliśmy konto ${ibanMaska(wynik.iban)}.`);
};

/* wszystkie błędy naraz; fokus na pierwszym polu z błędem */
AKCJE['do-potwierdzenia-800'] = () => {
  const f = Formularz800;
  if (f.edycjaKonta) f.bladKonta = f.bladKonta || 'Zapisz nowy numer konta albo wybierz „Anuluj”.';
  if (!f.oswiadczenie) f.bladOswiadczenia = 'Zaznacz potwierdzenie opieki nad dzieckiem, aby wysłać wniosek.';
  if (f.edycjaKonta || !f.oswiadczenie) {
    App.render();
    $(f.edycjaKonta ? '#konto-800' : '#oswiadczenie-800')?.focus();
    return;
  }
  f.bladWysylki = false;
  Nav.idz('800-potwierdz');
};

/* ---------- 1.3 podsumowanie i biometria ---------- */
EKRANY['800-potwierdz'] = {
  tytul: () => 'Potwierdź wysłanie wniosku',
  render() {
    const sw = SWIADCZENIE_800;
    const blad = Formularz800.bladWysylki ? bladBlok({
      tytul: 'System ZUS chwilowo nie odpowiada.',
      tresc: 'Twoje dane zostają na tym ekranie. Spróbuj ponownie za chwilę.',
      alarm: false
    }) : '';
    return `
      <h1 class="tytul" tabindex="-1">Potwierdź wysłanie wniosku</h1>
      <p class="podtytul">Wyślesz wniosek o 800+ do Zakładu Ubezpieczeń Społecznych (ZUS). Sprawdź, jakie dane przekażemy.</p>
      ${blad}
      <h2 class="sekcja">Co wyślesz</h2>
      ${potwierdzenie({
        odbiorca: ZUS_NAZWA,
        kanal: 'Prosto z aplikacji do systemu ZUS. Połączenie jest szyfrowane.',
        dane: [
          `Twoje imię, nazwisko i PESEL`,
          `Imię, nazwisko i PESEL Zofii`,
          `Numer konta z końcówką <span class="liczby">${esc(konto800().slice(-4))}</span>`,
          'Oświadczenie: Zofia mieszka z Tobą i jest na Twoim utrzymaniu'
        ],
        skutek: `ZUS sprawdzi wniosek i zdecyduje o 800+ na Zofię. Gdy ZUS przyzna świadczenie, dostaniesz ${kwota(sw.pierwszaWyplata)} za listopad. Potem ${kwota(sw.kwota)} co miesiąc.`
      })}
      <div class="przyciski odstep-gora">
        <button class="przycisk glowny" data-akcja="wyslij-800" data-arg="biometria">${ikona('faceid')}${Formularz800.bladWysylki ? 'Spróbuj ponownie' : 'Potwierdź biometrią i wyślij'}</button>
        <button class="przycisk drugi" data-akcja="wyslij-800" data-arg="pin">Użyj kodu PIN</button>
      </div>`;
  }
};

AKCJE['wyslij-800'] = (sposob) => {
  const poPotwierdzeniu = () => {
    if (Stan.dane.demo.bladZus) {
      /* stan błędu z Panelu pokazu: jednorazowy, następna próba się uda */
      Formularz800.bladWysylki = true;
      oglos('System ZUS chwilowo nie odpowiada. Twoje dane zostają na tym ekranie. Spróbuj ponownie za chwilę.');
      Stan.zmien((s) => { s.demo.bladZus = false; });
      App.render({ fokus: 'tytul' });
      $('.blad-blok')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const wyslano = Czas.dataGodzina();
    Stan.zmien((s) => {
      s.wniosek800 = 'wyslany';
      s.sprawy = s.sprawy.filter((x) => x.id !== '800plus');
      s.sprawy.unshift({ id: '800plus', osoba: 'marta', wyslano });
    });
    Formularz800.wyczysc();
    Nav.poWyslaniu('800-sukces');
    oglos('Wniosek o 800+ wysłany do ZUS.');
  };
  if (sposob === 'pin') Weryfikacja.pin({ przycisk: 'Potwierdź kodem PIN i wyślij', poSukcesie: poPotwierdzeniu });
  else Weryfikacja.biometria(poPotwierdzeniu);
};

/* ---------- 1.4 sukces + oś czasu ---------- */
function etapy800(sprawa) {
  const sw = SWIADCZENIE_800;
  return [
    { tytul: 'Wniosek wysłany', stan: 'gotowe', opis: esc(sprawa.wyslano) },
    { tytul: 'ZUS sprawdza wniosek', stan: 'trwa', opis: 'Zwykle kilka dni. ZUS ma na to do 2 miesięcy.' },
    { tytul: 'Informacja o przyznaniu', stan: 'czeka', opis: 'Wyślemy Ci powiadomienie w aplikacji.' },
    { tytul: `Pierwszy przelew, ${kwota(sw.pierwszaWyplata)}`, stan: 'czeka', opis: `ZUS planuje przelew do ${dataSlownie(sw.planowanyPrzelew)}` }
  ];
}

EKRANY['800-sukces'] = {
  tytul: () => 'Wniosek o 800+ wysłany',
  render() {
    const sprawa = Stan.dane.sprawy.find((x) => x.id === '800plus');
    if (!sprawa) return EKRANY.brak.render();
    return `
      ${banerSukcesu({
        tytul: 'Wniosek o 800+ wysłany do ZUS',
        tresc: `Numer sprawy: <span class="liczby">${SWIADCZENIE_800.nrSprawy}</span>. Nie musisz go zapisywać. Sprawa jest na Twojej liście w zakładce Sprawy.`
      })}
      <h2 class="sekcja">Co dalej</h2>
      <div class="karta">${osCzasu(etapy800(sprawa))}</div>
      <button class="przycisk glowny odstep-gora" data-akcja="na-start">Wróć na ekran Start</button>`;
  }
};

AKCJE['na-start'] = () => Nav.doPoczatku('start');

/* sprawa w zakładce Sprawy */
DEFINICJE_SPRAW['800plus'] = {
  ikona: 'swiadczenie',
  tytul: '800+ dla Zofii',
  etap: () => 'ZUS sprawdza wniosek',
  numer: SWIADCZENIE_800.nrSprawy,
  urzad: ZUS_NAZWA,
  etapy: etapy800
};

/* ---------- Panel pokazu: stan błędu wysyłki ---------- */
KONTROLKI_POKAZU.push((osoba) => (osoba.id !== 'marta' || Stan.dane.wniosek800 === 'wyslany' ? '' : `
  <button class="przelacznik" data-akcja="demo-blad-zus" aria-pressed="${!!Stan.dane.demo.bladZus}">
    <span class="przelacznik-tor" aria-hidden="true"></span>
    <span>Następna wysyłka do ZUS się nie uda</span>
  </button>`));

AKCJE['demo-blad-zus'] = () => {
  Stan.zmien((s) => { s.demo.bladZus = !s.demo.bladZus; });
  komunikatPokazu(Stan.dane.demo.bladZus ? 'Pokaz: następna wysyłka do ZUS się nie uda.' : 'Pokaz: wysyłka do ZUS zadziała normalnie.');
};
