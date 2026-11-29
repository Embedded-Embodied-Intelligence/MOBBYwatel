/* Sprawy: sprawy w toku (oś czasu w szczegółach) oraz „Bliscy i upoważnienia” (nadane i otrzymane). */

function sprawyOsoby(osobaId) {
  return Stan.dane.sprawy.filter((s) => s.osoba === osobaId && DEFINICJE_SPRAW[s.id]);
}

EKRANY.sprawy = {
  tytul: () => 'Sprawy',
  render() {
    if (wImieniu()) return zakladkaWImieniu(wImieniu(), 'Sprawy');
    const os = Stan.osoba();
    const sprawy = sprawyOsoby(os.id);
    const nadane = Stan.dane.upowaznienie && Stan.dane.upowaznienie.od === os.id ? [Stan.dane.upowaznienie] : [];
    const otrzymane = Stan.dane.upowaznienie && Stan.dane.upowaznienie.dla === os.id ? [Stan.dane.upowaznienie] : [];

    const wToku = sprawy.length
      ? `<ul class="lista">${sprawy.map((sp) => {
          const def = DEFINICJE_SPRAW[sp.id];
          return `<li><button class="wiersz" data-akcja="otworz-sprawe" data-arg="${sp.id}">
            <span class="kolko">${ikona(def.ikona)}</span>
            <span class="tekst"><b>${esc(def.tytul)}</b><small>${ikona('zegar', 'ik-mala')}Teraz: ${esc(def.etap(sp))}</small></span>${ikona('dalej')}</button></li>`;
        }).join('')}</ul>`
      : stanPusty({ ikona: 'sprawy', tytul: 'Nie masz jeszcze spraw w toku.', tresc: 'Gdy wyślesz wniosek, zobaczysz tu, na jakim jest etapie.' });

    const upowaznijPrzycisk = os.id === 'halina'
      ? `<button class="przycisk glowny" data-akcja="start-upowaznienie">${ikona('bliscy')}Upoważnij bliską osobę</button>` : '';

    return `
      <h1 class="tytul" tabindex="-1">Sprawy</h1>
      <p class="podtytul">Sprawdzaj, na jakim etapie są Twoje wnioski. Nie musisz zapisywać numerów spraw ani dzwonić do urzędu.</p>

      <h2 class="sekcja">W toku</h2>
      ${wToku}

      <h2 class="sekcja" id="bliscy">Bliscy i upoważnienia</h2>
      <h3 class="podsekcja">Upoważnienia od Ciebie</h3>
      ${nadane.length ? listaUpowaznien(nadane, 'nadane') : stanPusty({
        ikona: 'bliscy',
        tytul: `Nikogo jeszcze nie ${rodz(os, 'upoważniłaś', 'upoważniłeś')}.`,
        tresc: 'Bliska osoba może za Ciebie odebrać receptę albo przeczytać pismo. Ty decydujesz, w czym pomaga i jak długo.',
        akcja: upowaznijPrzycisk
      })}
      <h3 class="podsekcja">Upoważnienia dla Ciebie</h3>
      ${otrzymane.length ? listaUpowaznien(otrzymane, 'otrzymane') : stanPusty({
        ikona: 'bliscy',
        tytul: 'Nikt Cię jeszcze nie upoważnił.',
        tresc: 'Gdy ktoś bliski Cię upoważni, zobaczysz tu sprawy, w których możesz pomóc.'
      })}`;
  }
};

/* ---------- szczegóły sprawy: numer, urząd, oś czasu (bez wpisywania numeru wniosku) ---------- */
EKRANY.sprawa = {
  tytul: ({ id }) => DEFINICJE_SPRAW[id]?.tytul || 'Sprawa',
  render({ id }) {
    const def = DEFINICJE_SPRAW[id];
    const sp = Stan.dane.sprawy.find((x) => x.id === id && x.osoba === Stan.dane.osoba);
    if (!def || !sp) return EKRANY.brak.render();
    return `
      <h1 class="tytul" tabindex="-1">${esc(def.tytul)}</h1>
      <p class="podtytul">${status('info', `Teraz: ${esc(def.etap(sp))}`)}</p>
      <div class="karta">${listaDanych([['Prowadzi sprawę', def.urzad], ['Numer sprawy', def.numer], ['Data wysłania', sp.wyslano]])}</div>
      <h2 class="sekcja">Postęp sprawy</h2>
      <div class="karta">${osCzasu(def.etapy(sp))}</div>
      ${def.dodatki ? def.dodatki(sp) : ''}`;
  }
};

/* z karty na Start: sprawa otwiera się w zakładce Sprawy (Wróć prowadzi do listy spraw) */
AKCJE['otworz-sprawe'] = (id) => Nav.idz('sprawa', { id }, { zakladka: 'sprawy' });

/* lista upowaznień: szczegóły i dziennik buduje przepływ 2 (Z-007) */
function listaUpowaznien(lista, rodzaj) {
  return `<ul class="lista">${lista.map((u) => {
    const kto = rodzaj === 'nadane' ? OSOBY[u.dla] : OSOBY[u.od];
    const aktywne = u.status === 'aktywne';
    return `<li><button class="wiersz" data-akcja="otworz-upowaznienie" data-arg="${rodzaj}">
      <span class="kolko">${ikona('bliscy')}</span>
      <span class="tekst"><b>${esc(kto.imie)} ${esc(kto.nazwisko)}</b><small>${aktywne ? `Ważne do ${esc(u.do)}` : 'Upoważnienie cofnięte'}</small></span>
      ${aktywne ? status('ok', 'Aktywne') : status('neutralny', 'Nieaktywne')}
    </button></li>`;
  }).join('')}</ul>`;
}
