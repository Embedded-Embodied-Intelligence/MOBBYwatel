/* Przepływ 2: „Pomagam mamie” (Halina → Ewa). AUDYT B2, ekrany 2.1–2.4.
   Halina: wybór osoby (kod albo PESEL) → zakres i czas → potwierdzenie (biometria/PIN) → aktywne upoważnienie, dziennik, cofnięcie.
   Ewa: „Działaj w imieniu mamy” → baner kontekstu, e-recepta z kodem QR, pismo i wyjaśnienie; każda czynność trafia do dziennika Haliny. */

const OKRESY_UPOWAZNIENIA = [
  { id: '6', nazwa: '6 miesięcy', do: '31.05.2027' },
  { id: '12', nazwa: '12 miesięcy', do: UPOWAZNIENIE.waznyDo },
  { id: 'data', nazwa: 'Do wybranej daty' }
];

/* stan roboczy formularzy 2.1–2.2 (nie trafia do zapisu) */
const FormularzUpow = {
  osoba: null,          // 'ewa' po zeskanowaniu kodu albo poprawnym wpisaniu danych
  imie: '', pesel: '', bladImienia: '', bladPeselu: '',
  zakres: UPOWAZNIENIE.zakresy.map((z) => z.id),
  okres: '12', data: '', bladZakresu: '', bladDaty: '',
  wyczysc() {
    Object.assign(this, { osoba: null, imie: '', pesel: '', bladImienia: '', bladPeselu: '',
      zakres: UPOWAZNIENIE.zakresy.map((z) => z.id), okres: '12', data: '', bladZakresu: '', bladDaty: '' });
  }
};

const upow = () => Stan.dane.upowaznienie;
const upowAktywne = () => upow()?.status === 'aktywne';
const wImieniu = () => (Stan.dane.dzialamWImieniu && upowAktywne() && upow().dla === Stan.dane.osoba ? OSOBY[Stan.dane.dzialamWImieniu] : null);
/* osoba, której sprawy widać na ekranie: Halina, gdy Ewa działa w jej imieniu */
const osobaSpraw = () => wImieniu() || Stan.osoba();
/* czyje pisma widać: w kontekście mamy tylko wtedy, gdy upoważnienie obejmuje pisma (inaczej null) */
const osobaPism = () => (wImieniu() ? (upow().zakres.includes('pisma') ? wImieniu() : null) : Stan.osoba());
const nazwyZakresu = (ids) => UPOWAZNIENIE.zakresy.filter((z) => ids.includes(z.id)).map((z) => z.krotko);
const maskaPesel = (p) => `${p.slice(0, 6)}•••${p.slice(-2)}`;

/* wpis w dzienniku działań widocznym u osoby, która dała upoważnienie */
function dopiszDoDziennika(tekst, dodatkowe = {}) {
  if (!upowAktywne()) return;
  const kiedy = Czas.dataGodzina();
  Stan.zmien((s) => { s.upowaznienie.dziennik.unshift({ kiedy, tekst, ...dodatkowe }); });
}

/* ---------- karty na Start ---------- */
function kartyStartUpow(osoba, s) {
  const u = s.upowaznienie;
  if (osoba.id === 'halina') {
    if (u && u.status === 'aktywne') {
      const ost = u.dziennik[0];
      return [{
        id: 'upowaznienie', ton: 'ok', ikona: 'bliscy', rodzaj: 'Pomoc bliskiej osoby',
        tytul: `${esc(OSOBY[u.dla].imie)} pomaga Ci w sprawach`,
        stan: { typ: 'ok', tekst: 'Upoważnienie aktywne' },
        tresc: ost ? `Dziś o ${esc(ost.kiedy.split(', ')[1])} ${esc(ost.tekst)}.` : `Upoważnienie działa do ${dataSlownie(u.do)} Ewa jeszcze nic za Ciebie nie załatwiła.`,
        przycisk: { tekst: 'Zobacz dziennik działań Ewy', akcja: 'dziennik-upow' }
      }];
    }
    return [{
      id: 'upowaznienie', ton: 'info', ikona: 'bliscy', rodzaj: 'Pomoc bliskiej osoby',
      tytul: 'Ktoś bliski może Ci pomagać',
      tresc: 'Córka może odebrać Twoją receptę albo przeczytać pismo z urzędu. Nie musisz podawać jej swojego kodu PIN.',
      przycisk: { tekst: 'Upoważnij bliską osobę', akcja: 'start-upowaznienie' }
    }];
  }
  if (osoba.id === 'ewa' && u && u.status === 'aktywne' && u.dla === 'ewa') {
    return [{
      id: 'upowaznienie', ton: 'info', ikona: 'bliscy', rodzaj: 'Pomoc bliskiej osobie',
      tytul: 'Mama upoważniła Cię do pomocy',
      tresc: `Możesz pomagać w sprawach: ${nazwyZakresu(u.zakres).join(', ').toLowerCase()}. Upoważnienie działa do ${dataSlownie(u.do)}`,
      przycisk: { tekst: 'Działaj w imieniu mamy', akcja: 'dzialaj-w-imieniu' }
    }];
  }
  return [];
}

/* informacja u Ewy po cofnięciu upoważnienia (D-20) */
function upowCofnieteNaStart(osoba, s) {
  const u = s.upowaznienie;
  if (osoba.id !== 'ewa' || !u || u.status === 'aktywne' || u.dla !== 'ewa') return '';
  return `<div class="karta info-blok uwaga odstep-gora">
    <span class="kolko">${ikona('uwaga')}</span>
    <p>${esc(OSOBY[u.od].imie)} ${esc(OSOBY[u.od].nazwisko)} ${rodz(OSOBY[u.od], 'cofnęła', 'cofnął')} Twoje upoważnienie. Nie masz już dostępu do ${rodz(OSOBY[u.od], 'jej', 'jego')} spraw.</p>
  </div>`;
}

/* ---------- 2.1 wybór bliskiej osoby (Halina) ---------- */
AKCJE['start-upowaznienie'] = () => {
  if (upowAktywne()) { Nav.idz('upow-aktywne', {}, { zakladka: 'sprawy' }); return; }
  FormularzUpow.wyczysc();
  Nav.idz('upow-osoba', {}, { zakladka: Nav.zakladka === 'sprawy' ? 'sprawy' : 'start' });
};

EKRANY['upow-osoba'] = {
  tytul: () => 'Upoważnij bliską osobę',
  render() {
    const f = FormularzUpow;
    const znaleziona = f.osoba ? OSOBY[f.osoba] : null;
    return `
      <h1 class="tytul" tabindex="-1">Upoważnij bliską osobę</h1>
      <p class="podtytul">Wybierz osobę, która może załatwiać za Ciebie wybrane sprawy. Nigdy nie musisz podawać jej swojego kodu PIN.</p>
      ${znaleziona ? `
        <div class="karta osoba-znaleziona">
          <span class="kolko inicjal-osoby">${esc(znaleziona.imie[0])}</span>
          <div><p class="osoba-nazwa">${esc(znaleziona.imie)} ${esc(znaleziona.nazwisko)}</p><p class="drugorzedny-tekst">PESEL ${maskaPesel(znaleziona.pesel)}</p></div>
          ${ikona('ok', 'ton-ok')}
        </div>
        <div class="przyciski odstep-gora">
          <button class="przycisk glowny" data-akcja="upow-dalej">Dalej</button>
          <button class="przycisk drugi" data-akcja="upow-inna-osoba">Wybierz inną osobę</button>
        </div>` : `
        <button class="przycisk glowny" data-akcja="skanuj-kod-upow">${ikona('kod')}Zeskanuj kod z telefonu bliskiej osoby</button>
        <p class="drugorzedny-tekst odstep-gora-maly">Poproś bliską osobę o kod z jej aplikacji mObywatel.</p>
        <h2 class="sekcja">Albo wpisz dane ręcznie</h2>
        <form class="formularz" data-formularz="upow-reczne" novalidate>
          <label class="etykieta" for="upow-imie">Imię i nazwisko</label>
          <input class="pole" id="upow-imie" autocomplete="off" value="${esc(f.imie)}"${atrybutyBledu('upow-imie', f.bladImienia)}>
          ${bladPola('upow-imie', f.bladImienia)}
          <label class="etykieta odstep-gora" for="upow-pesel">Numer PESEL</label>
          <input class="pole liczby" id="upow-pesel" inputmode="numeric" autocomplete="off" maxlength="11" value="${esc(f.pesel)}"${atrybutyBledu('upow-pesel', f.bladPeselu)}>
          ${bladPola('upow-pesel', f.bladPeselu)}
          <button class="przycisk glowny odstep-gora" type="submit">Dalej</button>
        </form>`}`;
  },
  po(korzen) {
    $('#upow-imie', korzen)?.addEventListener('input', (e) => { FormularzUpow.imie = e.target.value; });
    $('#upow-pesel', korzen)?.addEventListener('input', (e) => { FormularzUpow.pesel = e.target.value; });
  }
};

/* skanowanie kodu z telefonu bliskiej osoby (symulacja aparatu) */
AKCJE['skanuj-kod-upow'] = () => {
  const warstwa = $('#weryfikacja');
  $('#aplikacja').inert = true;
  $('#panel-pokazu').inert = true;
  const osoba = Stan.dane.osoba;
  warstwa.innerHTML = `<div class="skaner" role="dialog" aria-modal="true" aria-labelledby="skaner-tekst">
    <div class="skaner-ramka" aria-hidden="true">${kodQr(6908, 'Kod bliskiej osoby')}<span class="skaner-linia"></span></div>
    <p id="skaner-tekst" tabindex="-1">Skieruj aparat na kod w telefonie bliskiej osoby</p>
  </div>`;
  $('#skaner-tekst').focus({ preventScroll: true });
  oglos('Skanujemy kod bliskiej osoby.');
  setTimeout(() => {
    warstwa.innerHTML = '';
    $('#aplikacja').inert = false;
    $('#panel-pokazu').inert = false;
    if (Stan.dane.osoba !== osoba || Nav.biezacy().ekran !== 'upow-osoba') return;
    FormularzUpow.osoba = 'ewa';
    App.render({ fokus: 'tytul' });
    oglos('Kod odczytany. To Ewa Nowak.');
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1300);
};

AKCJE['upow-inna-osoba'] = () => { FormularzUpow.osoba = null; App.render({ fokus: 'tytul' }); };

AKCJE['upow-reczne'] = (arg, form) => {
  const f = FormularzUpow;
  f.imie = form.querySelector('#upow-imie').value.trim();
  f.pesel = form.querySelector('#upow-pesel').value.replace(/\s/g, '');
  f.bladImienia = f.imie.split(/\s+/).filter(Boolean).length < 2 ? 'Wpisz imię i nazwisko.' : '';
  f.bladPeselu = '';
  if (!/^\d{11}$/.test(f.pesel)) f.bladPeselu = 'Numer PESEL ma 11 cyfr. Sprawdź wpisaną liczbę i spróbuj jeszcze raz.';
  else if (!peselPoprawny(f.pesel)) f.bladPeselu = 'W tym numerze PESEL jest błąd. Sprawdź cyfry i spróbuj jeszcze raz.';
  if (!f.bladImienia && !f.bladPeselu) {
    const kto = KOLEJNOSC_OSOB.map((id) => OSOBY[id]).find((o) => o.pesel === f.pesel);
    if (kto && kto.id === Stan.dane.osoba) f.bladPeselu = `Nie możesz upoważnić ${rodz(kto, 'samej', 'samego')} siebie. Wpisz dane bliskiej osoby.`;
    else if (!kto || kto.id !== 'ewa') f.bladPeselu = 'Nie znaleźliśmy tej osoby w aplikacji mObywatel. Sprawdź dane. Jeśli są dobre, ta osoba musi najpierw zainstalować aplikację.';
    else if (`${kto.imie} ${kto.nazwisko}`.toLowerCase() !== f.imie.replace(/\s+/g, ' ').toLowerCase()) f.bladImienia = 'Imię i nazwisko nie pasują do numeru PESEL. Sprawdź dane.';
  }
  if (f.bladImienia || f.bladPeselu) {
    App.render();
    $(f.bladImienia ? '#upow-imie' : '#upow-pesel')?.focus();
    return;
  }
  f.osoba = 'ewa';
  Nav.idz('upow-zakres');
};

AKCJE['upow-dalej'] = () => Nav.idz('upow-zakres');

/* ---------- 2.2 zakres, czas i wyłączenia ---------- */
function ramkaWylaczen() {
  return `<div class="ramka-bezpieczenstwa" role="note">
    <span class="kolko" aria-hidden="true">${ikona('tarcza')}</span>
    <p>${esc(UPOWAZNIENIE.wylaczenia)}</p>
  </div>`;
}

const dataDoUpow = () => {
  const f = FormularzUpow;
  if (f.okres !== 'data') return OKRESY_UPOWAZNIENIA.find((o) => o.id === f.okres).do;
  const [r, m, d] = (f.data || '').split('-');
  return f.data ? `${d}.${m}.${r}` : '';
};

EKRANY['upow-zakres'] = {
  tytul: () => 'Zakres upoważnienia',
  render() {
    const f = FormularzUpow;
    const kto = OSOBY[f.osoba || 'ewa'];
    return `
      <h1 class="tytul" tabindex="-1">W czym ${esc(kto.imie)} może Ci pomagać?</h1>
      <p class="podtytul">Zaznacz sprawy, w których ${esc(kto.imie)} może Ci pomagać. Upoważnienie możesz cofnąć w każdej chwili.</p>
      <fieldset class="grupa"${f.bladZakresu ? ' aria-describedby="zakres-upow-blad"' : ''}>
        <legend class="niewidoczne">Sprawy, w których ${esc(kto.imie)} może Ci pomagać</legend>
        <div class="kafelki">
        ${UPOWAZNIENIE.zakresy.map((z) => `<label class="kafelek-wyboru duzy${f.bladZakresu ? ' z-bledem' : ''}">
          <input type="checkbox" id="zakres-${z.id}" data-akcja="zakres-upow" data-arg="${z.id}"${f.zakres.includes(z.id) ? ' checked' : ''}${atrybutyBledu('zakres-upow', f.bladZakresu)}>
          <span class="pole-wyboru" aria-hidden="true">${ikona('ptaszek')}</span>
          <span class="kafelek-tresc"><b>${esc(z.krotko)}</b><span>${esc(z.opis)}</span></span>
        </label>`).join('')}
        </div>
      </fieldset>
      ${bladPola('zakres-upow', f.bladZakresu)}

      <h2 class="sekcja">Jak długo?</h2>
      <fieldset class="grupa">
        <legend class="niewidoczne">Czas działania upoważnienia</legend>
        <div class="kafelki">
        ${OKRESY_UPOWAZNIENIA.map((o) => `<label class="kafelek-wyboru radio">
          <input type="radio" name="okres-upow" id="okres-${o.id}" data-akcja="okres-upow" data-arg="${o.id}"${f.okres === o.id ? ' checked' : ''}>
          <span class="pole-wyboru" aria-hidden="true"></span>
          <span class="kafelek-tresc"><b>${o.nazwa}</b>${o.do ? `<span>do ${dataSlownie(o.do)}</span>` : ''}</span>
        </label>`).join('')}
        </div>
      </fieldset>
      ${f.okres === 'data' ? `
        <label class="etykieta odstep-gora" for="upow-data">Data końca upoważnienia</label>
        <input class="pole" id="upow-data" type="date" min="2026-11-29" max="2031-11-28" value="${esc(f.data)}"${atrybutyBledu('upow-data', f.bladDaty)}>
        ${bladPola('upow-data', f.bladDaty)}` : ''}

      <div class="odstep-gora">${ramkaWylaczen()}</div>
      <button class="przycisk glowny odstep-gora" data-akcja="upow-do-potwierdzenia">Sprawdź i zatwierdź</button>`;
  },
  po(korzen) {
    $('#upow-data', korzen)?.addEventListener('input', (e) => { FormularzUpow.data = e.target.value; });
  }
};

AKCJE['zakres-upow'] = (id, el) => {
  const f = FormularzUpow;
  f.zakres = el.checked ? [...new Set([...f.zakres, id])] : f.zakres.filter((z) => z !== id);
  if (f.zakres.length) f.bladZakresu = '';
  App.render();
};

AKCJE['okres-upow'] = (id) => {
  FormularzUpow.okres = id;
  FormularzUpow.bladDaty = '';
  App.render();
};

AKCJE['upow-do-potwierdzenia'] = () => {
  const f = FormularzUpow;
  f.bladZakresu = f.zakres.length ? '' : 'Wybierz przynajmniej jeden rodzaj spraw.';
  f.bladDaty = '';
  if (f.okres === 'data') {
    const dni = f.data ? dniOdPokazu(dataDoUpow()) : NaN;
    if (!f.data) f.bladDaty = 'Wybierz datę końca upoważnienia.';
    else if (!(dni > 0)) f.bladDaty = 'Wybierz datę po dzisiejszym dniu.';
    else if (dni > 5 * 366) f.bladDaty = 'Upoważnienie może trwać najdłużej 5 lat.';
  }
  if (f.bladZakresu || f.bladDaty) {
    App.render();
    $(f.bladZakresu ? `#zakres-${UPOWAZNIENIE.zakresy[0].id}` : '#upow-data')?.focus();
    return;
  }
  Nav.idz('upow-potwierdz');
};

/* ---------- potwierdzenie (biometria / PIN) ---------- */
EKRANY['upow-potwierdz'] = {
  tytul: () => 'Potwierdź upoważnienie',
  render() {
    const f = FormularzUpow;
    const kto = OSOBY[f.osoba || 'ewa'];
    return `
      <h1 class="tytul" tabindex="-1">Potwierdź upoważnienie</h1>
      <p class="podtytul">${esc(kto.imie)} ${esc(kto.nazwisko)} będzie mogła załatwiać te sprawy w Twoim imieniu do ${dataSlownie(dataDoUpow())}</p>
      <h2 class="sekcja">Co wyślesz</h2>
      ${potwierdzenie({
        odbiorca: `${esc(kto.imie)} ${esc(kto.nazwisko)}, PESEL ${maskaPesel(kto.pesel)}`,
        kanal: 'Prosto z aplikacji do rejestru upoważnień. Połączenie jest szyfrowane.',
        dane: ['Twoje imię, nazwisko i numer PESEL',
          ...(f.zakres.includes('recepty') ? ['Twoje e-recepty'] : []),
          ...(f.zakres.includes('pisma') ? ['Twoje pisma z e-Doręczeń'] : []),
          ...(f.zakres.includes('gmina') ? ['Twoje sprawy dowodu osobistego w urzędzie gminy'] : []),
          `Data końca upoważnienia: ${dataSlownie(dataDoUpow())}`],
        skutek: `${esc(kto.imie)} zobaczy te sprawy w swojej aplikacji. Każdą jej czynność zobaczysz w dzienniku. Cofniesz upoważnienie jednym przyciskiem.`
      })}
      <div class="odstep-gora">${ramkaWylaczen()}</div>
      <div class="przyciski odstep-gora">
        <button class="przycisk glowny" data-akcja="zatwierdz-upow" data-arg="biometria">${ikona('faceid')}Potwierdź biometrią</button>
        <button class="przycisk drugi" data-akcja="zatwierdz-upow" data-arg="pin">Użyj kodu PIN</button>
      </div>`;
  }
};

AKCJE['zatwierdz-upow'] = (sposob) => {
  const poPotwierdzeniu = () => {
    const f = FormularzUpow;
    const nadano = Czas.dataGodzina();
    Stan.zmien((s) => {
      s.upowaznienie = { nr: UPOWAZNIENIE.nr, od: 'halina', dla: f.osoba || 'ewa', zakres: f.zakres.slice(), do: dataDoUpow(),
        status: 'aktywne', nadano, cofnieto: null, dziennik: [] };
    });
    FormularzUpow.wyczysc();
    Nav.poWyslaniu('upow-aktywne', { nowe: true });
    oglos('Upoważnienie nadane.');
  };
  if (sposob === 'pin') Weryfikacja.pin({ przycisk: 'Potwierdź kodem PIN', poSukcesie: poPotwierdzeniu });
  else Weryfikacja.biometria(poPotwierdzeniu);
};

/* ---------- 2.3 aktywne upoważnienie, dziennik, cofnięcie (Halina) ---------- */
EKRANY['upow-aktywne'] = {
  tytul: () => 'Upoważnienie',
  render({ nowe } = {}) {
    const u = upow();
    if (!u) return EKRANY.brak.render();
    const kto = OSOBY[u.dla];
    if (u.status !== 'aktywne') {
      return `
        <h1 class="tytul" tabindex="-1">Upoważnienie cofnięte</h1>
        <div class="karta info-blok">
          <span class="kolko">${ikona('info')}</span>
          <p>${esc(kto.imie)} nie ma już dostępu do Twoich spraw. ${rodz(Stan.osoba(), 'Cofnęłaś', 'Cofnąłeś')} upoważnienie ${dataSlownie(u.cofnieto.split(', ')[0])} o ${esc(u.cofnieto.split(', ')[1])}.</p>
        </div>
        <div class="przyciski odstep-gora">
          <button class="przycisk drugi" data-akcja="dziennik-upow">Zobacz dziennik działań ${esc(kto.dopelniacz.split(' ')[0])}</button>
          <button class="przycisk glowny" data-akcja="upow-od-nowa">${ikona('bliscy')}Upoważnij bliską osobę</button>
        </div>`;
    }
    const naglowek = `${esc(kto.imie)} ${esc(kto.nazwisko)} ma Twoje upoważnienie`;
    return `
      ${nowe ? banerSukcesu({ tytul: naglowek }) : `<h1 class="tytul" tabindex="-1">${naglowek}</h1>`}
      <div class="karta odstep-gora">${listaDanych([
        ['Zakres', nazwyZakresu(u.zakres).join(', ').toLowerCase().replace(/^./, (c) => c.toUpperCase())],
        ['Ważne do', u.do],
        ['Numer', u.nr]
      ])}</div>
      <p class="odstep-gora">Dostaniesz powiadomienie za każdym razem, gdy ${esc(kto.imie)} załatwi coś w Twoim imieniu.</p>
      <div class="przyciski">
        <button class="przycisk glowny" data-akcja="dziennik-upow">Zobacz dziennik działań ${esc(kto.dopelniacz.split(' ')[0])}</button>
        <button class="przycisk niebezpieczny" data-akcja="cofnij-upow">${ikona('cofnij')}Cofnij upoważnienie natychmiast</button>
        ${nowe ? '<button class="przycisk drugi" data-akcja="na-start">Wróć na ekran Start</button>' : ''}
      </div>`;
  }
};

AKCJE['upow-od-nowa'] = () => {
  FormularzUpow.wyczysc();
  Nav.idz('upow-osoba');
};

AKCJE['dziennik-upow'] = () => Nav.idz('upow-dziennik', {}, { zakladka: Nav.zakladka === 'start' ? 'start' : 'sprawy' });

EKRANY['upow-dziennik'] = {
  tytul: () => 'Dziennik działań',
  render() {
    const u = upow();
    if (!u) return EKRANY.brak.render();
    const kto = OSOBY[u.dla];
    return `
      <h1 class="tytul" tabindex="-1">Dziennik działań ${esc(kto.dopelniacz.split(' ')[0])}</h1>
      <p class="podtytul">Tu widzisz wszystko, co ${esc(kto.imie)} ${rodz(kto, 'zrobiła', 'zrobił')} w Twoim imieniu.</p>
      ${u.dziennik.length
        ? `<ol class="lista dziennik-dzialan">${u.dziennik.map((w) => `<li>
            <span class="kolko">${ikona('osoba')}</span>
            <span class="tekst"><b>${esc(w.tekst[0].toUpperCase() + w.tekst.slice(1))}</b><small class="liczby">${esc(w.kiedy)}</small></span>
          </li>`).join('')}</ol>`
        : stanPusty({ ikona: 'bliscy', tytul: `${esc(kto.imie)} jeszcze nic nie ${rodz(kto, 'załatwiła', 'załatwił')} w Twoim imieniu.`, tresc: `Gdy coś załatwi, zobaczysz tu, co ${rodz(kto, 'zrobiła', 'zrobił')} i kiedy.` })}`;
  }
};

AKCJE['cofnij-upow'] = () => {
  const kto = OSOBY[upow().dla];
  Arkusz.otworz({
    tytul: `Czy na pewno cofnąć upoważnienie ${kto.dopelniacz.split(' ')[0]}?`,
    tresc: () => `
      <p>${esc(kto.imie)} straci dostęp od razu.</p>
      <div class="przyciski">
        <button class="przycisk glowny niebezpieczny-pelny" data-akcja="cofnij-upow-tak">Tak, cofnij</button>
        <button class="przycisk drugi" data-akcja="zamknij-arkusz">Nie cofaj</button>
      </div>`
  });
};

AKCJE['cofnij-upow-tak'] = () => {
  Arkusz.zamknij();
  const kiedy = Czas.dataGodzina();
  Stan.zmien((s) => {
    s.upowaznienie.status = 'cofniete';
    s.upowaznienie.cofnieto = kiedy;
    s.dzialamWImieniu = null;
  });
  App.render({ fokus: 'tytul' });
  komunikat(`Upoważnienie cofnięte. ${OSOBY[upow().dla].imie} nie ma już dostępu.`);
};

/* ---------- Sprawy → Bliscy: szczegóły upoważnienia ---------- */
AKCJE['otworz-upowaznienie'] = (rodzaj) => Nav.idz(rodzaj === 'nadane' ? 'upow-aktywne' : 'upow-otrzymane');

EKRANY['upow-otrzymane'] = {
  tytul: () => 'Upoważnienie dla Ciebie',
  render() {
    const u = upow();
    if (!u || u.dla !== Stan.dane.osoba) return EKRANY.brak.render();
    const od = OSOBY[u.od];
    if (u.status !== 'aktywne') {
      return `<h1 class="tytul" tabindex="-1">Upoważnienie od ${esc(od.dopelniacz)}</h1>
        <div class="karta info-blok uwaga"><span class="kolko">${ikona('uwaga')}</span>
        <p>${esc(od.imie)} ${esc(od.nazwisko)} ${rodz(od, 'cofnęła', 'cofnął')} Twoje upoważnienie. Nie masz już dostępu do ${rodz(od, 'jej', 'jego')} spraw.</p></div>`;
    }
    return `
      <h1 class="tytul" tabindex="-1">Upoważnienie od ${esc(od.dopelniacz)}</h1>
      <div class="karta">${listaDanych([['Zakres', nazwyZakresu(u.zakres).join(', ').toLowerCase().replace(/^./, (c) => c.toUpperCase())], ['Ważne do', u.do], ['Numer', u.nr]])}</div>
      <p class="odstep-gora">${esc(od.imie)} widzi w dzienniku wszystko, co robisz w jej imieniu.</p>
      <button class="przycisk glowny" data-akcja="dzialaj-w-imieniu">Działaj w imieniu mamy</button>`;
  }
};

/* ---------- 2.4 Ewa działa w imieniu mamy ---------- */
AKCJE['dzialaj-w-imieniu'] = () => {
  if (!upowAktywne() || upow().dla !== Stan.dane.osoba) return;
  Nav.resetuj();
  Stan.zmien((s) => { s.dzialamWImieniu = upow().od; });
  App.render({ fokus: 'tytul' });
  /* baner już to mówi: bez toastu, tylko ogłoszenie dla czytnika (uwagi 010, pkt 2); wcześniejszy toast nie zasłania banera */
  ukryjKomunikat();
  oglos(`Działasz teraz w imieniu ${OSOBY[upow().od].dopelniacz}.`);
};

AKCJE['wroc-do-siebie'] = () => {
  Nav.resetuj();
  Stan.zmien((s) => { s.dzialamWImieniu = null; });
  App.render({ fokus: 'tytul' });
  komunikat(`${rodz(Stan.osoba(), 'Wróciłaś', 'Wróciłeś')} do swoich spraw.`);
};

/* baner kontekstu nad ekranem (przyklejony, poza przewijaną treścią) */
function renderKontekst() {
  const el = $('#kontekst');
  const kto = wImieniu();
  el.hidden = !kto;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Działanie w imieniu innej osoby');
  el.innerHTML = kto ? `
    <p><span class="niewidoczne">Uwaga: </span>Działasz w imieniu <b>${esc(kto.dopelniacz)}</b> <span class="liczby">(do&nbsp;${esc(upow().do)})</span></p>
    <button class="kontekst-wroc" data-akcja="wroc-do-siebie">${ikona('cofnij')}Wróć do siebie</button>` : '';
  twardeSpacje(el);
}

/* Start w kontekście mamy: e-recepta i pisma w zakresie upoważnienia */
function startWImieniu(kto) {
  const u = upow();
  const karty = [];
  if (u.zakres.includes('recepty') && kto.eRecepta) {
    const r = kto.eRecepta;
    karty.push(kartaSprawy({
      id: 'recepta', ton: 'info', ikona: 'recepta', rodzaj: 'e-Recepta do odbioru',
      tytul: esc(r.lek), tresc: `Odbierz lek do ${dataSlownie(r.waznaDo)} Receptę wystawiła ${esc(r.lekarz)}.`,
      przycisk: { tekst: 'Pokaż kod QR w aptece', akcja: 'recepta-qr' }
    }));
  }
  if (u.zakres.includes('pisma')) {
    kto.pisma.forEach((p) => karty.push(kartaSprawy({
      id: `pismo-${p.id}`, ton: 'info', ikona: 'pisma', rodzaj: `Pismo z ${p.nadawcaDopelniacz} (${p.kanal})`,
      tytul: esc(p.tytul), tresc: p.doplata ? `Dopłata ${kwota(p.doplata)} do ${dataSlownie(p.terminDoplaty)} Pismo doręczono ${dataKrotko(p.data)}.` : `Pismo doręczono ${dataKrotko(p.data)}.`,
      przycisk: { tekst: 'Otwórz pismo', akcja: 'otworz-pismo', arg: p.id },
      link: { tekst: 'Wyjaśnij prostym językiem', akcja: 'wyjasnij-pismo', arg: p.id }
    })));
  }
  return `
    <h1 class="tytul" tabindex="-1">Sprawy mamy</h1>
    <p class="podtytul">${esc(kto.imie)} ${esc(kto.nazwisko)} upoważniła Cię do tych spraw.</p>
    <h2 class="sekcja">Do załatwienia<span class="dopisek">${odmiana(karty.length, 'sprawa', 'sprawy', 'spraw')}</span></h2>
    <div class="karty">${karty.join('')}</div>
    <p class="zrodlo odstep-gora">${ikona('info', 'ik-mala')}Twoje działania zapisują się w dzienniku widocznym dla ${esc(kto.dopelniacz)}.</p>`;
}

/* pozostałe zakładki w kontekście mamy */
function zakladkaWImieniu(kto, nazwa) {
  return `
    <h1 class="tytul" tabindex="-1">${nazwa}</h1>
    ${stanPusty({
      ikona: 'bliscy',
      tytul: `Upoważnienie od ${esc(kto.dopelniacz)} nie obejmuje tej części aplikacji.`,
      tresc: 'Wróć do siebie, aby zobaczyć swoje dokumenty i sprawy.',
      akcja: `<button class="przycisk drugi" data-akcja="wroc-do-siebie">Wróć do siebie</button>`
    })}`;
}

/* e-recepta z kodem dla apteki */
AKCJE['recepta-qr'] = () => {
  const kto = wImieniu();
  if (!kto) return;
  dopiszDoDziennika(`${Stan.osoba().imie} ${rodz(Stan.osoba(), 'wyświetliła', 'wyświetlił')} kod Twojej e-recepty na ${kto.eRecepta.lek}`);
  Nav.idz('recepta');
};

EKRANY.recepta = {
  tytul: () => 'e-Recepta',
  render() {
    const kto = wImieniu();
    if (!kto) return EKRANY.brak.render();
    const r = kto.eRecepta;
    return `
      <h1 class="tytul" tabindex="-1">e-Recepta: ${esc(r.lek)}</h1>
      <div class="kod18-karta">
        <div class="kod18-obraz">${kodQr(Number(r.kod), `Kod e-recepty ${r.kod}`)}</div>
        <p class="kod-recepty">Kod: <b class="liczby">${esc(r.kod)}</b></p>
      </div>
      <div class="karta odstep-gora">${listaDanych([['Pacjentka', `${kto.imie} ${kto.nazwisko}`], ['PESEL', kto.pesel], ['Lek', r.lek], ['Lekarz', `${r.lekarz}, ${dataSlownie(r.data)}`]])}</div>
      <p class="podtytul odstep-gora">W aptece podaj kod ${esc(r.kod)} i numer PESEL mamy. Możesz też pokazać kod QR.</p>`;
  }
};
