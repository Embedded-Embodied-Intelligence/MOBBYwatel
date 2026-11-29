/* Pisma: skrzynka pism urzędowych (e-Doręczenia) i treść pisma. */

const czyPrzeczytane = (os, p) => p.przeczytane || Stan.dane.przeczytanePisma.includes(`${os.id}:${p.id}`);

EKRANY.pisma = {
  tytul: () => 'Pisma',
  render() {
    const os = osobaPism();
    if (!os) return zakladkaWImieniu(wImieniu(), 'Pisma');
    const lista = os.pisma.length
      ? `<ul class="lista">${os.pisma.map((p) => `<li><button class="wiersz" data-akcja="otworz-pismo" data-arg="${p.id}">
          <span class="kolko">${ikona('pismo')}</span>
          <span class="tekst"><b>${esc(p.tytul)}</b><small>${esc(p.nadawca)} · ${esc(p.data)}</small></span>
          ${czyPrzeczytane(os, p) ? ikona('dalej') : status('info', 'Nowe')}
        </button></li>`).join('')}</ul>`
      : stanPusty({ ikona: 'pisma', tytul: 'Nie masz żadnych pism.', tresc: 'Gdy urząd wyśle Ci pismo, zobaczysz je tutaj i dostaniesz powiadomienie.' });
    return `
      <h1 class="tytul" tabindex="-1">Pisma</h1>
      <p class="podtytul">Pisma z urzędów przychodzą tu przez e-Doręczenia. ${os.adresDoreczen
        ? `${wImieniu() ? 'Adres mamy' : 'Twój adres'} do doręczeń elektronicznych: <span class="liczby">${esc(os.adresDoreczen)}</span>`
        : 'Nie masz jeszcze adresu do doręczeń elektronicznych.'}</p>
      ${lista}`;
  }
};

EKRANY.pismo = {
  tytul: ({ id }) => osobaPism()?.pisma.find((p) => p.id === id)?.tytul || 'Pismo',
  render({ id }) {
    const os = osobaPism();
    if (!os) return zakladkaWImieniu(wImieniu(), 'Pisma');
    const p = os.pisma.find((x) => x.id === id);
    if (!p) return EKRANY.brak.render();
    const wiersze = [['Od', p.nadawca], ['Data', p.data]];
    if (p.numer) wiersze.push(['Numer sprawy', p.numer]);
    if (p.kanal) wiersze.push(['Sposób doręczenia', p.kanal]);
    return `
      <h1 class="tytul" tabindex="-1">${esc(p.tytul)}</h1>
      <div class="karta">${listaDanych(wiersze)}</div>
      <div class="karta pismo-tresc odstep-gora">${p.tresc.map((a) => `<p>${esc(a)}</p>`).join('')}${p.podpis ? `<p class="pismo-podpis">${esc(p.podpis)}</p>` : ''}</div>
      ${p.id === 'um-lublin' ? `<div class="przyciski odstep-gora">
        <button class="przycisk glowny" data-akcja="wyjasnij-pismo" data-arg="${p.id}">${ikona('asystent')}Wyjaśnij prostym językiem</button>
      </div>` : ''}`;
  },
  po(korzen, { id }) {
    const os = osobaPism();
    if (!os) return;
    const klucz = `${os.id}:${id}`;
    const p = os.pisma.find((x) => x.id === id);
    /* Ewa w imieniu mamy: przeczytanie pisma trafia do dziennika Haliny (raz na pismo) */
    if (p && wImieniu() && !upow().dziennik.some((w) => w.pismo === p.id)) {
      setTimeout(() => {
        const kiedy = Czas.dataGodzina();
        Stan.zmien((s) => { s.upowaznienie.dziennik.unshift({ kiedy, pismo: p.id, tekst: `${Stan.osoba().imie} ${rodz(Stan.osoba(), 'przeczytała', 'przeczytał')} pismo z ${p.nadawcaDopelniacz}` }); });
      }, 0);
    }
    if (p && !wImieniu() && !czyPrzeczytane(os, p)) {   /* pismo otwarte przez Ewę zostaje nowe dla Haliny */
      /* oznaczenie jako przeczytane po narysowaniu ekranu (bez ponownego renderu w trakcie renderu) */
      setTimeout(() => Stan.zmien((s) => { if (!s.przeczytanePisma.includes(klucz)) s.przeczytanePisma.push(klucz); }), 0);
    }
  }
};
