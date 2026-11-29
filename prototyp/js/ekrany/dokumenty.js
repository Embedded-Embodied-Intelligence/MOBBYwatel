/* Dokumenty: lista kart, szczegóły dokumentu, „Uporządkuj” z przyciskami W górę / W dół (bez przeciągania). */

EKRANY.dokumenty = {
  tytul: () => 'Dokumenty',
  render() {
    if (wImieniu()) return zakladkaWImieniu(wImieniu(), 'Dokumenty');
    const os = Stan.osoba();
    const dokumenty = dokumentyOsoby(os);
    return `
      <div class="naglowek-z-akcja">
        <h1 class="tytul" tabindex="-1">Dokumenty</h1>
        <button class="przycisk-maly" data-akcja="uporzadkuj">${ikona('uporzadkuj')}Uporządkuj</button>
      </div>
      <p class="podtytul">Masz ${odmiana(dokumenty.length, 'dokument', 'dokumenty', 'dokumentów')} w telefonie. Dotknij karty, aby zobaczyć dane.</p>
      <ul class="karty-dokumentow">${dokumenty.map((d) => `
        <li><button class="dok-przycisk" data-akcja="dokument" data-arg="${d.id}">${kartaDokumentu(d, os)}</button></li>`).join('')}
      </ul>`;
  }
};

/* ---------- szczegóły dokumentu ---------- */
function daneDokumentu(dok, os) {
  const imie = `${os.imie} ${os.nazwisko}`;
  switch (dok.rodzaj) {
    case 'mdowod': return {
      zrodlo: 'Rejestr Dowodów Osobistych i Rejestr PESEL',
      wiersze: [['Imię i nazwisko', imie], ['PESEL', os.pesel], ['Data urodzenia', os.dataUrodzenia],
        ['Miejsce urodzenia', os.miejsceUrodzenia], ['Numer mDowodu', dok.numer],
        ['Numer dowodu osobistego', dok.dowodOsobisty], ['Dowód osobisty ważny do', dok.waznyDo]] };
    case 'prawojazdy': return {
      zrodlo: 'Centralna Ewidencja Kierowców',
      wiersze: [['Imię i nazwisko', imie], ['Kategorie', dok.kategorie], ['Ważne do', dok.waznyDo]] };
    case 'pojazd': return {
      zrodlo: 'Centralna Ewidencja Pojazdów',
      wiersze: [['Pojazd', dok.model], ['Numer rejestracyjny', dok.rejestracja], [rodz(os, 'Właścicielka', 'Właściciel'), imie],
        ['Ubezpieczenie OC', `ważne do ${dok.ocDo}`], ['Badanie techniczne', `ważne do ${dok.stanTechnicznyDo}`]] };
    case 'student': return {
      zrodlo: dok.uczelnia,
      wiersze: [['Imię i nazwisko', imie], ['Uczelnia', dok.uczelnia], ['Numer albumu', dok.album], ['Ważna do', dok.waznyDo]] };
    case 'nauczyciel': return {
      zrodlo: 'System Informacji Oświatowej',
      wiersze: [['Imię i nazwisko', imie], ['Szkoła', dok.szkola], ['Ważna do', dok.waznyDo]] };
    case 'emeryt': return {
      zrodlo: 'Zakład Ubezpieczeń Społecznych (ZUS)',
      wiersze: [['Imię i nazwisko', imie], ['PESEL', os.pesel], ['Wydał', 'Zakład Ubezpieczeń Społecznych (ZUS)'], ['Ważna', dok.waznyDo]] };
    default: return { zrodlo: '', wiersze: [] };
  }
}

function listaDanych(wiersze) {
  return `<dl class="dane">${wiersze.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}

EKRANY.dokument = {
  tytul: ({ id }) => Stan.osoba().dokumenty.find((d) => d.id === id)?.nazwa || 'Dokument',
  render({ id }) {
    const os = Stan.osoba();
    const dok = os.dokumenty.find((d) => d.id === id);
    if (!dok) return EKRANY.brak.render();
    const { zrodlo, wiersze } = daneDokumentu(dok, os);
    const st = statusDokumentu(dok);
    const ostrzezenie = dok.rodzaj === 'mdowod' && st.typ === 'uwaga' && os.id === 'jan' && Stan.dane.wniosekDowod.status !== 'wyslany' ? `
      <div class="karta karta-sprawy uwaga odstep-gora">
        <span class="rodzaj"><span class="kolko">${ikona('uwaga')}</span>Ważny termin</span>
        <h2 class="karta-naglowek">Czas na nowy dowód osobisty</h2>
        <p>Dowód osobisty ${esc(dok.dowodOsobisty)} straci ważność ${dataSlownie(dok.waznyDo)} Twoje dane są już wpisane we wniosku.</p>
        <button class="przycisk glowny" data-akcja="start-dowod">Złóż wniosek o nowy dowód</button>
      </div>` : '';
    return `
      <h1 class="tytul" tabindex="-1">${esc(dok.nazwa)}</h1>
      <div class="dok-duzy">${kartaDokumentu(dok, os)}</div>
      ${ostrzezenie}
      <h2 class="sekcja">Dane dokumentu</h2>
      <div class="karta">${listaDanych(wiersze)}</div>
      ${zrodlo ? `<p class="zrodlo">${ikona('rejestr', 'ik-mala')}Źródło danych: ${esc(zrodlo)}</p>` : ''}`;
  }
};

AKCJE.dokument = (id) => Nav.idz('dokument', { id });

/* ---------- Uporządkuj ---------- */
EKRANY.uporzadkuj = {
  tytul: () => 'Uporządkuj dokumenty',
  render() {
    const os = Stan.osoba();
    const dokumenty = dokumentyOsoby(os);
    const n = dokumenty.length;
    return `
      <h1 class="tytul" tabindex="-1">Uporządkuj dokumenty</h1>
      <p class="podtytul">Zmień kolejność przyciskami „W górę” i „W dół”. Zobaczysz ją na liście dokumentów i na ekranie Start.</p>
      <p class="porzadek-status">${ostatniePrzeniesienie ? `${ikona('ok', 'ik-mala')}${esc(ostatniePrzeniesienie)}` : ''}</p>
      <ol class="lista porzadek">${dokumenty.map((d, i) => `
        <li>
          <div class="porzadek-wiersz">
            ${miniaturaDokumentu(d)}
            <span class="tekst"><b>${esc(d.nazwa)}</b><small>Pozycja ${i + 1} z ${n}</small></span>
          </div>
          <div class="porzadek-przyciski">
            <button class="przycisk drugi" data-akcja="przesun" data-arg="${d.id}|-1" data-klucz="gora-${d.id}" aria-label="W górę: ${esc(d.nazwa)}"${i === 0 ? ' aria-disabled="true"' : ''}>
              ${ikona('wGore')}W górę</button>
            <button class="przycisk drugi" data-akcja="przesun" data-arg="${d.id}|1" data-klucz="dol-${d.id}" aria-label="W dół: ${esc(d.nazwa)}"${i === n - 1 ? ' aria-disabled="true"' : ''}>
              ${ikona('wDol')}W dół</button>
          </div>
        </li>`).join('')}
      </ol>
      <button class="przycisk glowny odstep-gora" data-akcja="wstecz">Zakończ</button>`;
  }
};

/* ostatnia zmiana kolejności: widoczna pod nagłówkiem (komunikat u dołu zasłaniałby przyciski) */
let ostatniePrzeniesienie = '';

AKCJE.uporzadkuj = () => { ostatniePrzeniesienie = ''; Nav.idz('uporzadkuj'); };

AKCJE.przesun = (arg) => {
  const [id, kierunek] = arg.split('|');
  const os = Stan.osoba();
  const lista = dokumentyOsoby(os).map((d) => d.id);
  const z = lista.indexOf(id);
  const na = z + Number(kierunek);
  if (z < 0 || na < 0 || na >= lista.length) return;
  [lista[z], lista[na]] = [lista[na], lista[z]];
  ostatniePrzeniesienie = `${os.dokumenty.find((d) => d.id === id).nazwa} jest teraz na pozycji ${na + 1} z ${lista.length}.`;
  Stan.zmien((s) => { s.kolejnoscDokumentow[os.id] = lista; });

  /* fokus zostaje na tym samym dokumencie; na skraju listy przechodzi na drugi przycisk */
  const nazwa = os.dokumenty.find((d) => d.id === id).nazwa;
  const doGory = Number(kierunek) < 0;
  const naSkraju = doGory ? na === 0 : na === lista.length - 1;
  $(`[data-klucz="${(doGory !== naSkraju) ? 'gora' : 'dol'}-${id}"]`)?.focus();
  oglos(ostatniePrzeniesienie);
};
