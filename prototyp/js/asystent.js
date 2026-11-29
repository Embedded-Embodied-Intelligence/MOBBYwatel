/* Szuflada asystenta: pole tekstowe, chipy kontekstowe, odpowiedzi skryptowe (bez serwera i bez prawdziwego AI).
   Wzorem silnika rozmowy z mockup/core.js (say / chips / route), przycięty do spraw z pokazu.
   Asystent tylko wyjaśnia i prowadzi do karty sprawy. Nigdy sam nie wysyła wniosku i nie wywołuje Face ID. */

const Asystent = (() => {
  let rozmowa = [];        // [{ kto: 'ja' | 'asystent', html }]
  let oczekujace = 0;      // pytania czekające na odpowiedź („pisze…”)
  let sesja = 0;           // numer otwarcia szuflady: odpowiedź z zamkniętej rozmowy nie trafia do nowej
  let wpis = '';

  /* osoba, której sprawy dotyczy rozmowa (Halina, gdy Ewa działa w jej imieniu) */
  const ktoSprawy = () => osobaPism();
  const wImieniuMamy = () => typeof wImieniu === 'function' && !!wImieniu();

  /* ---------- odpowiedzi ---------- */
  /* przycisk w odpowiedzi: zamyka szufladę i prowadzi do sprawy; kalendarz zostawia szufladę otwartą */
  const przycisk = (tekst, akcja, arg = '') => (akcja.startsWith('kalendarz-')
    ? `<button class="przycisk drugi" data-akcja="${akcja}"${arg ? ` data-arg="${esc(arg)}"` : ''}>${ikona('pobierz')}${esc(tekst)}</button>`
    : `<button class="przycisk drugi" data-akcja="asystent-idz" data-arg="${esc(`${akcja}|${arg}`)}">${esc(tekst)}</button>`);

  function odpowiedzPismo() {
    const os = ktoSprawy();
    if (!os) return '<p>Twoje upoważnienie nie obejmuje pism mamy. Poproś mamę, żeby je dodała.</p>';
    const p = os.pisma.find((x) => x.doplata);
    if (!p) {
      const u = Stan.dane.upowaznienie;
      if (u && u.status === 'aktywne' && u.dla === Stan.dane.osoba && !wImieniuMamy()) {
        return `<p>Mama upoważniła Cię do pomocy. Jej pisma i recepty zobaczysz po wybraniu „Działaj w imieniu mamy”.</p>
          ${przycisk('Działaj w imieniu mamy', 'dzialaj-w-imieniu')}`;
      }
      return `<p>Nie masz nowych pism, które trzeba wyjaśnić.</p><p>Gdy urząd wyśle Ci pismo, pomogę je zrozumieć.</p>`;
    }
    const mama = wImieniuMamy();
    if (mama && !Stan.dane.upowaznienie.dziennik.some((w) => w.wyjasnienie === p.id)) dopiszDoDziennika(`${Stan.osoba().imie} ${rodz(Stan.osoba(), 'poprosiła', 'poprosił')} asystenta o wyjaśnienie pisma z ${p.nadawcaDopelniacz}`, { wyjasnienie: p.id });
    return `
      <p class="asystent-tytul">Pismo z ${esc(p.nadawcaDopelniacz)} prostym językiem</p>
      <ol class="wyjasnienie">
        <li>${mama ? 'Mama musi' : 'Musisz'} dopłacić ${kwota(p.doplata)} podatku od mieszkania.</li>
        <li>Urząd przeliczył podatek na 2026 r.: teraz ${kwota(p.podatekPo)}, wcześniej ${kwota(p.podatekPrzed)}.</li>
        <li>Powód: w rejestrze mieszkanie ma ${esc(p.powierzchniaPo)}\u00a0m², a nie ${esc(p.powierzchniaPrzed)}\u00a0m².</li>
      </ol>
      <p class="termin-wyjasnienia">${ikona('kalendarz', 'ik-mala')}Zapłać ${kwota(p.doplata)} do ${dataSlownie(p.terminDoplaty)} Przelewem albo w kasie urzędu.</p>
      ${przycisk('Dodaj termin do kalendarza', 'kalendarz-pismo', p.id)}
      <p class="drugorzedny-tekst">${mama
        ? `Jeśli mama się nie zgadza, może się odwołać do ${dataSlownie(p.terminDoplaty)}`
        : `Jeśli się nie zgadzasz, odwołaj się do ${dataSlownie(p.terminDoplaty)} Odwołanie wyślij przez ${esc(p.nadawcaDopelniacz)}.`}</p>`;
  }

  function odpowiedz800() {
    const os = Stan.osoba();
    const sw = SWIADCZENIE_800;
    if (os.id !== 'marta' || wImieniuMamy()) {
      return `<p>800+ to świadczenie na każde dziecko do 18 lat. ZUS wypłaca je co miesiąc.</p>
        <p>Gdy urodzi Ci się dziecko, pokażę Ci gotowy wniosek na ekranie Start.</p>`;
    }
    if (Stan.dane.wniosek800 === 'wyslany') {
      return `<p>ZUS sprawdza Twój wniosek o 800+ dla Zofii. Zwykle trwa to kilka dni.</p>
        <p>ZUS planuje pierwszy przelew, ${kwota(sw.pierwszaWyplata)}, do ${dataSlownie(sw.planowanyPrzelew)} Potem dostaniesz ${kwota(sw.kwota)} co miesiąc.</p>
        ${przycisk('Zobacz postęp sprawy', 'otworz-sprawe', '800plus')}`;
    }
    return `<p>Najpierw wyślij wniosek. Masz czas do ${dataSlownie(sw.terminWyrownania)}</p>
      <p>Jeśli wyślesz go teraz, ZUS planuje pierwszy przelew, ${kwota(sw.pierwszaWyplata)}, do ${dataSlownie(sw.planowanyPrzelew)}</p>
      ${przycisk('Sprawdź wniosek o 800+', 'start-800')}
      <p class="drugorzedny-tekst">Sprawdź dane i wyślij wniosek. Ja niczego nie wysyłam.</p>`;
  }

  function odpowiedzOdciski() {
    const os = Stan.osoba();
    const w = Stan.dane.wniosekDowod;
    const ogolne = `<p>Odciski palców składasz w urzędzie gminy po wysłaniu wniosku o dowód. Wizyta trwa około 5 minut.</p>
      <p>Masz na to 30 dni od wysłania wniosku. Zabierz obecny dowód osobisty.</p>`;
    if (os.id !== 'jan' || wImieniuMamy()) return ogolne;
    if (w.status === 'wyslany' && w.poWizycie) {
      return `<p>Odciski palców już ${rodz(os, 'złożyłaś', 'złożyłeś')}. Twój nowy dowód jest gotowy do odbioru.</p>
        <p>Odbierz go w Urzędzie Miasta Krakowa, ${esc(urzadWniosku(w).adres)}. Zabierz obecny dowód osobisty.</p>
        ${przycisk('Zobacz postęp sprawy', 'otworz-sprawe', 'dowod')}`;
    }
    if (w.status === 'wyslany' && w.wizyta) {
      const u = urzadDowodu(w.wizyta.urzad);
      return `<p>Złóż odciski palców ${wTerminie(w.wizyta)}. ${esc(u.nazwa)}, ${esc(u.adres)}, ${esc(u.stanowisko)}.</p>
        <p>Wizyta trwa około 5 minut. Zabierz obecny dowód osobisty.</p>
        ${przycisk('Dodaj wizytę do kalendarza', 'kalendarz-dowod')}`;
    }
    if (w.status === 'wyslany') {
      return `<p>Złóż odciski palców do ${dataSlownie(WNIOSEK_DOWOD.terminOstateczny)} Bez tego wniosek wygaśnie.</p>
        ${przycisk('Zarezerwuj termin', 'zmien-termin-dowod')}`;
    }
    return `${ogolne}<p>Twój dowód wygasa ${dataSlownie(dowodJana().waznyDo)} Najpierw złóż wniosek. Termin wizyty wybierzesz w nim.</p>
      ${przycisk('Złóż wniosek o nowy dowód', 'start-dowod')}`;
  }

  /* sprawy mamy w zakresie upoważnienia (jak na jej ekranie Start) */
  function kartyWImieniu() {
    const u = Stan.dane.upowaznienie;
    const kto = wImieniu();
    const karty = [];
    if (u.zakres.includes('recepty') && kto.eRecepta) karty.push({ tytul: `e-Recepta: ${kto.eRecepta.lek}`, przycisk: { akcja: 'recepta-qr' } });
    if (u.zakres.includes('pisma')) kto.pisma.forEach((p) => karty.push({ tytul: `Pismo z ${p.nadawcaDopelniacz}`, przycisk: { akcja: 'otworz-pismo', arg: p.id } }));
    return karty;
  }

  /* spoza zakresu: mówi, czego nie wie, i proponuje karty spraw osoby; przycisk nazywa sprawę (uwagi 009) */
  /* krótka nazwa sprawy z karty (pole `nazwa`), a gdy jej nie ma: tytuł karty bez znaczników */
  const nazwaSprawy = (k) => k.nazwa || k.tytul.replace(/<[^>]+>/g, '').replace(/&[a-z]+;|&#\d+;/g, (e) => ({ '&amp;': '&', '&quot;': '"', '&#39;': "'" }[e] || ''));
  function odpowiedzNieWiem() {
    const os = Stan.osoba();
    const karty = wImieniuMamy() ? kartyWImieniu() : kartyNaStart(os, Stan.dane);
    return `<p>Nie wiem tego. Pomagam w sprawach, które widzisz w aplikacji.</p>
      ${karty.length
        ? `<p>Może chodzi Ci o jedną z nich?</p><div class="przyciski">${karty.map((k) => przycisk(nazwaSprawy(k), k.przycisk.akcja, k.przycisk.arg || '')).join('')}</div>`
        : '<p>Spróbuj zapytać inaczej albo wybierz jedną z podpowiedzi.</p>'}`;
  }

  const REGULY = [
    { wzor: /800|osiemset|zofi|świadcz|swiadcz|zus|wyp[lł]at/i, odp: odpowiedz800 },
    { wzor: /pism|psim|decyz|podat|urz[aą]d miasta/i, odp: odpowiedzPismo },
    { wzor: /odci[sk]|dow[oóu]d|wizyt|termin w urz/i, odp: odpowiedzOdciski },
    { wzor: /recept|aptek|lek[ui]?\b/i, odp: odpowiedzRecepta },
    { wzor: /przegl[aą]d|stacj[aie] kontroli|techniczn/i, odp: odpowiedzStacja },
    { wzor: /co obejmuje|zakres upowa/i, odp: odpowiedzZakres },
    { wzor: /18\+?|(^|[^\p{L}])wiek|pełnolet|pelnolet|alkohol|piw[oa]/iu, odp: () => `<p>Wiek 18+ potwierdzisz bez pokazywania imienia i numeru PESEL.</p>${przycisk('Potwierdź tylko wiek 18+', 'start-18plus')}` },
    { wzor: /kto (sprawdza|zagl)|dziennik|uodo|moje dane/i, odp: () => `<p>W zakładce Prywatność zobaczysz, kto sprawdzał Twoje dane w rejestrach i po co.</p>${przycisk('Zobacz, kto sprawdzał', 'start-dziennik')}` },
    { wzor: /upowa|pełnomoc|pelnomoc|córk|cork|pom[oó]c mamie/i, odp: () => (Stan.osoba().id === 'halina'
      ? `<p>Bliska osoba może za Ciebie odbierać e-recepty i czytać pisma z urzędów. Nigdy nie musisz podawać jej swojego kodu PIN.</p>${przycisk('Upoważnij bliską osobę', 'start-upowaznienie')}`
      : '<p>Bliska osoba może Cię upoważnić w swojej aplikacji. Zobaczysz to w zakładce Sprawy, w części „Bliscy i upoważnienia”.</p>') }
  ];

  /* ---------- odpowiedzi na chipy dopasowane do osoby (D-21) ---------- */
  function odpowiedzRecepta() {
    if (wImieniuMamy()) {
      const r = wImieniu().eRecepta;
      return `<p>W aptece podaj kod ${esc(r.kod)} i numer PESEL mamy. Możesz też pokazać kod QR.</p>
        <p>Lek ${esc(r.lek)} odbierzesz do ${dataSlownie(r.waznaDo)}</p>${przycisk('Pokaż kod QR w aptece', 'recepta-qr')}`;
    }
    const os = Stan.osoba();
    return `<p>W aptece podaj kod e-recepty i swój numer PESEL. Kod masz w SMS-ie albo w aplikacji.</p>
      <p>Bliska osoba z Twoim upoważnieniem może odebrać lek za Ciebie.</p>
      ${os.id === 'halina' && !upowAktywne() ? przycisk('Upoważnij bliską osobę', 'start-upowaznienie') : ''}`;
  }

  function odpowiedzZakres() {
    const u = Stan.dane.upowaznienie;
    const aktywne = u && u.status === 'aktywne';
    const lista = aktywne ? nazwyZakresu(u.zakres).join(', ').toLowerCase() : '';
    const wylaczenia = '<p>Nikt z tym upoważnieniem nie weźmie kredytu, nie sprzeda mieszkania ani nie zajrzy do konta w banku.</p>';
    if (Stan.osoba().id === 'halina') {
      return aktywne
        ? `<p>Ewa może pomagać Ci w sprawach: ${lista}. Upoważnienie działa do ${dataSlownie(u.do)}</p>${wylaczenia}${przycisk('Zobacz dziennik działań Ewy', 'dziennik-upow')}`
        : `<p>Upoważnienie obejmuje tylko sprawy, które zaznaczysz: recepty, pisma urzędowe albo sprawy w gminie.</p>${wylaczenia}${przycisk('Upoważnij bliską osobę', 'start-upowaznienie')}`;
    }
    if (aktywne && u.dla === Stan.dane.osoba) {
      return `<p>Mama upoważniła Cię do spraw: ${lista}. Upoważnienie działa do ${dataSlownie(u.do)}</p>${wylaczenia}
        ${wImieniuMamy() ? '' : przycisk('Działaj w imieniu mamy', 'dzialaj-w-imieniu')}`;
    }
    return '<p>Nikt Cię jeszcze nie upoważnił. Gdy ktoś bliski to zrobi, zobaczysz to w zakładce Sprawy.</p>';
  }

  function odpowiedzStacja() {
    const auto = Stan.osoba().dokumenty.find((d) => d.rodzaj === 'pojazd');
    if (!auto) return '<p>Nie masz w aplikacji żadnego pojazdu.</p>';
    return `<p>Badanie techniczne auta ${esc(auto.rejestracja)} jest ważne do ${dataSlownie(auto.stanTechnicznyDo)}</p>
      <p>Umów wizytę na dowolnej stacji kontroli pojazdów. Wynik trafi do rejestru, nie musisz go nigdzie zgłaszać.</p>
      ${przycisk('Dodaj przypomnienie do kalendarza', 'kalendarz-stacja')}`;
  }

  function odpowiedzKonto() {
    if (Stan.dane.wniosek800 === 'wyslany') return '<p>Wniosek jest już w ZUS. Zmianę konta zgłosisz bezpośrednio w ZUS.</p>';
    return `<p>Numer konta zmienisz we wniosku o 800+. Wybierz „Zmień konto” i wpisz 26 cyfr.</p>
      <p>Konto musi należeć do Ciebie.</p>${przycisk('Sprawdź wniosek o 800+', 'start-800')}`;
  }

  function odpowiedzDaneZofii() {
    return `<p>Dane Zofii pochodzą z aktu urodzenia. Jeśli się nie zgadzają, poproś o poprawkę w Urzędzie Stanu Cywilnego.</p>
      <p>Po poprawce dane zmienią się we wniosku same. Wyślij go do ${dataSlownie(SWIADCZENIE_800.terminWyrownania)}</p>`;
  }

  const odpowiedzDziennik = () => `<p>W zakładce Prywatność zobaczysz, kto sprawdzał Twoje dane w rejestrach i po co.</p>${przycisk('Zobacz, kto sprawdzał', 'start-dziennik')}`;
  const odpowiedz18 = () => `<p>Wiek 18+ potwierdzisz bez pokazywania imienia i numeru PESEL. Kod działa 60 sekund.</p>${przycisk('Potwierdź tylko wiek 18+', 'start-18plus')}`;
  const odpowiedzUodo = () => `<p>Otwórz wpis w „Kto sprawdzał Twoje dane” i wybierz „Zgłoś to sprawdzenie do UODO”.</p>
    <p>Zgłoszenie trafi do Urzędu Ochrony Danych Osobowych (UODO).</p>${przycisk('Zobacz, kto sprawdzał', 'start-dziennik')}`;

  function odpowiedzZdjecie() {
    const wyslany = Stan.dane.wniosekDowod.status === 'wyslany';
    return `<p>Zdjęcie do dowodu: twarz na wprost, jasne jednolite tło, dobra ostrość, bez cieni.</p>
      <p>${wyslany ? 'Twój wniosek ma już dobre zdjęcie.' : 'Sprawdzimy zdjęcie we wniosku, zanim go wyślesz.'}</p>
      ${wyslany ? '' : przycisk('Złóż wniosek o nowy dowód', 'start-dowod')}`;
  }

  function odpowiedzOdbior() {
    const w = Stan.dane.wniosekDowod;
    if (w.status !== 'wyslany') {
      return `<p>Najpierw złóż wniosek i odciski palców. Dowód będzie gotowy do 30 dni po wizycie.</p>${przycisk('Złóż wniosek o nowy dowód', 'start-dowod')}`;
    }
    if (w.poWizycie) return odpowiedzOdciski();
    return `<p>Dowód będzie gotowy do 30 dni po wizycie na odciski palców. Wyślemy Ci powiadomienie.</p>${przycisk('Zobacz postęp sprawy', 'otworz-sprawe', 'dowod')}`;
  }

  const PODPOWIEDZI = {
    pismo: { tekst: 'Wyjaśnij pismo', odp: odpowiedzPismo },
    800: { tekst: 'Kiedy dostanę 800+?', odp: odpowiedz800 },
    odciski: { tekst: 'Jak złożyć odciski palców?', odp: odpowiedzOdciski },
    recepta: { tekst: 'Jak odebrać receptę?', odp: odpowiedzRecepta },
    zakres: { tekst: 'Co obejmuje upoważnienie?', odp: odpowiedzZakres },
    stacja: { tekst: 'Kiedy zrobić badanie techniczne?', odp: odpowiedzStacja },
    konto: { tekst: 'Jak zmienić konto do wypłaty?', odp: odpowiedzKonto },
    daneZofii: { tekst: 'Co, jeśli dane Zofii się nie zgadzają?', odp: odpowiedzDaneZofii },
    dziennik: { tekst: 'Kto sprawdzał moje dane?', odp: odpowiedzDziennik },
    wiek18: { tekst: 'Jak pokazać tylko wiek 18+?', odp: odpowiedz18 },
    uodo: { tekst: 'Jak zgłosić sprawdzenie do UODO?', odp: odpowiedzUodo },
    zdjecie: { tekst: 'Jakie zdjęcie do dowodu?', odp: odpowiedzZdjecie },
    odbior: { tekst: 'Kiedy odbiorę nowy dowód?', odp: odpowiedzOdbior }
  };

  /* chipy zależą od osoby i kontekstu (D-21): asystent podpowiada sprawy, które ta osoba naprawdę ma */
  function podpowiedzi() {
    const zestaw = wImieniuMamy() ? ['pismo', 'recepta', 'zakres'] : {
      marta: ['800', 'konto', 'daneZofii'],
      halina: ['pismo', 'recepta', 'zakres'],
      ewa: ['pismo', 'stacja', 'zakres'],
      kacper: ['dziennik', 'wiek18', 'uodo'],
      jan: ['odciski', 'zdjecie', 'odbior']
    }[Stan.osoba().id];
    return zestaw.map((id) => ({ id, ...PODPOWIEDZI[id] }));
  }

  /* ---------- widok ---------- */
  const dymek = (m) => `<li class="dymek ${m.kto === 'ja' ? 'moj-dymek' : 'asystent-dymek'}">${m.kto === 'ja' ? '<span class="niewidoczne">Ty: </span>' : '<span class="niewidoczne">Asystent: </span>'}${m.html}</li>`;
  const DYMEK_PISZE = '<li class="dymek asystent-dymek pisze"><span class="niewidoczne">Asystent pisze</span><i></i><i></i><i></i></li>';

  function tresc() {
    return `
      <div class="asystent">
        <ol class="rozmowa" role="log" aria-live="polite" aria-label="Rozmowa z asystentem">
          <li class="dymek asystent-dymek"><p>Dzień dobry. Wyjaśnię Ci pismo, termin albo sprawę. Niczego nie wysyłam za Ciebie.</p></li>
          ${rozmowa.map(dymek).join('')}
          ${oczekujace ? DYMEK_PISZE : ''}
        </ol>
        <div class="chipy" role="group" aria-label="Podpowiedzi">
          ${podpowiedzi().map((p) => `<button class="chip" data-akcja="asystent-podpowiedz" data-arg="${p.id}">${esc(p.tekst)}</button>`).join('')}
          <button class="chip chip-drugi" data-akcja="asystent-mikrofon">${ikona('mikrofon')}Mów zamiast pisać</button>
        </div>
        <form class="asystent-pole" data-formularz="asystent-pytanie" novalidate>
          <label class="etykieta-pola" for="asystent-wpis">Twoje pytanie</label>
          <div class="asystent-wiersz">
            <input class="pole" id="asystent-wpis" autocomplete="off" value="${esc(wpis)}">
            <button class="przycisk glowny przycisk-wyslij" type="submit">Wyślij${ikona('wyslij')}</button>
          </div>
        </form>
      </div>`;
  }

  /* nowe wiadomości są dopisywane do tego samego regionu role=log (czytnik ogłasza każdą raz),
     bez przerysowania szuflady (nie znika wpisywany tekst) */
  function dopisz(m) {
    rozmowa.push(m);
    const ol = $('#warstwy .rozmowa');
    if (!ol) return;
    ol.querySelector('.pisze')?.remove();
    ol.insertAdjacentHTML('beforeend', dymek(m));
    const li = ol.lastElementChild;
    twardeSpacje(li);
    if (oczekujace) ol.insertAdjacentHTML('beforeend', DYMEK_PISZE);
    pokaz(li, m.kto === 'asystent');
  }

  /* przewinięcie: pytanie i krótką odpowiedź pokazujemy w całości; długą odpowiedź od jej początku */
  function pokaz(li, odPoczatku) {
    const t = $('#warstwy .arkusz-tresc');
    if (!t || !li) return;
    const gora = li.offsetTop - t.offsetTop - 8;
    t.scrollTop = odPoczatku && li.offsetHeight > t.clientHeight * 0.6 ? gora : t.scrollHeight;
  }

  function zapytaj(pytanie, odp) {
    const nr = sesja;
    oczekujace++;
    dopisz({ kto: 'ja', html: `<p>${esc(pytanie)}</p>` });
    setTimeout(() => {
      if (nr !== sesja) return;   /* szuflada zamknięta albo otwarta od nowa: odpowiedź przepada */
      oczekujace--;
      const regula = odp || REGULY.find((r) => r.wzor.test(pytanie))?.odp || odpowiedzNieWiem;
      dopisz({ kto: 'asystent', html: regula() });
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 600);
  }

  function otworz(pytanie, odp) {
    sesja++;
    rozmowa = [];
    oczekujace = 0;
    wpis = '';
    Arkusz.otworz({ tytul: 'Asystent', dopisek: 'Wyjaśnia, nie wysyła wniosków', tresc, bezOdswiezania: true, poZamknieciu: () => { sesja++; } });
    $('#asystent-wpis')?.focus({ preventScroll: true });
    if (pytanie) zapytaj(pytanie, odp);
  }

  /* wpisywany tekst przetrwa przerysowanie szuflady po zmianie stanu */
  document.addEventListener('input', (e) => { if (e.target.id === 'asystent-wpis') wpis = e.target.value; });

  AKCJE.asystent = () => otworz();
  AKCJE['wyjasnij-pismo'] = () => otworz('Wyjaśnij pismo', odpowiedzPismo);
  AKCJE['asystent-podpowiedz'] = (id) => {
    const p = PODPOWIEDZI[id];
    if (p) zapytaj(p.tekst, p.odp);
  };
  AKCJE['asystent-pytanie'] = (arg, form) => {
    const pole = form.querySelector('input');
    const pytanie = pole.value.trim();
    if (!pytanie) { pole.focus(); return; }
    pole.value = '';
    wpis = '';
    zapytaj(pytanie);
    $('#asystent-wpis')?.focus({ preventScroll: true });
  };
  /* w kontekście mamy asystent prowadzi tylko do jej spraw; inne sprawy otwiera po powrocie do siebie */
  const AKCJE_KONTEKSTU = ['recepta-qr', 'otworz-pismo', 'wyjasnij-pismo', 'dzialaj-w-imieniu', 'wroc-do-siebie'];
  AKCJE['asystent-idz'] = (arg) => {
    const [akcja, cel] = arg.split('|');
    Arkusz.zamknij();
    if (wImieniuMamy() && !AKCJE_KONTEKSTU.includes(akcja)) AKCJE['wroc-do-siebie']();
    AKCJE[akcja]?.(cel || undefined);
  };
  AKCJE['asystent-mikrofon'] = () => komunikat('W pokazie asystent przyjmuje tylko pytania pisane.');

  /* przypomnienie o terminie dopłaty z pisma */
  AKCJE['kalendarz-pismo'] = (id) => {
    const p = ktoSprawy()?.pisma.find((x) => x.id === id);
    if (!p) return;
    pobierzKalendarz({
      plik: `termin-${p.terminDoplaty.split('.').reverse().join('-')}.ics`,
      uid: `${p.numer.replace(/[^\w]/g, '-')}@prototyp.mobywatel`,
      data: p.terminDoplaty, godzina: '09:00', minuty: 15,
      tytul: `Dopłata podatku od nieruchomości: ${kwota(p.doplata)}`,
      opis: `Decyzja ${p.numer}. Zapłać przelewem albo w kasie ${p.nadawcaDopelniacz}.`,
      przypomnienie: `Jutro termin dopłaty podatku: ${kwota(p.doplata)}`
    });
    komunikat('Plik z terminem jest w Pobranych. Otwórz go, aby dodać termin do kalendarza.');
  };

  return { otworz };
})();
