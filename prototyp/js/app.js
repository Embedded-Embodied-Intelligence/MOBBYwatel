/* Start aplikacji: renderowanie powłoki (górny pasek, ekran, dolna nawigacja), delegacja zdarzeń,
   kontrolki pokazu (osoba, „Zacznij pokaz od nowa”), tryb „Prościej”, zegar i skalowanie ramki. */

const App = {
  render({ fokus, przewiniecie } = {}) {
    const telefon = $('#telefon');
    const aplikacja = $('#aplikacja');
    const ekran = $('#ekran');
    const panel = $('#panel-pokazu');
    const zachowany = fokus ? null : (aplikacja.contains(document.activeElement) ? kluczFokusu(document.activeElement) : null);
    const wPanelu = panel.contains(document.activeElement) ? kluczFokusu(document.activeElement) : null;
    const przewin = przewiniecie ?? (fokus ? 0 : ekran.scrollTop);

    telefon.dataset.mode = Stan.prosciej() ? 'prosciej' : 'zwykly';
    renderPasek();
    renderKontekst();
    renderNawigacja();
    renderPanel();

    const wpis = Nav.biezacy();
    const def = EKRANY[wpis.ekran] || EKRANY.brak;
    const wstecz = Nav.glebokosc() > 1
      ? `<button class="wstecz" data-akcja="wstecz">${ikona('wstecz')}Wróć</button>` : '';
    ekran.innerHTML = wstecz + def.render(wpis.param);
    const h1 = $('h1', ekran);
    if (h1) h1.dataset.klucz = 'tytul';   /* fokus na nagłówku przetrwa ponowne renderowanie */
    twardeSpacje(ekran);
    if (def.po) def.po(ekran, wpis.param);
    ekran.scrollTop = przewin;

    document.title = `${def.tytul ? def.tytul(wpis.param) : 'mObywatel'} · mObywatel (prototyp)`;

    if (fokus === 'tytul' && !Arkusz.otwarty) $('h1', ekran)?.focus({ preventScroll: true });
    else if (zachowany) $(zachowany, aplikacja)?.focus({ preventScroll: true });
    if (wPanelu) $(wPanelu, panel)?.focus({ preventScroll: true });
    Arkusz.odswiez();
  }
};

/* ---------- górny pasek: awatar (otwiera Panel pokazu) · Prościej · Pisma ---------- */
function liczbaNowychPism(osoba) {
  return osoba.pisma.filter((p) => !p.przeczytane && !Stan.dane.przeczytanePisma.includes(`${osoba.id}:${p.id}`)).length;
}

function renderPasek() {
  const os = Stan.osoba();
  const prosciej = Stan.prosciej();
  const nowe = osobaPism() ? liczbaNowychPism(osobaPism()) : 0;
  $('#pasek').innerHTML = `
    <button class="awatar" data-akcja="menu-osoby" aria-haspopup="dialog" aria-label="${esc(os.imie)} ${esc(os.nazwisko)}. Zmień osobę w pokazie">
      <span class="inicjal" aria-hidden="true">${esc(os.imie[0])}</span>
    </button>
    <span class="pasek-akcje">
      <button class="pasek-przycisk" data-akcja="prosciej" aria-pressed="${prosciej}">${ikona('prosciej')}<span>Prościej</span></button>
      <button class="pasek-przycisk" data-akcja="pisma"${nowe ? ` aria-label="Pisma, ${odmiana(nowe, 'nowe', 'nowe', 'nowych')}"` : ''}>${ikona('pisma')}<span>Pisma</span>${nowe ? `<span class="licznik-nowych" aria-hidden="true">${nowe}</span>` : ''}</button>
    </span>`;
}

function renderNawigacja() {
  $('#nawigacja').innerHTML = ZAKLADKI.map((z) => `
    <button class="zakladka" data-akcja="zakladka" data-arg="${z.id}"${Nav.zakladka === z.id ? ' aria-current="page"' : ''}>
      <span class="tlo-ikony">${ikona(z.ikona)}</span><span>${z.nazwa}</span>
    </button>`).join('');
}

/* ---------- Panel pokazu: na desktopie obok ramki, na telefonie w arkuszu otwieranym awatarem (D-14) ---------- */
function kontrolkiPokazu() {
  return KONTROLKI_POKAZU.map((fn) => fn(Stan.osoba())).filter(Boolean).join('');
}

/* w panelu (wąska kolumna) rola jest w osobnym wierszu, a bieżącą osobę oznacza ikona zamiast pigułki */
function listaOsob(wPanelu = false) {
  const aktywna = Stan.dane.osoba;
  return `<ul class="lista lista-osob">${KOLEJNOSC_OSOB.map((id) => {
      const o = OSOBY[id];
      const teraz = id === aktywna;
      return `<li><button class="wiersz" data-akcja="wybierz-osobe" data-arg="${id}"${teraz ? ' aria-current="true"' : ''}>
        <span class="kolko inicjal-osoby" aria-hidden="true">${esc(o.imie[0])}</span>
        <span class="tekst"><b>${esc(o.imie)} ${esc(o.nazwisko)}</b>${wPanelu
          ? `<small>${latSlownie(o.wiek)}, ${esc(o.miasto)}</small><small>${esc(o.opisPokazu)}</small>`
          : `<small>${latSlownie(o.wiek)}, ${esc(o.miasto)} · ${esc(o.opisPokazu)}</small>`}</span>
        ${teraz ? (wPanelu ? ikona('ok', 'ton-info') : `<span class="status-pill info">${ikona('osoba')}<span>Teraz</span></span>`) : (wPanelu ? '' : ikona('dalej'))}
      </button></li>`;
    }).join('')}</ul>`;
}

function przyciskiPokazu() {
  return `<div class="przyciski odstep-gora">
      <button class="przycisk drugi" data-akcja="pokaz-od-nowa">${ikona('od_nowa')}Zacznij pokaz od nowa</button>
      <button class="przycisk drugi" data-akcja="o-prototypie">${ikona('oPrototypie')}O prototypie</button>
    </div>`;
}

function trescMenuOsoby() {
  const kontrolki = kontrolkiPokazu();
  return `
    <p class="drugorzedny-tekst">Wybierz osobę, której aplikację chcesz zobaczyć. Zapamiętamy, co zrobisz u każdej osoby.</p>
    ${listaOsob()}
    ${kontrolki ? `<div class="kontrolki-pokazu odstep-gora">${kontrolki}</div>` : ''}
    ${przyciskiPokazu()}`;
}

/* komunikat przełącznika pokazu: przy panelu obok ramki (≥ 900 px) pokazujemy go w panelu, nie w telefonie (uwagi 006) */
let komunikatPanelu = '';
function komunikatPokazu(tekst) {
  const panel = $('#panel-pokazu');
  if (panel && getComputedStyle(panel).display !== 'none') {
    komunikatPanelu = tekst;
    App.render();   /* pełny render zachowuje fokus na przełączniku w panelu */
    oglos(tekst);
  } else komunikat(tekst);
}

function renderPanel() {
  const kontrolki = kontrolkiPokazu();
  $('#panel-pokazu').innerHTML = `
    <h2 id="panel-pokazu-tytul">Panel pokazu</h2>
    <p class="panel-opis">Tu sterujesz pokazem. To nie jest część aplikacji.</p>
    <h3>Osoba w pokazie</h3>
    ${listaOsob(true)}
    ${kontrolki ? `<h3>Ustawienia pokazu</h3><div class="kontrolki-pokazu">${kontrolki}</div>` : ''}
    ${komunikatPanelu ? `<p class="panel-komunikat">${ikona('info', 'ik-mala')}${esc(komunikatPanelu)}</p>` : ''}
    ${przyciskiPokazu()}`;
  twardeSpacje($('#panel-pokazu'));
}

AKCJE['menu-osoby'] = () => Arkusz.otworz({ tytul: 'Osoba w pokazie', dopisek: 'Panel pokazu', tresc: trescMenuOsoby });

AKCJE['wybierz-osobe'] = (id, el) => {
  if (!OSOBY[id]) return;
  const zmiana = id !== Stan.dane.osoba;
  komunikatPanelu = '';
  const zPanelu = !!el?.closest('#panel-pokazu');   /* sprawdzamy przed renderem, który podmienia przycisk */
  Nav.resetuj();
  Stan.zmien((s) => { s.osoba = id; s.dzialamWImieniu = null; });
  try {
    const adres = new URL(location.href);
    adres.searchParams.set('osoba', id);
    history.replaceState(null, '', adres);
  } catch (e) { /* adres bez zmian */ }
  Arkusz.zamknij();
  /* z Panelu pokazu fokus zostaje w panelu; z arkusza przechodzi na nagłówek ekranu */
  if (zPanelu) $(`#panel-pokazu [data-akcja="wybierz-osobe"][data-arg="${id}"]`)?.focus({ preventScroll: true });
  else $('h1', $('#ekran'))?.focus({ preventScroll: true });
  /* z Panelu pokazu (≥ 900 px) komunikat zostaje w panelu, a telefon pokazuje tylko produkt */
  if (zmiana) (zPanelu ? komunikatPokazu : komunikat)(`Teraz widzisz aplikację ${OSOBY[id].dopelniacz}.`);
};

AKCJE['pokaz-od-nowa'] = () => Arkusz.otworz({
  tytul: 'Zacząć pokaz od nowa?',
  dopisek: 'Panel pokazu',
  tresc: () => `
    <p>Pokaz wróci do początku u wszystkich osób. Znikną wnioski, upoważnienia i zgłoszenia.</p>
    <div class="przyciski">
      <button class="przycisk glowny" data-akcja="pokaz-od-nowa-tak">${ikona('od_nowa')}Zacznij od nowa</button>
      <button class="przycisk drugi" data-akcja="zamknij-arkusz">Anuluj</button>
    </div>`
});

AKCJE['pokaz-od-nowa-tak'] = () => {
  komunikatPanelu = '';
  Nav.resetuj();
  Stan.reset();
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* adres bez zmian */ }
  Arkusz.zamknij();
  $('h1', $('#ekran'))?.focus({ preventScroll: true });
  komunikat('Pokaz zaczął się od nowa. Widzisz aplikację Marty Kowalczyk.');
};

AKCJE['o-prototypie'] = () => { Arkusz.zamknij(); Nav.idz('o-prototypie'); };

AKCJE.prosciej = () => {
  Stan.zmien((s) => { s.trybProsciej[s.osoba] = !s.trybProsciej[s.osoba]; });
  komunikat(Stan.prosciej()
    ? 'Tryb „Prościej” jest włączony. Tekst i przyciski są większe.'
    : 'Tryb „Prościej” jest wyłączony.');
};

AKCJE.pisma = () => Nav.idz('pisma');
AKCJE['wszystkie-dokumenty'] = () => Nav.doPoczatku('dokumenty');

/* ---------- delegacja zdarzeń ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-akcja]');
  if (!el || !($('#telefon').contains(el) || $('#panel-pokazu').contains(el))) return;
  if (!el.matches('input')) e.preventDefault();   /* pole wyboru musi się zaznaczyć */
  if (el.getAttribute('aria-disabled') === 'true') return;
  const akcja = AKCJE[el.dataset.akcja];
  /* nic nie może być martwym kliknięciem: usługi spoza pokazu dostają uczciwy ekran */
  if (akcja) akcja(el.dataset.arg, el, e);
  else { Arkusz.zamknij(); Nav.idz('brak'); }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-formularz]');
  if (!form) return;
  e.preventDefault();
  const akcja = AKCJE[form.dataset.formularz];
  if (akcja) akcja(form.dataset.arg, form, e);
});

/* ---------- zegar pokazu i skalowanie ramki na niskich ekranach ---------- */
function tykniecie() { $('#zegar').textContent = Czas.godzina(); }

const PELNY_EKRAN = matchMedia('(max-width: 520px), (max-height: 520px) and (pointer: coarse)');

/* niskie okno laptopa: ramka maleje, żeby zmieścić się bez przewijania. Gdy ktoś powiększa stronę w przeglądarce
   (WCAG 1.4.4), nie zmniejszamy ramki — wtedy strona się przewija */
function skaluj() {
  const telefon = $('#telefon');
  const powiekszenie = outerWidth > 0 && innerWidth > 0 ? outerWidth / innerWidth : 1;
  if (PELNY_EKRAN.matches || powiekszenie > 1.15) { telefon.style.removeProperty('--skala'); return; }
  const skala = Math.max(0.6, Math.min(1, (innerHeight - 110) / 844));
  telefon.style.setProperty('--skala', skala.toFixed(3));
}

Stan.nasluchuj(() => App.render());
addEventListener('resize', skaluj);
skaluj();
tykniecie();
setInterval(tykniecie, 5000);
App.render();
