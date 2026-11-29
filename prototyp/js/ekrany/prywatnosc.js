/* Prywatność: „Kto sprawdzał Twoje dane”, „Potwierdź tylko wiek 18+”, status zastrzeżenia PESEL. */

function wpisyDziennika(osobaId) {
  return osobaId === 'kacper' ? Stan.dane.dziennikDostepu.map((id) => DZIENNIK_DOSTEPU.find((w) => w.id === id)).filter(Boolean) : [];
}

EKRANY.prywatnosc = {
  tytul: () => 'Prywatność',
  render() {
    if (wImieniu()) return zakladkaWImieniu(wImieniu(), 'Prywatność');
    const os = Stan.osoba();
    const wpisy = wpisyDziennika(os.id);
    const pesel = os.peselZastrzezonyOd
      ? status('ok', `Zastrzeżony od ${esc(os.peselZastrzezonyOd)}`)
      : status('neutralny', 'Niezastrzeżony');

    return `
      <h1 class="tytul" tabindex="-1">Prywatność</h1>
      <p class="podtytul">Sprawdź, kto zaglądał do Twoich danych. Pokaż tylko wiek, bez reszty danych.</p>

      <ul class="lista">
        <li><button class="wiersz" data-akcja="start-dziennik">
          <span class="kolko">${ikona('oko')}</span>
          <span class="tekst"><b>Kto sprawdzał Twoje dane</b><small>${wpisy.length
            ? `${odmiana(wpisy.length, 'sprawdzenie', 'sprawdzenia', 'sprawdzeń')} w ostatnich 90 dniach`
            : 'Nikt ich nie sprawdzał w ostatnich 90 dniach'}</small></span>${ikona('dalej')}
        </button></li>
        <li><button class="wiersz" data-akcja="start-18plus">
          <span class="kolko">${ikona('kod')}</span>
          <span class="tekst"><b>Potwierdź tylko wiek 18+</b><small>Bez imienia, nazwiska i numeru PESEL</small></span>${ikona('dalej')}
        </button></li>
      </ul>

      <h2 class="sekcja">Zastrzeżenie numeru PESEL</h2>
      <div class="karta pesel-status">
        <span class="kolko">${ikona('klodka')}</span>
        <div class="tekst">
          <p class="pesel-numer">PESEL <span class="liczby">${esc(os.pesel)}</span></p>
          ${pesel}
        </div>
      </div>
      <p class="zrodlo">${ikona('rejestr', 'ik-mala')}Źródło danych: Rejestr zastrzeżeń numerów PESEL</p>`;
  }
};
