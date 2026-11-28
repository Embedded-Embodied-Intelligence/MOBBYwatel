/* Wzór kodu QR do pokazu (na podstawie qrSVG z mockup/core.js, licencja MIT, Janusz Cieszyński).
   To tylko obraz: wzór z ziarna, bez zakodowanych danych osobowych (w kodzie 18+ nie ma imienia, PESEL ani daty urodzenia). */
function kodQr(ziarno = 7, etykieta = 'Kod QR') {
  let s = Math.abs(Math.floor(ziarno)) % 233280 || 7;
  const los = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const n = 25;
  let moduly = '';
  const znacznik = (x, y) => `<rect x="${x}" y="${y}" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1"/><rect x="${x + 1.5}" y="${y + 1.5}" width="3" height="3"/>`;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) continue;
      if (los() > 0.52) moduly += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
  }
  return `<svg class="kod-qr" viewBox="-1 -1 27 27" fill="currentColor" shape-rendering="crispEdges" role="img" aria-label="${esc(etykieta)}" focusable="false">${moduly}${znacznik(0.5, 0.5)}${znacznik(18.5, 0.5)}${znacznik(0.5, 18.5)}</svg>`;
}
