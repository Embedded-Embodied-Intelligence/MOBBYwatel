/* Dane pokazu: osoby, dokumenty, pisma, dziennik dostępu (AUDYT B5). Wszystko fikcyjne.
   Numery PESEL, dowodów i IBAN mają poprawne sumy kontrolne (testy/jednostkowe/dane.test.mjs).
   Data pokazu jest zamrożona: sobota 28.11.2026, 10:14 (SPEC rozdz. 4). */

const DATA_POKAZU = { rok: 2026, miesiac: 11, dzien: 28, godzina: 10, minuta: 14 };

/* „dd.mm.rrrr” → liczba dni od daty pokazu (różnica dat kalendarzowych, bez wpływu zmiany czasu) */
function dniOdPokazu(ddmmrrrr) {
  const [d, m, r] = ddmmrrrr.split('.').map(Number);
  const cel = Date.UTC(r, m - 1, d);
  const dzis = Date.UTC(DATA_POKAZU.rok, DATA_POKAZU.miesiac - 1, DATA_POKAZU.dzien);
  return Math.round((cel - dzis) / 86400000);
}

/* 800+ za miesiąc narodzin: proporcjonalnie do dni, zaokrąglone w górę do 10 groszy */
function wyrownanie800(dataUrodzenia, kwota = 800) {
  const [d, m, r] = dataUrodzenia.split('.').map(Number);
  const dniWMiesiacu = new Date(Date.UTC(r, m, 0)).getUTCDate();
  const dni = dniWMiesiacu - d + 1;
  return Math.ceil(kwota / dniWMiesiacu * dni * 10) / 10;
}

const ZOFIA = {
  imie: 'Zofia', nazwisko: 'Kowalczyk', pesel: '26311230521', dataUrodzenia: '12.11.2026',
  miejsceUrodzenia: 'Warszawa', aktUrodzenia: '1465011/00/AU/2026/49210'
};

const SWIADCZENIE_800 = {
  kwota: 800,
  pierwszaWyplata: wyrownanie800(ZOFIA.dataUrodzenia),
  miesiacPierwszejWyplaty: 'listopad 2026',
  okresDo: '31.05.2027',
  terminWyrownania: '12.02.2027',
  planowanyPrzelew: '20.12.2026',
  nrSprawy: 'ZUS/SW/2026/084921'
};

const OSOBY = {
  marta: {
    id: 'marta', imie: 'Marta', nazwisko: 'Kowalczyk', wolacz: 'Marto', dopelniacz: 'Marty Kowalczyk', plec: 'K', wiek: 35,
    miasto: 'Warszawa', opisPokazu: 'Urodziła córkę Zofię 12 listopada',
    pesel: '91041241824', dataUrodzenia: '12.04.1991', miejsceUrodzenia: 'Warszawa',
    adresDoreczen: 'AE:PL-41209-88314-KOWAL-26',
    konto: { iban: 'PL77102010260000000012345678', bank: 'PKO Bank Polski' },
    dziecko: ZOFIA,
    prosciejNaStart: false,
    dokumenty: [
      { id: 'mdowod', rodzaj: 'mdowod', nazwa: 'mDowód', forma: 'm', numer: 'MDW 919402',
        dowodOsobisty: 'CZE 148219', waznyDo: '18.06.2031' },
      { id: 'prawojazdy', rodzaj: 'prawojazdy', nazwa: 'mPrawo jazdy', forma: 'n', kategorie: 'B', waznyDo: '19.01.2033' },
      { id: 'pojazd', rodzaj: 'pojazd', nazwa: 'Pojazd', forma: 'n', rejestracja: 'WA 4829K', model: 'Toyota Yaris, 2019',
        ocDo: '03.04.2027', stanTechnicznyDo: '21.09.2027' }
    ],
    pisma: [
      { id: 'usc-zofia', nadawca: 'Urząd Stanu Cywilnego m.st. Warszawy', data: '13.11.2026', przeczytane: true,
        tytul: 'Zofia ma akt urodzenia i numer PESEL',
        tresc: [
          'Zarejestrowaliśmy urodzenie Zofii Kowalczyk. Numer aktu urodzenia: 1465011/00/AU/2026/49210.',
          'Zofia ma już numer PESEL: 26311230521. Odpis skrócony aktu urodzenia wysłaliśmy na Twój adres do doręczeń elektronicznych.'
        ] }
    ]
  },

  halina: {
    id: 'halina', imie: 'Halina', nazwisko: 'Wiśniewska', wolacz: 'Halino', dopelniacz: 'Haliny Wiśniewskiej', plec: 'K', wiek: 81,
    miasto: 'Lublin', opisPokazu: 'Upoważnia córkę Ewę do pomocy',
    pesel: '45021910428', dataUrodzenia: '19.02.1945', miejsceUrodzenia: 'Lublin',
    adresDoreczen: 'AE:PL-19450-21910-WISNI-45',
    prosciejNaStart: true,
    eRecepta: { kod: '4829', lek: 'Betaloc ZOK 50 mg', lekarz: 'dr A. Kowalska', data: '26.11.2026', waznaDo: '26.12.2026' },
    dokumenty: [
      { id: 'mdowod', rodzaj: 'mdowod', nazwa: 'mDowód', forma: 'm', numer: 'MDW 384011',
        dowodOsobisty: 'CAX 420931', waznyDo: '04.09.2029' },
      { id: 'emeryt', rodzaj: 'emeryt', nazwa: 'Legitymacja emeryta-rencisty', forma: 'f', organ: 'ZUS', waznyDo: 'bezterminowo' }
    ],
    pisma: [
      { id: 'um-lublin', nadawca: 'Urząd Miasta Lublin', nadawcaDopelniacz: 'Urzędu Miasta Lublin', data: '26.11.2026', przeczytane: false,
        numer: 'FN-PN.3120.4417.2026', kanal: 'e-Doręczenia',
        tytul: 'Decyzja w sprawie podatku od nieruchomości na 2026 r.',
        doplata: 6, podatekPrzed: 60, podatekPo: 66, terminDoplaty: '10.12.2026', powierzchniaPrzed: '48,20', powierzchniaPo: '52,70',
        tresc: [
          'Na podstawie przepisów ustawy z dnia 12 stycznia 1991 r. o podatkach i opłatach lokalnych oraz ustawy z dnia 29 sierpnia 1997 r. – Ordynacja podatkowa, po przeprowadzeniu postępowania podatkowego, Prezydent Miasta Lublin orzeka: zmienić decyzję nr FN-PN.3120.0981.2026 z dnia 16.02.2026 r. w sprawie wymiaru podatku od nieruchomości na rok 2026, wydaną dla Pani Haliny Wiśniewskiej, i ustalić wysokość podatku w kwocie 66,00\u00a0zł (dotychczas 60,00\u00a0zł).',
          'W związku z aktualizacją danych ewidencji gruntów i budynków powierzchnia użytkowa lokalu mieszkalnego stanowiąca podstawę opodatkowania uległa zmianie z 48,20\u00a0m² na 52,70\u00a0m², co skutkuje podwyższeniem wysokości zobowiązania podatkowego.',
          'Różnicę w kwocie 6,00\u00a0zł należy uiścić w terminie 14\u00a0dni od dnia doręczenia niniejszej decyzji, przelewem na rachunek bankowy Urzędu Miasta Lublin wskazany w pouczeniu albo w kasie Urzędu.',
          'Od niniejszej decyzji przysługuje odwołanie do Samorządowego Kolegium Odwoławczego w Lublinie, za pośrednictwem Prezydenta Miasta Lublin, w terminie 14\u00a0dni od dnia jej doręczenia.'
        ],
        podpis: 'Z upoważnienia Prezydenta Miasta Lublin · Anna Wróblewska, Kierownik Referatu Wymiaru Podatków, Wydział Podatków · Dokument podpisany kwalifikowanym podpisem elektronicznym' }
    ]
  },

  ewa: {
    id: 'ewa', imie: 'Ewa', nazwisko: 'Nowak', wolacz: 'Ewo', dopelniacz: 'Ewy Nowak', plec: 'K', wiek: 57,
    miasto: 'Lublin', opisPokazu: 'Pomaga mamie, Halinie Wiśniewskiej',
    pesel: '69082351222', dataUrodzenia: '23.08.1969', miejsceUrodzenia: 'Lublin',
    adresDoreczen: 'AE:PL-69082-35122-NOWAK-69',
    prosciejNaStart: false,
    dokumenty: [
      { id: 'mdowod', rodzaj: 'mdowod', nazwa: 'mDowód', forma: 'm', numer: 'MDW 855218',
        dowodOsobisty: 'DBD 873104', waznyDo: '11.10.2033' },
      { id: 'nauczyciel', rodzaj: 'nauczyciel', nazwa: 'Legitymacja nauczyciela', forma: 'f', szkola: 'Szkoła Podstawowa nr 7 w Lublinie', waznyDo: '31.08.2027' },
      { id: 'prawojazdy', rodzaj: 'prawojazdy', nazwa: 'mPrawo jazdy', forma: 'n', kategorie: 'B', waznyDo: '07.05.2034' },
      { id: 'pojazd', rodzaj: 'pojazd', nazwa: 'Pojazd', forma: 'n', rejestracja: 'LU 5903C', model: 'Škoda Octavia, 2017',
        ocDo: '14.06.2027', stanTechnicznyDo: '19.12.2026' }
    ],
    pisma: []
  },

  kacper: {
    id: 'kacper', imie: 'Kacper', nazwisko: 'Zieliński', wolacz: 'Kacprze', dopelniacz: 'Kacpra Zielińskiego', plec: 'M', wiek: 20,
    miasto: 'Gdańsk', opisPokazu: 'Sprawdza, kto zaglądał do jego danych',
    pesel: '06260562719', dataUrodzenia: '05.06.2006', miejsceUrodzenia: 'Gdańsk',
    peselZastrzezonyOd: '14.08.2026',
    adresDoreczen: 'AE:PL-06260-56271-ZIELI-06',
    prosciejNaStart: false,
    dokumenty: [
      { id: 'mdowod', rodzaj: 'mdowod', nazwa: 'mDowód', forma: 'm', numer: 'MDW 830945',
        dowodOsobisty: 'DDK 161482', waznyDo: '14.07.2034' },
      { id: 'student', rodzaj: 'student', nazwa: 'mLegitymacja studencka', forma: 'f', uczelnia: 'Politechnika Gdańska',
        album: '194820', waznyDo: '31.03.2027' },
      { id: 'prawojazdy', rodzaj: 'prawojazdy', nazwa: 'mPrawo jazdy', forma: 'n', kategorie: 'B', waznyDo: '19.07.2039' },
      { id: 'pojazd', rodzaj: 'pojazd', nazwa: 'Pojazd', forma: 'n', rejestracja: 'GD 2081X', model: 'Volkswagen Polo, 2012',
        ocDo: '30.11.2027', stanTechnicznyDo: '08.03.2027' }
    ],
    pisma: []
  },

  jan: {
    id: 'jan', imie: 'Jan', nazwisko: 'Mazur', wolacz: 'Janie', dopelniacz: 'Jana Mazura', plec: 'M', wiek: 43,
    miasto: 'Kraków', opisPokazu: 'Wymienia dowód osobisty',
    pesel: '83101473915', dataUrodzenia: '14.10.1983', miejsceUrodzenia: 'Kraków',
    adresDoreczen: 'AE:PL-83101-47391-MAZUR-83',
    prosciejNaStart: false,
    dokumenty: [
      { id: 'mdowod', rodzaj: 'mdowod', nazwa: 'mDowód', forma: 'm', numer: 'MDW 267123',
        dowodOsobisty: 'CDJ 889540', waznyDo: '15.01.2027' },
      { id: 'prawojazdy', rodzaj: 'prawojazdy', nazwa: 'mPrawo jazdy', forma: 'n', kategorie: 'B, C', waznyDo: '11.03.2036' },
      { id: 'pojazd', rodzaj: 'pojazd', nazwa: 'Pojazd', forma: 'n', rejestracja: 'KR 7142M', model: 'Volvo XC60, 2021',
        ocDo: '17.08.2027', stanTechnicznyDo: '17.08.2027' }
    ],
    pisma: []
  }
};

const KOLEJNOSC_OSOB = ['marta', 'halina', 'ewa', 'kacper', 'jan'];

/* Wymiana dowodu (Jan, przepływ 4) */
const WNIOSEK_DOWOD = {
  nrWniosku: 'RDO/1261/2026/31904',
  wizyta: { urzad: 'powstania', data: '02.12.2026', godzina: '09:20' },
  terminOstateczny: '28.12.2026',
  koszt: 0
};

/* punkty Urzędu Miasta Krakowa, w których złożysz odciski palców (przepływ 4) */
const URZEDY_DOWOD = [
  { id: 'powstania', nazwa: 'Urząd Miasta Krakowa', adres: 'al. Powstania Warszawskiego 10', stanowisko: 'stanowisko 4' },
  { id: 'zgody', nazwa: 'Urząd Miasta Krakowa', adres: 'os. Zgody 2', stanowisko: 'stanowisko 2' },
  { id: 'wielicka', nazwa: 'Urząd Miasta Krakowa', adres: 'ul. Wielicka 28a', stanowisko: 'stanowisko 1' }
];

/* wolne godziny na wizytę (ok. 5 minut); pusty dzień pokazuje stan „brak wolnych godzin online” */
const WOLNE_TERMINY = {
  powstania: [
    { data: '02.12.2026', godziny: ['09:20', '10:05', '13:40'] },
    { data: '03.12.2026', godziny: ['08:15', '11:30'] },
    { data: '04.12.2026', godziny: [] },
    { data: '07.12.2026', godziny: ['09:00', '12:20', '14:45'] }
  ],
  zgody: [
    { data: '02.12.2026', godziny: ['11:10'] },
    { data: '03.12.2026', godziny: [] },
    { data: '04.12.2026', godziny: ['08:40', '10:25'] },
    { data: '07.12.2026', godziny: ['13:15'] }
  ],
  wielicka: [
    { data: '02.12.2026', godziny: [] },
    { data: '03.12.2026', godziny: ['09:50', '12:05'] },
    { data: '04.12.2026', godziny: ['10:30'] },
    { data: '07.12.2026', godziny: ['08:20', '11:45'] }
  ]
};

/* Upoważnienie rodzinne (Halina → Ewa, przepływ 2) */
const UPOWAZNIENIE = {
  nr: 'UPW/2026/003819',
  od: 'halina', dla: 'ewa',
  waznyDo: '30.11.2027',
  /* teksty zakresu przyjęte w uwagach 003 (pkt 3) */
  zakresy: [
    { id: 'recepty', krotko: 'Recepty', opis: 'Odbierać Twoje e-recepty w aptece' },
    { id: 'pisma', krotko: 'Pisma urzędowe', opis: 'Czytać i wysyłać Twoje pisma urzędowe (e-Doręczenia)' },
    { id: 'gmina', krotko: 'Sprawy w gminie', opis: 'Pomagać w sprawach dowodu osobistego i w urzędzie gminy' }
  ],
  wylaczenia: 'Z tym upoważnieniem nikt nie weźmie kredytu, nie sprzeda mieszkania ani nie zajrzy do Twojego konta w banku.'
};

/* Dziennik dostępu (Kacper, przepływ 3) */
const DZIENNIK_DOSTEPU = [
  { id: 'gdansk', forma: 'm', rejestrGdzie: 'w Rejestrze PESEL', kategoria: 'urzedy', rejestr: 'Rejestr PESEL', instytucja: 'Urząd Miejski w Gdańsku',
    jednostka: 'Wydział Spraw Obywatelskich', data: '24.11.2026', godzina: '11:08',
    cel: 'Obsługa Twojego wniosku o Kartę Mieszkańca', zakres: 'imię, nazwisko, adres zameldowania' },
  { id: 'ubezpieczyciel', forma: 'mn', rejestrGdzie: 'w Centralnej Ewidencji Pojazdów i Kierowców', kategoria: 'urzedy', rejestr: 'Centralna Ewidencja Pojazdów i Kierowców (CEPiK)', instytucja: 'Ubezpieczenia Bałtyckie S.A.',
    jednostka: 'Obsługa ubezpieczeń komunikacyjnych', data: '14.11.2026', godzina: '16:42',
    cel: 'Wycena polisy OC na Twoje zapytanie', zakres: 'dane pojazdu GD 2081X, historia ubezpieczenia OC' },
  { id: 'bank', forma: 'm', rejestrGdzie: 'w Rejestrze zastrzeżeń numerów PESEL', kategoria: 'pesel', rejestr: 'Rejestr zastrzeżeń numerów PESEL', instytucja: 'Bank Pomorski S.A.',
    jednostka: 'Weryfikacja klienta', data: '02.11.2026', godzina: '09:15',
    cel: 'Sprawdzenie przed zawarciem umowy, na przykład kredytu', zakres: 'informacja, czy numer PESEL jest zastrzeżony (wynik: zastrzeżony)' }
];

const NR_ZGLOSZENIA_UODO = 'UODO/2026/11842';
