/* „O prototypie” (z menu osoby): autorzy, fikcyjne dane, licencja wzorca. */

EKRANY['o-prototypie'] = {
  tytul: () => 'O prototypie',
  render: () => `
    <div class="o-prototypie-naglowek">
      <span class="znak" aria-hidden="true">m</span>
      <div>
        <h1 class="tytul" tabindex="-1">O prototypie</h1>
        <p class="drugorzedny-tekst">mObywatel, który przychodzi sam</p>
      </div>
    </div>

    <div class="karta">
      <p>To prototyp konkursowy na mObywatel Challenge 2026. Pokazuje, jak aplikacja może sama podsuwać gotowe sprawy, pomagać bliskim i chronić Twoje dane.</p>
      <p><b>Autorzy:</b> Kamil Piejko, Mateusz Grabowski.</p>
    </div>

    <div class="karta karta-sprawy uwaga odstep-gora">
      <span class="rodzaj"><span class="kolko">${ikona('info')}</span>Ważne</span>
      <p class="odstep-gora-maly">Wszystkie osoby i dane są fikcyjne. To nie jest oficjalna aplikacja mObywatel. Prototyp nie łączy się z żadnym rejestrem państwowym. Nie wpisuj w nim prawdziwych danych.</p>
    </div>

    <h2 class="sekcja">Jak działa pokaz</h2>
    <div class="karta">
      <p>W pokazie jest ${dzisSlownie().toLowerCase()} Zegar rusza o 10:14. Wszystkie terminy liczymy od tej daty.</p>
      <p>Osobę zmienisz w Panelu pokazu. Na komputerze panel jest obok telefonu. Na telefonie otworzysz go, gdy dotkniesz kółka z inicjałem w lewym górnym rogu. Tam też zaczniesz pokaz od nowa.</p>
    </div>

    <h2 class="sekcja">Licencja</h2>
    <div class="karta">
      <p>Prototyp powstał na podstawie kodu Janusza Cieszyńskiego. Autor udostępnił go na licencji MIT. Copyright (c) 2026 Janusz Cieszyński.</p>
      <p>Grafiki kart, ikony i znak w tym prototypie są własne. Nie używamy godła ani logo mObywatela.</p>
      <p class="drugorzedny-tekst">Pełny tekst licencji jest w pliku LICENSE dołączonym do prototypu.</p>
    </div>`
};
