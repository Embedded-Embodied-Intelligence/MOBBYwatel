// Czystość licencyjna i „zero raportu w UI” (SPEC 2.1, 2.2, 9.3): przeszukuje cały katalog prototyp/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const KATALOG = fileURLToPath(new URL('../../prototyp/', import.meta.url));

function pliki(katalog) {
  return readdirSync(katalog).flatMap((n) => {
    const p = join(katalog, n);
    return statSync(p).isDirectory() ? pliki(p) : [p];
  });
}
const wszystkie = pliki(KATALOG);
const tekstowe = wszystkie.filter((p) => /\.(html|css|js|svg|md|txt)$/.test(p));

test('brak zasobów wyłączonych z licencji MIT (nazwy plików)', () => {
  const zakazane = /(card-|strip-|logo-|icon-mobywatel|foto-|mdowod-ekran)/;
  const znalezione = wszystkie.map((p) => relative(KATALOG, p)).filter((p) => zakazane.test(p));
  assert.deepEqual(znalezione, []);
});

test('brak odwołań do zasobów wzorca, Google Fonts i zewnętrznych adresów', () => {
  const zakazane = /(card-[a-z]|strip-[a-z]|logo-mobywatel|icon-mobywatel|foto-[a-z]|mdowod-ekran|fonts\.googleapis|fonts\.gstatic|https?:\/\/)/;
  for (const p of tekstowe) {
    // przestrzeń nazw SVG to identyfikator, nie adres pobierany z sieci
    const linie = readFileSync(p, 'utf8').replaceAll('http://www.w3.org/2000/svg', '').split('\n');
    linie.forEach((l, i) => assert.ok(!zakazane.test(l), `${relative(KATALOG, p)}:${i + 1}: ${l.trim().slice(0, 120)}`));
  }
});

test('brak danych z badań w UI (SPEC 9.3)', () => {
  // D-15: „badanie techniczne” (pojazdu) to termin urzędowy, nie dane z badań
  const zakazane = /(Skąd to wiemy|OECD|GUS\b|NN\/g|Bain|Eurostat|badani(?!(e|a|u|em)? techniczn))/i;
  for (const p of tekstowe) {
    const linie = readFileSync(p, 'utf8').split('\n');
    linie.forEach((l, i) => assert.ok(!zakazane.test(l), `${relative(KATALOG, p)}:${i + 1}: ${l.trim().slice(0, 120)}`));
  }
});

test('tylko ścieżki względne (działa z podkatalogu)', () => {
  const html = readFileSync(join(KATALOG, 'index.html'), 'utf8');
  for (const [, atr, wartosc] of html.matchAll(/\b(src|href)="([^"]+)"/g)) {
    assert.ok(!wartosc.startsWith('/') && !/^[a-z]+:/i.test(wartosc), `${atr}="${wartosc}"`);
  }
});

test('plik LICENSE wzorca jest w publikowanym katalogu', () => {
  const licencja = readFileSync(join(KATALOG, 'LICENSE'), 'utf8');
  assert.match(licencja, /MIT License/);
  assert.match(licencja, /Janusz Cieszyński/);
});

test('brak pauz i półpauz w prototypie (D-25): ani w tekstach UI, ani w danych, ani w komentarzach', () => {
  for (const p of tekstowe) {
    const linie = readFileSync(p, 'utf8').split('\n');
    linie.forEach((l, i) => assert.ok(!/[—–]/.test(l), `${relative(KATALOG, p)}:${i + 1}: ${l.trim().slice(0, 120)}`));
  }
});
