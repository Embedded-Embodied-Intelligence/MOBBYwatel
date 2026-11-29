/* Start: powitanie, „Do załatwienia” (proaktywne karty spraw), skrót do dokumentów, pole asystenta. */

/* karty spraw osoby, wyliczone ze stanu; kolejność = ważność */
function kartyNaStart(osoba, s) {
  const karty = [];

  karty.push(...kartyStart800(osoba, s));

  karty.push(...kartyStartUpow(osoba, s));

  if (osoba.id === 'halina') {
    const pismo = osoba.pisma.find((p) => p.id === 'um-lublin');
    if (pismo && !s.przeczytanePisma.includes(`halina:${pismo.id}`)) {
      karty.push({
        id: 'pismo-lublin', ton: 'info', ikona: 'pisma', rodzaj: 'Nowe pismo',
        tytul: `Nowa decyzja z ${pismo.nadawcaDopelniacz}`,
        tresc: `Musisz dopłacić ${kwota(pismo.doplata)} podatku od mieszkania do ${dataSlownie(pismo.terminDoplaty)}`,
        przycisk: { tekst: 'Przeczytaj pismo', akcja: 'otworz-pismo', arg: pismo.id },
        link: { tekst: 'Wyjaśnij prostym językiem', akcja: 'wyjasnij-pismo', arg: pismo.id }
      });
    }
  }

  if (osoba.id === 'kacper') {
    const ostatni = DZIENNIK_DOSTEPU[0];
    karty.push({
      id: 'dziennik', ton: 'info', ikona: 'oko', rodzaj: 'Twoje dane',
      tytul: 'Urząd sprawdził Twoje dane',
      tresc: `${dataKrotko(ostatni.data)} ${ostatni.instytucja} ${ostatni.forma === 'mn' ? 'sprawdziły' : 'sprawdził'} Twoje dane ${ostatni.rejestrGdzie}. Zobacz, w jakim celu.`.replace(/^./, (c) => c.toUpperCase()),
      przycisk: { tekst: 'Zobacz, kto sprawdzał', akcja: 'start-dziennik' }
    });
  }

  karty.push(...kartyStartDowod(osoba, s));
  karty.push(...kartaStacjiKontroli(osoba));

  return karty.slice(0, Stan.prosciej() ? 2 : 3);
}

/* Ewa: badanie techniczne auta za 21 dni (przypomnienie w kalendarzu, ten sam mechanizm co w P4) */
function kartaStacjiKontroli(osoba) {
  const auto = osoba.id === 'ewa' && osoba.dokumenty.find((d) => d.rodzaj === 'pojazd');
  if (!auto) return [];
  const dni = dniOdPokazu(auto.stanTechnicznyDo);
  if (dni < 0 || dni > 30) return [];
  return [{
    id: 'stacja', ton: 'uwaga', ikona: 'auto', rodzaj: 'Ważny termin',
    tytul: `Badanie techniczne auta kończy się za ${dniSlownie(dni)}`,
    tresc: `${esc(auto.model.split(',')[0])}, ${esc(auto.rejestracja)}. Badanie techniczne jest ważne do ${dataSlownie(auto.stanTechnicznyDo)} Umów wizytę na stacji kontroli pojazdów.`,
    przycisk: { tekst: 'Dodaj przypomnienie do kalendarza', akcja: 'kalendarz-stacja' }
  }];
}

/* „19.12.2026” → „12.12.2026” */
function tydzienWczesniej(ddmmrrrr) {
  const [d, m, r] = ddmmrrrr.split('.').map(Number);
  const t = new Date(Date.UTC(r, m - 1, d - 7));
  return `${String(t.getUTCDate()).padStart(2, '0')}.${String(t.getUTCMonth() + 1).padStart(2, '0')}.${t.getUTCFullYear()}`;
}

AKCJE['kalendarz-stacja'] = () => {
  const auto = Stan.osoba().dokumenty.find((d) => d.rodzaj === 'pojazd');
  if (!auto) return;
  pobierzKalendarz({
    plik: `stacja-kontroli-${auto.rejestracja.replace(/\s/g, '')}.ics`,
    uid: `stacja-kontroli-${auto.rejestracja.replace(/\s/g, '')}@prototyp.mobywatel`,
    /* przypomnienie tydzień przed końcem ważności: jest jeszcze czas na wizytę */
    data: tydzienWczesniej(auto.stanTechnicznyDo), godzina: '09:00', minuty: 30,
    tytul: `Umów badanie techniczne auta ${auto.rejestracja}`,
    opis: `${auto.model}. Badanie techniczne jest ważne do ${auto.stanTechnicznyDo}. Umów wizytę na stacji kontroli pojazdów.`,
    przypomnienie: `Za tydzień kończy się badanie techniczne auta ${auto.rejestracja}`
  });
  komunikat('Plik z przypomnieniem jest w Pobranych. Otwórz go, aby dodać termin do kalendarza.');
};

EKRANY.start = {
  tytul: () => 'Start',
  render() {
    const wImieniuOsoby = wImieniu();
    if (wImieniuOsoby) return startWImieniu(wImieniuOsoby);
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
        : ukryteNaStart(os, s) ? '' : stanPusty({ ikona: 'ok', ton: 'ok', tytul: 'Wszystkie Twoje sprawy są załatwione.', tresc: 'Gdy pojawi się ważny termin lub świadczenie, zobaczysz je tutaj.' })}
      ${ukryteNaStart(os, s)}
      ${upowCofnieteNaStart(os, s)}

      <div class="sekcja-z-linkiem"><h2 class="sekcja">Twoje dokumenty</h2><button class="link" data-akcja="wszystkie-dokumenty">Zobacz wszystkie</button></div>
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
