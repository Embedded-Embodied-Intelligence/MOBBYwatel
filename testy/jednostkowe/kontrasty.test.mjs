// Kontrasty par kolorów z tokens.css i kart dokumentów z app.css (SPEC 9.4, AUDYT B3).
// Tekst ≥ 4,5:1, kontrolki i obramowania ≥ 3:1; w trybie „Prościej” tekst ≥ 7:1 (AAA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../prototyp/css/tokens.css', import.meta.url), 'utf8');
const appCss = readFileSync(new URL('../../prototyp/css/app.css', import.meta.url), 'utf8');

function blok(selektor) {
  const start = css.indexOf(`${selektor} {`);
  const tresc = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  const zmienne = {};
  for (const [, nazwa, wartosc] of tresc.matchAll(/--([\w-]+):\s*([^;]+);/g)) zmienne[nazwa] = wartosc.trim();
  return zmienne;
}

const zwykly = blok(':root');
const prosciej = { ...zwykly, ...blok('[data-mode="prosciej"]') };

const hex = (w) => (w.match(/#[0-9a-fA-F]{6}/) || [])[0];
function luminancja(h) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function kontrast(a, b) {
  const [l1, l2] = [luminancja(a), luminancja(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const TEKST = [
  ['text-primary', 'bg-canvas'], ['text-primary', 'bg-surface'],
  ['text-secondary', 'bg-canvas'], ['text-secondary', 'bg-surface'], ['text-secondary', 'primary-tint'],
  ['primary', 'bg-surface'], ['primary', 'bg-canvas'], ['primary', 'primary-tint'], ['on-primary', 'primary'],
  ['danger', 'bg-surface'], ['danger', 'danger-tint'],
  ['success', 'bg-surface'], ['success', 'success-tint'],
  ['warning', 'bg-surface'], ['warning', 'warning-tint'],
  ['on-primary', 'context-bg']
];
const KONTROLKI = [
  ['border-control', 'bg-surface'], ['border-control', 'bg-canvas'],
  ['focus-ring', 'bg-surface'], ['focus-ring', 'bg-canvas'], ['demo-ink', 'bg-canvas'],
  ['primary', 'bg-surface']
];

for (const [nazwa, tokeny, minTekst] of [['zwykły', zwykly, 4.5], ['Prościej', prosciej, 7]]) {
  test(`tryb ${nazwa}: tekst ≥ ${minTekst}:1`, () => {
    for (const [p, t] of TEKST) {
      const k = kontrast(hex(tokeny[p]), hex(tokeny[t]));
      assert.ok(k >= minTekst, `${p} na ${t}: ${k.toFixed(2)}:1`);
    }
  });
  test(`tryb ${nazwa}: kontrolki ≥ 3:1`, () => {
    for (const [p, t] of KONTROLKI) {
      const k = kontrast(hex(tokeny[p]), hex(tokeny[t]));
      assert.ok(k >= 3, `${p} na ${t}: ${k.toFixed(2)}:1`);
    }
  });
}

test('karty dokumentów: biały tekst na obu końcach gradientu ≥ 4,5:1', () => {
  const gradienty = [...appCss.matchAll(/\.dok-(\w+) \{ --dok-tlo: linear-gradient\([^#]*(#[0-9A-Fa-f]{6})[^#]*(#[0-9A-Fa-f]{6})/g)];
  assert.ok(gradienty.length >= 6, 'brak definicji kart');
  for (const [, rodzaj, a, b] of gradienty) {
    for (const kolor of [a, b]) {
      const k = kontrast('#FFFFFF', kolor);
      assert.ok(k >= 4.5, `karta ${rodzaj}: biały na ${kolor} ${k.toFixed(2)}:1`);
    }
  }
});

test('statusy na białej plakietce karty dokumentu ≥ 4,5:1', () => {
  for (const tokeny of [zwykly, prosciej]) {
    for (const p of ['success', 'warning', 'danger', 'primary']) {
      assert.ok(kontrast(hex(tokeny[p]), '#FFFFFF') >= 4.5, p);
    }
  }
});

test('podpis autorów pod ramką i komunikat ≥ 4,5:1', () => {
  assert.ok(kontrast('#374151', '#D9DCE4') >= 4.5);
  assert.ok(kontrast('#FFFFFF', '#111827') >= 4.5);
});
