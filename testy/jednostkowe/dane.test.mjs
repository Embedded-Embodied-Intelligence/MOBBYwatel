// Dane pokazu i stan (Z-002): sumy kontrolne PESEL, dowodów, IBAN; liczniki 76 i 48 dni; kwota 506,70 zł;
// zgodność z AUDYT B5; zapis stanu w localStorage z obsługą błędów i reset pokazu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const zrodlo = (plik) => readFileSync(new URL(`../../prototyp/js/${plik}`, import.meta.url), 'utf8');

/* uruchamia skrypty prototypu w osobnym kontekście (jak <script> w przeglądarce) i zwraca wskazane nazwy */
function zaladuj(pliki, nazwy, globalne = {}) {
  const kontekst = vm.createContext({ console, URLSearchParams, ...globalne });
  return vm.runInContext(`${pliki.map(zrodlo).join('\n;\n')}\n;({ ${nazwy.join(', ')} })`, kontekst);
}

/* atrapy DOM wystarczające do załadowania ui.js (komponenty zwracają tekst HTML) */
const atrapaDom = {
  document: { addEventListener() {}, querySelector() { return null; } },
  CSS: { escape: (s) => s }, NodeFilter: { SHOW_TEXT: 4 }, matchMedia: () => ({ matches: false })
};

const D = zaladuj(['dane.js'], ['DATA_POKAZU', 'OSOBY', 'KOLEJNOSC_OSOB', 'ZOFIA', 'SWIADCZENIE_800', 'WNIOSEK_DOWOD', 'URZEDY_DOWOD', 'WOLNE_TERMINY',
  'UPOWAZNIENIE', 'DZIENNIK_DOSTEPU', 'NR_ZGLOSZENIA_UODO', 'dniOdPokazu', 'wyrownanie800']);

/* ---------- algorytmy sum kontrolnych ---------- */
function peselPoprawny(p) {
  if (!/^\d{11}$/.test(p)) return false;
  const wagi = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const suma = wagi.reduce((s, w, i) => s + w * Number(p[i]), 0);
  return (10 - (suma % 10)) % 10 === Number(p[10]);
}
function peselData(p) {
  let rok = Number(p.slice(0, 2)), mies = Number(p.slice(2, 4));
  const dzien = p.slice(4, 6);
  if (mies > 20 && mies < 33) { rok += 2000; mies -= 20; } else rok += 1900;
  return `${dzien}.${String(mies).padStart(2, '0')}.${rok}`;
}
function dowodPoprawny(nr) {
  const z = nr.replace(/\s/g, '');
  if (!/^[A-Z]{3}\d{6}$/.test(z)) return false;
  const wagi = [7, 3, 1, 9, 7, 3, 1, 7, 3];
  const wartosc = (c) => (/[A-Z]/.test(c) ? c.charCodeAt(0) - 55 : Number(c));
  return [...z].reduce((s, c, i) => s + wagi[i] * wartosc(c), 0) % 10 === 0;
}
function ibanPoprawny(iban) {
  const przestawiony = iban.slice(4) + iban.slice(0, 4);
  const liczba = przestawiony.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  return BigInt(liczba) % 97n === 1n;
}
function numerRozliczeniowyPoprawny(iban) {
  const nr = iban.slice(4, 12);
  const wagi = [3, 9, 7, 1, 3, 9, 7];
  const suma = wagi.reduce((s, w, i) => s + w * Number(nr[i]), 0);
  return (10 - (suma % 10)) % 10 === Number(nr[7]);
}
function wiekWDniuPokazu(dataUr) {
  const [d, m, r] = dataUr.split('.').map(Number);
  const { rok, miesiac, dzien } = D.DATA_POKAZU;
  return rok - r - ((miesiac < m || (miesiac === m && dzien < d)) ? 1 : 0);
}

/* ---------- AUDYT B5 ---------- */
const B5 = {
  marta: { pesel: '91041241824', ur: '12.04.1991', dowod: 'CZE 148219', dowodDo: '18.06.2031', mdowod: 'MDW 919402', ade: 'AE:PL-41209-88314-KOWAL-26', wiek: 35 },
  halina: { pesel: '45021910428', ur: '19.02.1945', dowod: 'CAX 420931', dowodDo: '04.09.2029', mdowod: 'MDW 384011', ade: 'AE:PL-19450-21910-WISNI-45', wiek: 81 },
  ewa: { pesel: '69082351222', ur: '23.08.1969', dowod: 'DBD 873104', dowodDo: '11.10.2033', mdowod: 'MDW 855218', ade: 'AE:PL-69082-35122-NOWAK-69', wiek: 57 },
  kacper: { pesel: '06260562719', ur: '05.06.2006', dowod: 'DDK 161482', dowodDo: '14.07.2034', mdowod: 'MDW 830945', wiek: 20 },
  jan: { pesel: '83101473915', ur: '14.10.1983', dowod: 'CDJ 889540', dowodDo: '15.01.2027', mdowod: 'MDW 267123', ade: 'AE:PL-83101-47391-MAZUR-83', wiek: 43 }
};

test('5 osób w kolejności pokazu, każda ma 2–4 dokumenty', () => {
  assert.deepEqual([...D.KOLEJNOSC_OSOB], ['marta', 'halina', 'ewa', 'kacper', 'jan']);
  for (const id of D.KOLEJNOSC_OSOB) {
    const n = D.OSOBY[id].dokumenty.length;
    assert.ok(n >= 2 && n <= 4, `${id}: ${n} dokumentów`);
  }
});

test('dane osób dokładnie jak w AUDYT B5', () => {
  for (const [id, b] of Object.entries(B5)) {
    const o = D.OSOBY[id];
    const mdowod = o.dokumenty.find((d) => d.rodzaj === 'mdowod');
    assert.equal(o.pesel, b.pesel, `${id} PESEL`);
    assert.equal(o.dataUrodzenia, b.ur, `${id} data urodzenia`);
    assert.equal(mdowod.dowodOsobisty, b.dowod, `${id} dowód`);
    assert.equal(mdowod.waznyDo, b.dowodDo, `${id} ważność dowodu`);
    assert.equal(mdowod.numer, b.mdowod, `${id} mDowód`);
    if (b.ade) assert.equal(o.adresDoreczen, b.ade, `${id} adres do doręczeń`);
    assert.equal(o.wiek, b.wiek, `${id} wiek`);
  }
  assert.equal(D.OSOBY.marta.imie + ' ' + D.OSOBY.marta.nazwisko, 'Marta Kowalczyk');
  assert.equal(D.OSOBY.kacper.peselZastrzezonyOd, '14.08.2026');
});

test('PESEL: poprawna suma kontrolna, data urodzenia i płeć (6 numerów z Zofią)', () => {
  const osoby = [...D.KOLEJNOSC_OSOB.map((id) => D.OSOBY[id]), { ...D.ZOFIA, plec: 'K' }];
  for (const o of osoby) {
    assert.ok(peselPoprawny(o.pesel), `${o.imie}: ${o.pesel}`);
    assert.equal(peselData(o.pesel), o.dataUrodzenia, `${o.imie}: data w PESEL`);
    assert.equal(Number(o.pesel[9]) % 2 === 0 ? 'K' : 'M', o.plec, `${o.imie}: płeć w PESEL`);
  }
});

test('dowody osobiste i mDowody: poprawna suma kontrolna serii i numeru', () => {
  for (const id of D.KOLEJNOSC_OSOB) {
    const m = D.OSOBY[id].dokumenty.find((d) => d.rodzaj === 'mdowod');
    assert.ok(dowodPoprawny(m.dowodOsobisty), `${id}: ${m.dowodOsobisty}`);
    assert.ok(dowodPoprawny(m.numer), `${id}: ${m.numer}`);
  }
});

test('IBAN Marty: modulo 97 i suma kontrolna numeru rozliczeniowego banku', () => {
  const { iban } = D.OSOBY.marta.konto;
  assert.equal(iban, 'PL77102010260000000012345678');
  assert.equal(iban.length, 28);
  assert.ok(ibanPoprawny(iban));
  assert.ok(numerRozliczeniowyPoprawny(iban));
});

test('wiek osób zgadza się z datą pokazu', () => {
  for (const id of D.KOLEJNOSC_OSOB) {
    const o = D.OSOBY[id];
    assert.equal(wiekWDniuPokazu(o.dataUrodzenia), o.wiek, id);
  }
});

test('data pokazu: sobota 28.11.2026, 10:14', () => {
  const { rok, miesiac, dzien, godzina, minuta } = D.DATA_POKAZU;
  assert.deepEqual([rok, miesiac, dzien, godzina, minuta], [2026, 11, 28, 10, 14]);
  assert.equal(new Date(Date.UTC(rok, miesiac - 1, dzien)).getUTCDay(), 6);
});

test('800+: termin 12.02.2027 (3 miesiące od narodzin), zostało 76 dni, pierwsza wypłata 506,70 zł', () => {
  assert.equal(D.SWIADCZENIE_800.terminWyrownania, '12.02.2027');
  assert.equal(D.dniOdPokazu(D.SWIADCZENIE_800.terminWyrownania), 76);
  assert.equal(D.wyrownanie800('12.11.2026'), 506.7);
  assert.equal(D.SWIADCZENIE_800.pierwszaWyplata, 506.7);
  assert.equal(D.SWIADCZENIE_800.kwota, 800);
  assert.equal(D.SWIADCZENIE_800.okresDo, '31.05.2027');
  assert.equal(D.SWIADCZENIE_800.nrSprawy, 'ZUS/SW/2026/084921');
  assert.equal(D.ZOFIA.aktUrodzenia, '1465011/00/AU/2026/49210');
});

test('dowód Jana: wygasa 15.01.2027, za 48 dni; wizyta śr. 02.12.2026 09:20; termin ostateczny 28.12.2026 (30 dni)', () => {
  const dowod = D.OSOBY.jan.dokumenty.find((d) => d.rodzaj === 'mdowod');
  assert.equal(D.dniOdPokazu(dowod.waznyDo), 48);
  const w = D.WNIOSEK_DOWOD;
  assert.deepEqual([w.wizyta.urzad, w.wizyta.data, w.wizyta.godzina], ['powstania', '02.12.2026', '09:20']);
  // domyślna wizyta jest wśród wolnych terminów urzędu; każdy termin mieści się w 30 dniach
  const domyslny = D.WOLNE_TERMINY.powstania.find((t) => t.data === w.wizyta.data);
  assert.ok(domyslny.godziny.includes(w.wizyta.godzina));
  for (const terminy of Object.values(D.WOLNE_TERMINY)) {
    for (const t of terminy) assert.ok(D.dniOdPokazu(t.data) > 0 && D.dniOdPokazu(t.data) <= 30, t.data);
  }
  assert.deepEqual(Array.from(D.URZEDY_DOWOD).map((u) => u.id).sort(), Object.keys(D.WOLNE_TERMINY).sort());
  assert.equal(D.URZEDY_DOWOD[0].adres, 'al. Powstania Warszawskiego 10');
  assert.equal(new Date(Date.UTC(2026, 11, 2)).getUTCDay(), 3);
  assert.equal(D.dniOdPokazu(w.terminOstateczny), 30);
  assert.equal(w.nrWniosku, 'RDO/1261/2026/31904');
  assert.equal(w.koszt, 0);
});

test('upoważnienie Haliny dla Ewy, e-recepta, pismo i dziennik dostępu Kacpra', () => {
  assert.equal(D.UPOWAZNIENIE.nr, 'UPW/2026/003819');
  assert.equal(D.UPOWAZNIENIE.waznyDo, '30.11.2027');
  assert.equal(D.UPOWAZNIENIE.zakresy.length, 3);
  assert.deepEqual({ ...D.OSOBY.halina.eRecepta }, { kod: '4829', lek: 'Betaloc ZOK 50 mg', lekarz: 'dr A. Kowalska', data: '26.11.2026', waznaDo: '26.12.2026' });
  const pismo = D.OSOBY.halina.pisma[0];
  assert.equal(pismo.numer, 'FN-PN.3120.4417.2026');
  assert.equal(pismo.nadawca, 'Urząd Miasta Lublin');
  assert.equal(pismo.kanal, 'e-Doręczenia');
  assert.equal(pismo.data, '26.11.2026');
  assert.equal(pismo.doplata, 6);   // D-16: 4,50 m² różnicy, kwota zaokrąglona do pełnych złotych
  assert.equal(pismo.terminDoplaty, '10.12.2026');
  assert.equal(D.dniOdPokazu(pismo.terminDoplaty) - D.dniOdPokazu(pismo.data), 14, 'dopłata w 14 dni od doręczenia');
  assert.match(pismo.tresc.join(' '), /podatku od nieruchomości/);
  assert.match(pismo.tresc.join(' '), /48,20\u00a0m² na 52,70\u00a0m²/);
  assert.match(pismo.tresc.join(' '), /6,00\u00a0zł/);
  assert.match(pismo.tresc.join(' '), /66,00\u00a0zł \(dotychczas 60,00\u00a0zł\)/);
  assert.doesNotMatch(pismo.tresc.join(' '), /86|indywidualny rachunek/);
  // termin dopłaty wylicza aplikacja z daty doręczenia; decyzja podaje tylko „14 dni od doręczenia”
  assert.match(pismo.tresc.join(' '), /14\u00a0dni od dnia doręczenia/);
  assert.doesNotMatch(pismo.tresc.join(' '), /osłonow|MOPS/);
  assert.deepEqual(Array.from(D.DZIENNIK_DOSTEPU).map((w) => `${w.data} ${w.godzina}`), ['24.11.2026 11:08', '14.11.2026 16:42', '02.11.2026 09:15']);
  assert.deepEqual(Array.from(D.DZIENNIK_DOSTEPU).map((w) => w.rejestr), ['Rejestr PESEL', 'Centralna Ewidencja Pojazdów i Kierowców (CEPiK)', 'Rejestr zastrzeżeń numerów PESEL']);
  // D-11: fikcyjne nazwy firm zamiast prawdziwych
  assert.deepEqual(Array.from(D.DZIENNIK_DOSTEPU).map((w) => w.instytucja), ['Urząd Miejski w Gdańsku', 'Ubezpieczenia Bałtyckie S.A.', 'Bank Pomorski S.A.']);
  assert.equal(D.NR_ZGLOSZENIA_UODO, 'UODO/2026/11842');
});

/* ---------- formatowanie (ui.js) ---------- */
const U = zaladuj(['ikony.js', 'dane.js', 'ui.js'], ['kwota', 'dataSlownie', 'dzisSlownie', 'odmiana', 'ibanMaska', 'statusDokumentu', 'OSOBY'], atrapaDom);

test('formatowanie: kwoty, daty, liczebniki, maska konta', () => {
  assert.equal(U.kwota(506.7), '506,70 zł');
  assert.equal(U.kwota(800), '800,00 zł');
  assert.equal(U.kwota(1150), '1 150,00 zł');
  assert.equal(U.dataSlownie('12.02.2027'), '12 lutego 2027 r.');
  assert.equal(U.dzisSlownie(), 'Sobota, 28 listopada 2026 r.');
  assert.equal(U.odmiana(1, 'sprawa', 'sprawy', 'spraw'), '1 sprawa');
  assert.equal(U.odmiana(3, 'sprawa', 'sprawy', 'spraw'), '3 sprawy');
  assert.equal(U.odmiana(12, 'sprawa', 'sprawy', 'spraw'), '12 spraw');
  assert.equal(U.odmiana(43, 'rok', 'lata', 'lat'), '43 lata');
  assert.equal(U.ibanMaska('PL77102010260000000012345678'), 'PL 77 1020 •••• •••• •••• 5678'.replaceAll(' ', '\u00a0'));
});

test('status dokumentu: ostrzeżenie dla dowodu Jana, forma gramatyczna nazwy', () => {
  const jan = U.OSOBY.jan.dokumenty.find((d) => d.rodzaj === 'mdowod');
  assert.deepEqual({ ...U.statusDokumentu(jan) }, { typ: 'uwaga', tekst: 'Wygasa za 48 dni' });
  const leg = U.OSOBY.ewa.dokumenty.find((d) => d.rodzaj === 'nauczyciel');
  assert.equal(U.statusDokumentu(leg).tekst, 'Ważna do 31.08.2027');
  const pj = U.OSOBY.ewa.dokumenty.find((d) => d.rodzaj === 'prawojazdy');
  assert.equal(U.statusDokumentu(pj).tekst, 'Ważne do 07.05.2034');
  const auto = U.OSOBY.marta.dokumenty.find((d) => d.rodzaj === 'pojazd');
  assert.equal(U.statusDokumentu(auto).tekst, 'OC ważne do 03.04.2027');
});

/* ---------- stan (stan.js) ---------- */
function pamiecPrzegladarki() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
const zepsutaPamiec = { getItem() { throw new Error('zablokowane'); }, setItem() { throw new Error('zablokowane'); } };
const stan = (globalne) => zaladuj(['dane.js', 'stan.js'], ['Stan', 'Czas'], { location: { search: '' }, ...globalne });

test('stan początkowy: Marta, Halina w trybie Prościej, nic nie wysłane', () => {
  const { Stan } = stan({ localStorage: pamiecPrzegladarki() });
  const s = Stan.dane;
  assert.equal(s.osoba, 'marta');
  assert.deepEqual({ ...s.trybProsciej }, { marta: false, halina: true, ewa: false, kacper: false, jan: false });
  assert.equal(s.wniosek800, 'gotowy');
  assert.equal(s.wniosekDowod.status, 'brak');
  assert.equal(s.upowaznienie, null);
  assert.equal(s.sprawy.length, 0);
  assert.equal(s.dziennikDostepu.length, 3);
  assert.equal(s.zgloszeniaUODO.length, 0);
});

test('stan przetrwa przełączenie osoby i ponowne wczytanie strony; reset przywraca początek', () => {
  const pamiec = pamiecPrzegladarki();
  const pierwsza = stan({ localStorage: pamiec }).Stan;
  pierwsza.zmien((s) => { s.wniosek800 = 'wyslany'; s.osoba = 'halina'; });
  pierwsza.zmien((s) => { s.osoba = 'ewa'; });
  const druga = stan({ localStorage: pamiec }).Stan;
  assert.equal(druga.dane.osoba, 'ewa');
  assert.equal(druga.dane.wniosek800, 'wyslany');
  assert.equal(druga.prosciej(), false);
  druga.zmien((s) => { s.osoba = 'halina'; });
  assert.equal(druga.prosciej(), true);
  druga.reset();
  assert.equal(druga.dane.wniosek800, 'gotowy');
  assert.equal(druga.dane.osoba, 'marta');
  assert.equal(stan({ localStorage: pamiec }).Stan.dane.wniosek800, 'gotowy');
});

test('zablokowany localStorage: stan działa w pamięci, bez wyjątków', () => {
  const { Stan } = stan({ localStorage: zepsutaPamiec });
  assert.equal(Stan.dane.osoba, 'marta');
  Stan.zmien((s) => { s.osoba = 'jan'; });
  assert.equal(Stan.osoba().imie, 'Jan');
  Stan.reset();
  assert.equal(Stan.dane.osoba, 'marta');
});

test('uszkodzony zapis w localStorage: start od stanu początkowego', () => {
  const pamiec = pamiecPrzegladarki();
  pamiec.setItem('mobywatel-prototyp:stan', '{to nie jest JSON');
  assert.equal(stan({ localStorage: pamiec }).Stan.dane.osoba, 'marta');
});

test('?osoba=jan w adresie wybiera osobę, nieznana osoba jest ignorowana', () => {
  assert.equal(stan({ localStorage: pamiecPrzegladarki(), location: { search: '?osoba=jan' } }).Stan.dane.osoba, 'jan');
  assert.equal(stan({ localStorage: pamiecPrzegladarki(), location: { search: '?osoba=ktos' } }).Stan.dane.osoba, 'marta');
});

test('zegar pokazu: start 28.11.2026 10:14, płynie od startu pokazu, nie przechodzi na kolejny dzień', () => {
  const { Stan, Czas } = stan({ localStorage: pamiecPrzegladarki() });
  assert.equal(Czas.dataGodzina(), '28.11.2026, 10:14');
  assert.equal(Czas.godzina(), '10:14');
  Stan.zmien((s) => { s.startPokazu = Date.now() - 4 * 60 * 1000; });
  assert.equal(Czas.godzina(), '10:18');
  Stan.zmien((s) => { s.startPokazu = Date.now() - 3 * 24 * 3600 * 1000; });
  assert.equal(Czas.dataGodzina(), '28.11.2026, 23:59');
});
