/* Wspólne komponenty i formatowanie. Komponent zwraca HTML (string); zdarzenia obsługuje
   delegacja przez data-akcja (app.js). Wszystko, co pochodzi z danych, przechodzi przez esc(). */

const $ = (s, w = document) => w.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- formatowanie ---------- */
const MIESIACE_DOP = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DNI_TYGODNIA = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

/* „12.02.2027” → „12 lutego 2027 r.” */
function dataSlownie(ddmmrrrr) {
  const [d, m, r] = ddmmrrrr.split('.').map(Number);
  return `${d} ${MIESIACE_DOP[m - 1]} ${r} r.`;
}

/* „24.11.2026” → „24 listopada” */
function dataKrotko(ddmmrrrr) {
  const [d, m] = ddmmrrrr.split('.').map(Number);
  return `${d}\u00a0${MIESIACE_DOP[m - 1]}`;
}

/* data pokazu: „Sobota, 28 listopada 2026 r.” */
function dzisSlownie() {
  const { rok, miesiac, dzien } = DATA_POKAZU;
  const dzienTyg = DNI_TYGODNIA[new Date(rok, miesiac - 1, dzien).getDay()];
  return `${dzienTyg[0].toUpperCase()}${dzienTyg.slice(1)}, ${dataSlownie(`${dzien}.${miesiac}.${rok}`)}`;
}

/* 506.7 → „506,70 zł” (twarda spacja przed „zł” i w tysiącach) */
function kwota(liczba) {
  const [calk, gr] = liczba.toFixed(2).split('.');
  return `${calk.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${gr} zł`;
}

/* odmiana liczebników: odmiana(2, 'sprawa', 'sprawy', 'spraw') → „2 sprawy” */
function odmiana(n, jeden, kilka, wiele) {
  const r10 = n % 10, r100 = n % 100;
  const slowo = n === 1 ? jeden : (r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14)) ? kilka : wiele;
  return `${n} ${slowo}`;
}
const dniSlownie = (n) => odmiana(n, 'dzień', 'dni', 'dni');
/* „Został 1 dzień”, „Zostały 3 dni”, „Zostało 76 dni” */
function zostalo(n) {
  const r10 = n % 10, r100 = n % 100;
  const czasownik = n === 1 ? 'Został' : (r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14)) ? 'Zostały' : 'Zostało';
  return `${czasownik} ${dniSlownie(n)}`;
}
const latSlownie = (n) => odmiana(n, 'rok', 'lata', 'lat');

/* forma zależna od płci osoby: rodz(osoba, 'upoważniłaś', 'upoważniłeś') */
const rodz = (osoba, k, m) => (osoba.plec === 'K' ? k : m);

/* PL77102010260000000012345678 → „PL 77 1020 •••• •••• •••• 5678” (twarde spacje: numer się nie łamie) */
function ibanMaska(iban) {
  const cyfry = iban.replace(/\D/g, '');
  return `PL\u00a0${cyfry.slice(0, 2)} ${cyfry.slice(2, 6)} •••• •••• •••• ${cyfry.slice(-4)}`;
}

/* ---------- status: zawsze ikona + tekst + kolor ---------- */
const STATUS_IKONA = { ok: 'ok', uwaga: 'uwaga', blad: 'blad', info: 'info', neutralny: 'info' };

function status(typ, tekst) {
  return `<span class="status-pill ${typ}">${ikona(STATUS_IKONA[typ] || 'info')}<span>${tekst}</span></span>`;
}

/* status dokumentu z daty ważności (ostrzeżenie na 60 dni przed końcem); forma: m/f/n („Ważny/Ważna/Ważne”) */
function statusDokumentu(dok) {
  const wazny = { m: 'Ważny', f: 'Ważna', n: 'Ważne' }[dok.forma || 'm'];
  const stracil = { m: 'Stracił', f: 'Straciła', n: 'Straciło' }[dok.forma || 'm'];
  const data = dok.rodzaj === 'pojazd' ? dok.ocDo : dok.waznyDo;
  const przedmiot = dok.rodzaj === 'pojazd' ? 'OC ' : '';
  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(data)) return { typ: 'ok', tekst: `${wazny} bezterminowo` };
  const dni = dniOdPokazu(data);
  if (dni < 0) return { typ: 'blad', tekst: `${przedmiot}${stracil.toLowerCase()} ważność ${data}`.replace(/^./, (c) => c.toUpperCase()) };
  if (dni <= 60) return { typ: 'uwaga', tekst: `${przedmiot ? 'OC wygasa' : 'Wygasa'} za ${dniSlownie(dni)}` };
  return { typ: 'ok', tekst: `${przedmiot}${przedmiot ? wazny.toLowerCase() : wazny} do ${data}` };
}

/* ---------- karta sprawy (Start): jeden główny przycisk z czasownikiem, opcjonalnie jeden link ---------- */
function kartaSprawy({ id, ton = 'info', ikona: ik, rodzaj, tytul, tresc, licznik, stan, przycisk, link }) {
  return `<article class="karta karta-sprawy ${ton}" aria-labelledby="sprawa-${id}">
    <span class="rodzaj"><span class="kolko">${ikona(ik)}</span>${esc(rodzaj)}</span>
    <h3 id="sprawa-${id}">${tytul}</h3>
    ${stan ? `<p class="stan-sprawy">${status(stan.typ, stan.tekst)}</p>` : ''}
    <p>${tresc}</p>
    ${licznik ? `<span class="licznik">${ikona('zegar')}<span>${licznik}</span></span>` : ''}
    <button class="przycisk glowny" data-akcja="${przycisk.akcja}"${przycisk.arg ? ` data-arg="${esc(przycisk.arg)}"` : ''}>${esc(przycisk.tekst)}</button>
    ${link ? `<button class="link wysrodkowany" data-akcja="${link.akcja}"${link.arg ? ` data-arg="${esc(link.arg)}"` : ''}>${esc(link.tekst)}</button>` : ''}
  </article>`;
}

/* stan pusty: ikona, zdanie, opcjonalnie akcja */
function stanPusty({ ikona: ik = 'info', ton = '', tytul, tresc = '', akcja = '' }) {
  return `<div class="karta stan-pusty${ton ? ` ${ton}` : ''}">
    <span class="kolko">${ikona(ik)}</span>
    <p class="stan-pusty-tytul">${tytul}</p>
    ${tresc ? `<p class="drugorzedny-tekst">${tresc}</p>` : ''}
    ${akcja}
  </div>`;
}

/* ---------- karta dokumentu: własna grafika CSS/SVG, bez godła i wzorów urzędowych ----------
   Same elementy liniowe (span), żeby kartę dało się włożyć w <button>. */
const WZOR_KARTY = `<svg class="dok-wzor" viewBox="0 0 340 214" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <g fill="none" stroke="currentColor" stroke-width="1">
    <path d="M-10 150 C 60 110, 120 190, 190 150 S 300 100, 350 140"/>
    <path d="M-10 162 C 60 122, 120 202, 190 162 S 300 112, 350 152"/>
    <path d="M-10 174 C 60 134, 120 214, 190 174 S 300 124, 350 164"/>
    <path d="M-10 186 C 60 146, 120 226, 190 186 S 300 136, 350 176"/>
    <circle cx="300" cy="40" r="70"/><circle cx="300" cy="40" r="56"/><circle cx="300" cy="40" r="42"/>
  </g></svg>`;

/* neutralna sylwetka zamiast zdjęcia */
function sylwetka() {
  return `<span class="sylwetka" aria-hidden="true"><svg viewBox="0 0 64 80" focusable="false">
    <circle cx="32" cy="29" r="13" fill="currentColor"/>
    <path d="M8 80c1.5-15 11-24 24-24s22.5 9 24 24z" fill="currentColor"/></svg></span>`;
}

/* pola na karcie; ważność pokazuje status na dole karty, więc jej tu nie powtarzamy */
function polaKarty(dok, osoba) {
  const imie = `${osoba.imie} ${osoba.nazwisko}`;
  switch (dok.rodzaj) {
    case 'mdowod': return { wlasciciel: imie, pola: [['PESEL', osoba.pesel], ['Data urodzenia', osoba.dataUrodzenia]] };
    case 'prawojazdy': return { wlasciciel: imie, pola: [['Kategorie', dok.kategorie]] };
    case 'pojazd': return { wlasciciel: dok.model, pola: [['Numer rejestracyjny', dok.rejestracja]] };
    case 'student': return { wlasciciel: imie, pola: [['Uczelnia', dok.uczelnia], ['Numer albumu', dok.album]] };
    case 'nauczyciel': return { wlasciciel: imie, pola: [['Szkoła', dok.szkola]] };
    case 'emeryt': return { wlasciciel: imie, pola: [['Wydał', 'ZUS']] };
    default: return { wlasciciel: imie, pola: [] };
  }
}

function kartaDokumentu(dok, osoba) {
  const { wlasciciel, pola } = polaKarty(dok, osoba);
  const st = statusDokumentu(dok);
  const obraz = dok.rodzaj === 'pojazd' ? `<span class="dok-ikona" aria-hidden="true">${ikona('auto')}</span>` : sylwetka();
  return `<span class="dok dok-${dok.rodzaj}">
    ${WZOR_KARTY}
    <span class="dok-nazwa">${esc(dok.nazwa)}</span>
    <span class="dok-srodek">
      ${obraz}
      <span class="dok-dane">
        <span class="dok-wlasciciel">${esc(wlasciciel)}</span>
        ${pola.map(([k, v]) => `<span class="dok-pole"><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join('')}
      </span>
    </span>
    <span class="dok-dol">${status(st.typ, esc(st.tekst))}</span>
  </span>`;
}

function miniaturaDokumentu(dok) {
  return `<span class="dok-mini dok-${dok.rodzaj}" aria-hidden="true"></span>`;
}

/* dokumenty osoby w kolejności ustawionej w „Uporządkuj” */
function dokumentyOsoby(osoba) {
  const kolejnosc = Stan.dane.kolejnoscDokumentow[osoba.id];
  if (!kolejnosc) return osoba.dokumenty.slice();
  return kolejnosc.map((id) => osoba.dokumenty.find((d) => d.id === id)).filter(Boolean);
}

/* twarde spacje, żeby nie rozdzielać na końcu wiersza: jednoliterowych słów („w”, „z”, „i”…),
   liczby i słowa po niej („2 minuty”) oraz serii i numeru dokumentu („CDJ 889540”) */
/* te same zasady dla pojedynczego tekstu (komunikaty) */
function twardeSpacjeTekst(t) {
  return t.replace(/(^|\s)([aiouwzAIOUWZ]) /g, '$1$2\u00a0').replace(/(\d) (?=\p{L})/gu, '$1\u00a0')
    .replace(/(^|[^\p{L}])([eE])-(?=\p{L})/gu, '$1$2\u2011');
}

function twardeSpacje(korzen) {
  const chodzik = document.createTreeWalker(korzen, NodeFilter.SHOW_TEXT);
  for (let w = chodzik.nextNode(); w; w = chodzik.nextNode()) {
    const przed = w.nodeValue;
    const po = przed
      .replace(/(^|\s)([aiouwzAIOUWZ]) /g, '$1$2\u00a0')
      .replace(/(\d) (?=\p{L})/gu, '$1\u00a0')
      .replace(/\b([A-Z]{3}) (?=\d{6}\b)/g, '$1\u00a0')
      .replace(/(^|[^\p{L}])([eE])-(?=\p{L})/gu, '$1$2\u2011');
    if (po !== przed) w.nodeValue = po;
  }
}

/* ---------- fokus: zachowanie przy ponownym renderowaniu ---------- */
function kluczFokusu(el) {
  if (!el || el === document.body) return null;
  if (el.dataset.klucz) return `[data-klucz="${el.dataset.klucz}"]`;
  if (el.id) return `#${CSS.escape(el.id)}`;
  if (el.dataset.akcja) return `[data-akcja="${el.dataset.akcja}"]${el.dataset.arg ? `[data-arg="${CSS.escape(el.dataset.arg)}"]` : ''}`;
  return null;
}

const FOKUSOWALNE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/* ---------- arkusz od dołu: tytuł, Zamknij, Esc, zasłona, fokus uwięziony w arkuszu ---------- */
const Arkusz = (() => {
  let biezacy = null;   // { tytul, dopisek, tresc(), powrot }

  function rysuj(pierwszy) {
    const warstwy = $('#warstwy');
    const fokus = pierwszy ? null : kluczFokusu(document.activeElement);
    const przewiniecie = pierwszy ? 0 : ($('.arkusz-tresc', warstwy)?.scrollTop || 0);
    warstwy.innerHTML = `<div class="warstwa${pierwszy ? '' : ' ustalona'}">
      <div class="zaslona" data-akcja="zamknij-zaslona"></div>
      <div class="arkusz" role="dialog" aria-modal="true" aria-labelledby="arkusz-nazwa">
        <div class="uchwyt" aria-hidden="true"></div>
        <div class="arkusz-naglowek">
          <h2 id="arkusz-tytul" tabindex="-1">${biezacy.dopisek ? `<span class="dopisek">${esc(biezacy.dopisek)}</span>` : ''}<span id="arkusz-nazwa">${esc(biezacy.tytul)}</span></h2>
          <button class="zamknij" data-akcja="zamknij-arkusz">${ikona('zamknij')}Zamknij</button>
        </div>
        <div class="arkusz-tresc">${biezacy.tresc()}</div>
      </div></div>`;
    twardeSpacje(warstwy);
    $('.arkusz-tresc', warstwy).scrollTop = przewiniecie;
    $('#aplikacja').inert = true;
    /* Panel pokazu zostaje aktywny: prowadzący może zmienić osobę przy otwartym arkuszu (arkusz się wtedy zamyka) */
    const cel = (fokus && $(fokus, warstwy)) || (pierwszy && $('#arkusz-tytul'));
    if (cel) cel.focus({ preventScroll: true });
  }

  function otworz(opcje) {
    ukryjKomunikat();   /* widoczny toast nie może zasłaniać treści arkusza (uwagi 010, pkt 1) */
    const powrot = kluczFokusu(document.activeElement);
    biezacy = { ...opcje, powrot };
    rysuj(true);
  }

  function zamknij() {
    if (!biezacy) return;
    const { powrot, poZamknieciu } = biezacy;
    biezacy = null;
    const warstwa = $('#warstwy .warstwa');
    $('#aplikacja').inert = false;
    const sprzataj = () => { if (!biezacy) $('#warstwy').innerHTML = ''; };
    if (warstwa && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      warstwa.classList.add('zamykanie');
      setTimeout(sprzataj, 180);
    } else sprzataj();
    /* fokus wraca na widoczny element, który otworzył arkusz; ukryta kopia w Panelu pokazu się nie liczy */
    const widoczny = (el) => el && el.getClientRects().length > 0;
    const kandydaci = powrot ? [$(powrot, $('#aplikacja')), $(powrot, $('#panel-pokazu'))] : [];
    const cel = kandydaci.find(widoczny) || $('#pasek [data-akcja=menu-osoby]');
    if (cel) cel.focus({ preventScroll: true });
    if (poZamknieciu) poZamknieciu();
  }

  /* pętla fokusu: Tab z ostatniego elementu wraca na pierwszy; nakładka Face ID / skanera trzyma fokus u siebie */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && $('#weryfikacja')?.children.length) { e.preventDefault(); return; }
    if (!biezacy) return;
    if (e.key === 'Escape') { e.preventDefault(); zamknij(); return; }
    if (e.key !== 'Tab') return;
    const arkusz = $('#warstwy .arkusz');
    const elementy = [...arkusz.querySelectorAll(FOKUSOWALNE)];
    if (!elementy.length) return;
    const pierwszy = elementy[0], ostatni = elementy[elementy.length - 1];
    const wArkuszu = arkusz.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === pierwszy || !wArkuszu)) { e.preventDefault(); ostatni.focus(); }
    else if (!e.shiftKey && (document.activeElement === ostatni || !wArkuszu)) { e.preventDefault(); pierwszy.focus(); }
  });

  return {
    otworz,
    zamknij,
    /* arkusz z własnym odświeżaniem (asystent) nie jest przerysowywany przy zmianie stanu aplikacji */
    odswiez(wymus = false) { if (biezacy && (wymus || !biezacy.bezOdswiezania)) rysuj(false); },
    get otwarty() { return !!biezacy; }
  };
})();

/* ogłoszenie tylko dla czytnika ekranu (stały region aria-live poza ekranem, więc nie znika przy renderowaniu) */
function oglos(tekst) {
  const r = $('#ogloszenie');
  r.textContent = '';
  setTimeout(() => { r.textContent = tekst; }, 60);
}

/* ---------- komunikat (toast + aria-live) ---------- */
/* toast pod górnym paskiem (nie zasłania głównych przycisków), znika po 3 s; gdy otwarty jest arkusz —
   tylko ogłoszenie dla czytnika, bez toastu (uwagi 008, pkt 4) */
let timerKomunikatu;
function ukryjKomunikat() {
  const k = $('#komunikat');
  clearTimeout(timerKomunikatu);
  if (!k) return;
  k.classList.remove('widoczny');
  k.textContent = '';
}

const komunikat = (() => {
  return (tekst) => {
    if (Arkusz.otwarty) { oglos(tekst); return; }
    const k = $('#komunikat');
    const nad = $('#kontekst:not([hidden])') || $('#pasek');
    const telefon = $('#telefon');
    const skala = parseFloat(getComputedStyle(telefon).zoom) || 1;
    k.style.top = `${(nad.getBoundingClientRect().bottom - telefon.getBoundingClientRect().top) / skala + 8}px`;
    clearTimeout(timerKomunikatu);
    k.classList.remove('widoczny');
    k.textContent = '';
    timerKomunikatu = setTimeout(() => {
      if (Arkusz.otwarty) { oglos(tekst); return; }   /* arkusz otwarty w międzyczasie: tylko dla czytnika */
      k.textContent = twardeSpacjeTekst(tekst);
      k.classList.add('widoczny');
      timerKomunikatu = setTimeout(() => {
        k.classList.remove('widoczny');
        timerKomunikatu = setTimeout(() => { k.textContent = ''; }, 300);
      }, 3000);
    }, 60);
  };
})();

/* ---------- potwierdzenie przed wysłaniem: Odbiorca / Jak wyślemy / Jakie dane przekażemy / Co się stanie potem (D-17) ---------- */
function potwierdzenie({ odbiorca, kanal, dane, skutek }) {
  const wiersz = (ik, etykieta, tresc) => `<div class="potw-wiersz">
      <span class="kolko">${ikona(ik)}</span>
      <div><h3>${etykieta}</h3>${tresc}</div>
    </div>`;
  return `<section class="karta potwierdzenie" aria-label="Co wyślesz">
    ${wiersz('urzad', 'Odbiorca', `<p>${odbiorca}</p>`)}
    ${wiersz('klodka', 'Jak wyślemy', `<p>${kanal}</p>`)}
    ${wiersz('rejestr', 'Jakie dane przekażemy', `<ul>${dane.map((d) => `<li>${d}</li>`).join('')}</ul>`)}
    ${wiersz('ok', 'Co się stanie potem', `<p>${skutek}</p>`)}
  </section>`;
}

/* ---------- oś czasu sprawy: etap = { tytul, stan: gotowe|trwa|czeka, opis, akcja? } ---------- */
const STAN_ETAPU = {
  gotowe: { ikona: 'ok', tekst: 'Gotowe', ton: 'ok' },
  trwa: { ikona: 'zegar', tekst: 'Trwa', ton: 'info' },
  czeka: { ikona: 'kropka', tekst: 'Czeka', ton: 'neutralny' }
};

function osCzasu(etapy) {
  return `<ol class="os-czasu">${etapy.map((e, i) => {
    const st = STAN_ETAPU[e.stan];
    return `<li class="etap ${e.stan}">
      <span class="znacznik" aria-hidden="true">${ikona(st.ikona)}</span>
      <div class="etap-tresc">
        <h3><span class="niewidoczne">Etap ${i + 1} z ${etapy.length}: </span>${e.tytul}</h3>
        ${status(st.ton, st.tekst)}
        ${e.opis ? `<p>${e.opis}</p>` : ''}
        ${e.akcja || ''}
      </div>
    </li>`;
  }).join('')}</ol>`;
}

/* ---------- baner sukcesu na górze ekranu po wysłaniu ---------- */
function banerSukcesu({ tytul, tresc }) {
  return `<div class="baner-sukcesu">
    <span class="kolko-duze" aria-hidden="true">${ikona('ok')}</span>
    <h1 class="tytul" tabindex="-1">${tytul}</h1>
    ${tresc ? `<p>${tresc}</p>` : ''}
  </div>`;
}

/* ---------- komunikat o błędzie w treści ekranu (ikona + tekst + kolor) ---------- */
/* alarm = false, gdy błąd ogłasza już oglos() (blok nie jest ogłaszany ponownie przy każdym renderowaniu) */
function bladBlok({ tytul, tresc, akcja = '', alarm = true }) {
  return `<div class="blad-blok"${alarm ? ' role="alert"' : ''}>
    <span class="kolko" aria-hidden="true">${ikona('blad')}</span>
    <div><p class="blad-tytul">${tytul}</p>${tresc ? `<p>${tresc}</p>` : ''}${akcja}</div>
  </div>`;
}

/* ---------- formularze: błąd pola (aria-invalid + aria-describedby) ---------- */
function bladPola(id, tekst) {
  return tekst ? `<p class="blad-pola" id="${id}-blad">${ikona('blad', 'ik-mala')}${esc(tekst)}</p>` : '';
}
const atrybutyBledu = (id, tekst) => (tekst ? ` aria-invalid="true" aria-describedby="${id}-blad"` : '');

/* PESEL: 11 cyfr, suma kontrolna (wagi 1 3 7 9 1 3 7 9 1 3) */
function peselPoprawny(pesel) {
  if (!/^\d{11}$/.test(pesel)) return false;
  const wagi = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const suma = wagi.reduce((s, w, i) => s + w * Number(pesel[i]), 0);
  return (10 - (suma % 10)) % 10 === Number(pesel[10]);
}

/* IBAN PL: 26 cyfr, kontrola modulo 97 (PL = 25 21) */
function sprawdzIban(wpisany) {
  const cyfry = String(wpisany).replace(/[\s-]/g, '').replace(/^PL/i, '');
  if (!cyfry) return { blad: 'Wpisz numer konta. Ma 26 cyfr.' };
  if (/\D/.test(cyfry)) return { blad: 'Numer konta składa się tylko z cyfr. Usuń litery i inne znaki.' };
  if (cyfry.length < 26) return { blad: 'Ten numer konta jest niepełny. Wpisz wszystkie 26 cyfr.' };
  if (cyfry.length > 26) return { blad: 'Ten numer konta ma za dużo cyfr. Wpisz 26 cyfr.' };
  const przestawione = `${cyfry.slice(2)}2521${cyfry.slice(0, 2)}`;
  let reszta = 0;
  for (const c of przestawione) reszta = (reszta * 10 + Number(c)) % 97;
  if (reszta !== 1) return { blad: 'W tym numerze konta jest błąd. Sprawdź cyfry i wpisz go jeszcze raz.' };
  return { iban: `PL${cyfry}` };
}

/* ---------- potwierdzenie tożsamości: biometria (animacja ≤ 1,5 s) albo kod PIN ----------
   Nakładka w ramce telefonu; aplikacja jest w tym czasie nieaktywna (inert). */
const Weryfikacja = (() => {
  const krotko = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* w trakcie weryfikacji nieaktywne są aplikacja i Panel pokazu (nie da się wtedy zmienić osoby) */
  const zablokuj = (tak) => { $('#aplikacja').inert = tak; $('#panel-pokazu').inert = tak; };

  function biometria(poSukcesie) {
    const warstwa = $('#weryfikacja');
    const osoba = Stan.dane.osoba;
    zablokuj(true);
    warstwa.innerHTML = `<div class="faceid" role="dialog" aria-modal="true" aria-labelledby="faceid-tekst">
      <div class="faceid-okno">
        <svg class="faceid-znak" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path class="ramka" d="M6 20V12a6 6 0 0 1 6-6h8M44 6h8a6 6 0 0 1 6 6v8M58 44v8a6 6 0 0 1-6 6h-8M20 58h-8a6 6 0 0 1-6-6v-8"/>
          <g class="twarz"><path d="M24 25v4M40 25v4M32 25v10h-3M25 42c4 3.5 10 3.5 14 0"/></g>
          <path class="ptaszek" d="m20 33 8 8 16-17"/>
        </svg>
        <p id="faceid-tekst" tabindex="-1">Spójrz na ekran</p>
      </div>
    </div>`;
    $('#faceid-tekst').focus({ preventScroll: true });
    oglos('Sprawdzamy Twoją twarz.');
    const [t1, t2] = krotko() ? [150, 450] : [850, 1400];
    setTimeout(() => {
      warstwa.querySelector('.faceid')?.classList.add('gotowe');
      const t = $('#faceid-tekst');
      if (t) t.textContent = 'Potwierdzone';
      oglos('Potwierdzone.');
    }, t1);
    setTimeout(() => { zamknij(); if (Stan.dane.osoba === osoba) poSukcesie(); }, t2);
  }

  function zamknij() {
    $('#weryfikacja').innerHTML = '';
    zablokuj(false);
  }

  /* kod PIN w arkuszu; w pokazie każdy kod z 4–8 cyfr jest poprawny */
  let bladPinu = '';
  function pin({ przycisk, poSukcesie }) {
    bladPinu = '';
    const osoba = Stan.dane.osoba;
    AKCJE['pin-zatwierdz'] = (arg, form) => {
      if (Stan.dane.osoba !== osoba) { Arkusz.zamknij(); return; }
      const wartosc = form.querySelector('input').value.trim();
      if (!/^\d{4,8}$/.test(wartosc)) {
        bladPinu = 'Kod PIN ma od 4 do 8 cyfr. Wpisz go jeszcze raz.';
        Arkusz.odswiez();
        $('#pin')?.focus();
        return;
      }
      Arkusz.zamknij();
      poSukcesie();
    };
    Arkusz.otworz({
      tytul: 'Wpisz kod PIN',
      tresc: () => `
        <form data-formularz="pin-zatwierdz" novalidate>
          <label class="etykieta" for="pin">Kod PIN do aplikacji</label>
          <input class="pole" id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"${atrybutyBledu('pin', bladPinu)}>
          ${bladPola('pin', bladPinu)}
          <p class="drugorzedny-tekst odstep-gora-maly">To ten sam kod, którym otwierasz aplikację.</p>
          <button class="przycisk glowny odstep-gora" type="submit">${esc(przycisk)}</button>
        </form>`
    });
  }

  return { biometria, pin };
})();

/* ---------- plik kalendarza .ics (generowany lokalnie, bez serwera) ----------
   Czas: Europe/Warsaw. Pokaz obejmuje tylko terminy od listopada do marca, czyli czas zimowy (UTC+1). */
function pobierzKalendarz({ plik, uid, sekwencja = 0, data, godzina, minuty = 15, tytul, miejsce = '', opis = '', przypomnienie = '' }) {
  const [d, m, r] = data.split('.').map(Number);
  const [g, min] = godzina.split(':').map(Number);
  const poczatek = new Date(Date.UTC(r, m - 1, d, g - 1, min));
  const koniec = new Date(poczatek.getTime() + minuty * 60000);
  const utc = (t) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const tekst = (t) => t.replace(/[\;,]/g, (c) => `\\${c}`);
  /* RFC 5545: wiersze najwyżej 75 bajtów, kontynuacja od spacji */
  const zawin = (linia) => {
    const bajty = new TextEncoder();
    const wynik = [];
    let biezacy = '';
    for (const znak of linia) {
      if (bajty.encode(biezacy + znak).length > (wynik.length ? 74 : 75)) { wynik.push(biezacy); biezacy = ''; }
      biezacy += znak;
    }
    wynik.push(biezacy);
    return wynik.join('\r\n ');
  };
  const linie = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prototyp konkursowy//mObywatel//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${uid}`, `SEQUENCE:${sekwencja}`, `DTSTAMP:${utc(Czas.teraz())}`,
    `DTSTART:${utc(poczatek)}`, `DTEND:${utc(koniec)}`, `SUMMARY:${tekst(tytul)}`,
    ...(miejsce ? [`LOCATION:${tekst(miejsce)}`] : []), ...(opis ? [`DESCRIPTION:${tekst(opis)}`] : []),
    ...(przypomnienie ? ['BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${tekst(przypomnienie)}`, 'END:VALARM'] : []),
    'END:VEVENT', 'END:VCALENDAR', ''
  ];
  const url = URL.createObjectURL(new Blob([linie.map(zawin).join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = plik;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
