/* Start: powitanie, „Do załatwienia” (proaktywne karty spraw), skrót do dokumentów, pole asystenta. */

/* karty spraw osoby, wyliczone ze stanu; kolejność = ważność */
function kartyNaStart(osoba, s) {
  const karty = [];
  const ukryte = s.ukryteKarty[osoba.id] || [];

  if (osoba.id === 'marta' && !ukryte.includes('800plus')) {
    const dni = dniOdPokazu(SWIADCZENIE_800.terminWyrownania);
    karty.push({
      id: '800plus', ton: 'info', ikona: 'swiadczenie', rodzaj: 'Nowe świadczenie',
      tytul: '800+ dla Zofii — gotowe do wysłania',
      tresc: `Urząd Stanu Cywilnego nadał Zofii numer PESEL. ZUS może wypłacać Ci 800 zł miesięcznie. Potwierdź wniosek do ${dataSlownie(SWIADCZENIE_800.terminWyrownania)}, aby dostać wyrównanie od dnia narodzin.`,
      licznik: `${zostalo(dni)} · do ${SWIADCZENIE_800.terminWyrownania}`,
      przycisk: { tekst: 'Sprawdź i potwierdź', akcja: 'start-800' },
      link: { tekst: 'Nie chcę składać wniosku teraz', akcja: 'ukryj-800' }
    });
  }

  if (osoba.id === 'halina') {
    karty.push({
      id: 'upowaznienie', ton: 'info', ikona: 'bliscy', rodzaj: 'Pomoc bliskiej osoby',
      tytul: 'Ktoś bliski może Ci pomagać',
      tresc: 'Córka może odebrać Twoją receptę albo przeczytać pismo z urzędu. Nie musisz podawać jej swojego kodu PIN.',
      przycisk: { tekst: 'Upoważnij bliską osobę', akcja: 'start-upowaznienie' }
    });
    const pismo = osoba.pisma.find((p) => p.id === 'um-lublin');
    if (pismo && !s.przeczytanePisma.includes(`halina:${pismo.id}`)) {
      karty.push({
        id: 'pismo-lublin', ton: 'info', ikona: 'pisma', rodzaj: 'Nowe pismo',
        tytul: `Nowa decyzja z ${pismo.nadawcaDopelniacz}`,
        tresc: 'Decyzja dotyczy podatku od nieruchomości na 2026 r. Przeczytaj ją albo poproś o wyjaśnienie prostym językiem.',
        przycisk: { tekst: 'Przeczytaj pismo', akcja: 'otworz-pismo', arg: pismo.id }
      });
    }
  }

  if (osoba.id === 'kacper') {
    const ostatni = DZIENNIK_DOSTEPU[0];
    karty.push({
      id: 'dziennik', ton: 'info', ikona: 'oko', rodzaj: 'Twoje dane',
      tytul: 'Urząd sprawdził Twoje dane',
      tresc: `${dataKrotko(ostatni.data)} ${ostatni.instytucja} sprawdził Twoje dane w rejestrze PESEL. Zobacz, w jakim celu.`.replace(/^./, (c) => c.toUpperCase()),
      przycisk: { tekst: 'Zobacz, kto sprawdzał', akcja: 'start-dziennik' }
    });
  }

  if (osoba.id === 'jan') {
    const dowod = osoba.dokumenty.find((d) => d.id === 'mdowod');
    const dni = dniOdPokazu(dowod.waznyDo);
    karty.push({
      id: 'dowod', ton: 'uwaga', ikona: 'zegar', rodzaj: 'Ważny termin',
      tytul: `Twój dowód osobisty wygasa za ${dniSlownie(dni)}`,
      tresc: `Dokument ${dowod.dowodOsobisty} straci ważność ${dataSlownie(dowod.waznyDo)} Wniosek złożysz tutaj w 2 minuty — Twoje dane są już wpisane.`,
      licznik: `${zostalo(dni)} · do ${dowod.waznyDo}`,
      przycisk: { tekst: 'Złóż wniosek o nowy dowód', akcja: 'start-dowod' }
    });
  }

  return karty.slice(0, Stan.prosciej() ? 2 : 3);
}

EKRANY.start = {
  tytul: () => 'Start',
  render() {
    const os = Stan.osoba();
    const s = Stan.dane;
    const karty = kartyNaStart(os, s);
    const dokumenty = dokumentyOsoby(os).slice(0, 3);

    return `
      <h1 class="tytul" tabindex="-1">Dzień dobry, ${esc(os.wolacz)}</h1>
      <p class="podtytul">${dzisSlownie()}</p>

      <button class="pole-szukaj" data-akcja="asystent">${ikona('szukaj')}<span>Znajdź sprawę lub zapytaj</span></button>

      <h2 class="sekcja" id="do-zalatwienia">Do załatwienia${karty.length ? `<span class="dopisek">${odmiana(karty.length, 'sprawa', 'sprawy', 'spraw')}</span>` : ''}</h2>
      ${karty.length
        ? `<div class="karty">${karty.map(kartaSprawy).join('')}</div>`
        : stanPusty({ ikona: 'ok', ton: 'ok', tytul: 'Wszystkie Twoje sprawy są załatwione.', tresc: 'Gdy pojawi się ważny termin lub świadczenie, zobaczysz je tutaj.' })}

      <h2 class="sekcja">Twoje dokumenty<button class="link" data-akcja="wszystkie-dokumenty">Zobacz wszystkie</button></h2>
      <ul class="lista">${dokumenty.map((d) => {
        const st = statusDokumentu(d);
        return `<li><button class="wiersz" data-akcja="otworz-dokument" data-arg="${d.id}">
          ${miniaturaDokumentu(d)}
          <span class="tekst"><b>${esc(d.nazwa)}</b><small class="ton-${st.typ}">${ikona(STATUS_IKONA[st.typ], 'ik-mala')}${esc(st.tekst)}</small></span>
          ${ikona('dalej')}
        </button></li>`;
      }).join('')}</ul>`;
  }
};

AKCJE['otworz-dokument'] = (id) => Nav.idz('dokument', { id }, { zakladka: 'dokumenty' });
AKCJE['otworz-pismo'] = (id) => Nav.idz('pismo', { id });
