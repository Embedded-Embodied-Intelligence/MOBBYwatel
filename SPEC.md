# SPEC: prototyp „mObywatel, który przychodzi sam”

Konkurs: mObywatel Challenge (mobywatel.ai), termin zgłoszeń 30.11.2026, koniec dnia.
Autorzy: Kamil Piejko, Mateusz Grabowski.
Branch: `prototyp`. Gałąź `main` to nietknięta kopia paczki od organizatorów (wzorzec J. Cieszyńskiego).

Ten plik jest jedynym źródłem prawdy dla budowy prototypu. Szczegółowe teksty UI, dane i uzasadnienia są w
`docs/research/audyt-i-specyfikacja.md` (dalej: AUDYT), sekcje B1–B5. Gdy SPEC i AUDYT się różnią, wygrywa SPEC.

---

## 1. Teza w jednym zdaniu

Państwo samo podsuwa gotową sprawę do zatwierdzenia, senior może bezpiecznie upoważnić bliską osobę,
a obywatel widzi, kto zaglądał do jego danych. Asystent AI pomaga, ale nie jest jedyną drogą.

## 2. Twarde ograniczenia (nie negocjujemy)

1. **Zero „raportu” w UI.** Żadnych liczb z badań, przypisów, źródeł naukowych, boksów „Skąd to wiemy?”.
   Prototyp ma wyglądać jak produkt. Dowody są tylko w opisie zgłoszenia i na prezentacji.
   Dozwolone są źródła *administracyjne* tam, gdzie są częścią produktu (np. „dane z USC”, „Rejestr PESEL” w dzienniku dostępu).
2. **Licencja.** Usuwamy wszystko, czego nie obejmuje MIT wzorca: godło, logo i oznaczenia mObywatela, grafiki
   dokumentów, zdjęcia osób (`mockup/assets/card-*`, `strip-*`, `logo-*`, `icon-mobywatel*`, `foto-*`, `mdowod-ekran.png`).
   Zastępujemy je własnymi kartami w CSS/SVG, neutralną sylwetką zamiast zdjęcia i własnym znakiem tekstowym.
   Nazwa „mObywatel” może zostać w tekście (to koncepcja dla tej aplikacji), ale bez oficjalnego logo i godła.
   Zachowujemy plik `LICENSE` i informację o autorze wzorca (wymóg MIT).
3. **Statyczna strona, bez logowania, bez backendu.** Działa z dowolnego hostingu statycznego (GitHub Pages,
   Netlify, Cloudflare Pages) i z podkatalogu (tylko ścieżki względne). Bez kroku budowania: vanilla HTML/CSS/JS.
   Żadnych zewnętrznych API w czasie działania. Fonty: systemowe lub lokalne (bez zależności od Google Fonts).
4. **Tylko po polsku.** Usuwamy i18n (15 języków) z wzorca.
5. **Dane fikcyjne** z poprawnymi sumami kontrolnymi (AUDYT B5, sprawdzone).
6. **Znak autorów:** dyskretny podpis „Prototyp konkursowy · Kamil Piejko, Mateusz Grabowski” poza ekranem telefonu
   (na desktopie pod ramką) i w ekranie „O prototypie”. Nie zasłania UI.
7. **Sterowanie pokazem poza produktem.** Wybór osoby, reset, „O prototypie” i przełączniki stanów demo są w Panelu pokazu:
   na desktopie (≥ 900 px) obok ramki telefonu, na telefonie w arkuszu otwieranym awatarem. W UI aplikacji nie ma słowa „Osoba:” (D-14).
8. **Bez pauz i półpauz** („—”, „–”) w całym prototypie (D-25). Zdanie przeredaguj; zwykły łącznik „-” tylko w zakresach i słowach złożonych.
9. **Prosty język** w każdym tekście UI (AUDYT B4): forma „Ty”, strona czynna, zdania 8–14 słów, najpierw termin/kwota/akcja.

## 3. Co bierzemy z wzorca, co wyrzucamy

| Element wzorca | Decyzja |
|---|---|
| Ramka telefonu, pasek statusu, układ 390×844, tryb pełnoekranowy < 520 px (`style.css`, `index.html`) | **Zostaje** |
| Karta potwierdzenia + animacja Face ID (`confirmCard`, `faceid` w `core.js`) | **Zostaje**, rozbudowana o blok *Odbiorca / Kanał / Przekazywane dane / Skutek* |
| Silnik rozmowy skryptowej: `say`, `card`, `chips`, `multi`, `route`, wątki (`core.js`, `scenarios.js`) | **Zostaje** jako szuflada asystenta. Scenariusze przycinamy do spójnych z nowymi personami |
| Przełączanie person (`osoby.js`, `?osoba=`) | **Zostaje** mechanizm, **nowe** persony i dane |
| Stos dokumentów, warianty układu (`variants.js`) | Zostaje jeden układ: lista kart z etykietą statusu. Reszta wariantów **wylatuje** |
| Znak/QR „Potwierdź swoje dane” (`znak.js`, `znak-kod.js`) | Przydatne dla kodu 18+. Bierzemy tylko generator QR i licznik, resztę usuwamy |
| `agent.js` (tryb z serwerem), `serwer/`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `komputer.html`, `i18n.js`, `sylwetki.js` | **Usuwamy** z prototypu (zostają w historii i na `main`) |
| Zasoby objęte wyłączeniem MIT | **Usuwamy**, patrz 2.2 |

## 4. Architektura

```
prototyp/                 ← publikowany katalog (statyczny)
  index.html
  css/tokens.css          ← zmienne z rozdz. 8 (tryb zwykły + [data-mode="prosciej"])
  css/app.css
  js/dane.js              ← persony, dokumenty, sprawy, dziennik, data demo
  js/stan.js              ← stan aplikacji + zapis w localStorage + reset
  js/nawigacja.js         ← zakładki, stos ekranów, przycisk Wstecz, aria
  js/ui.js                ← komponenty: karta sprawy, karta dokumentu, oś czasu, potwierdzenie, Face ID, toast
  js/ekrany/start.js, dokumenty.js, sprawy.js, prywatnosc.js
  js/przeplywy/p1-800plus.js, p2-pelnomocnictwo.js, p3-dziennik-18plus.js, p4-dowod.js
  js/asystent.js          ← szuflada: pole + chipy + silnik skryptowy z wzorca
  js/qr.js                ← generator kodu 18+ (z wzorca)
  assets/                 ← tylko własne SVG
```

Struktura jest propozycją; agent może ją uprościć, byle zachować podział: dane / stan / UI / przepływy.

**Stan** (`stan.js`): jeden obiekt, zapisywany w `localStorage` (każdy odczyt i zapis w `try/catch`, przy błędzie stan w pamięci).
Musi przetrwać przełączenie persony, bo przepływ 2 dzieje się u dwóch osób (Halina nadaje upoważnienie, Ewa z niego korzysta,
Halina widzi dziennik działań Ewy). Klucze minimalnie:

```
{ osoba, trybProsciej: {halina: true, ...}, sprawy: [...], upowaznienie: {od, dla, zakres[], do, status, dziennik[]},
  wniosek800: status, wniosekDowod: {status, wizyta}, dziennikDostepu: [...], zgloszeniaUODO: [...], kolejnoscDokumentow: {...} }
```

W menu persony jest przycisk **„Zacznij pokaz od nowa”**, który przywraca stan początkowy wszystkich person.

**Data demo jest zamrożona: sobota 28.11.2026, 10:14.** Wszystkie liczniki (76 dni, 48 dni, termin 28.12.2026) liczymy od niej,
żeby prototyp był spójny niezależnie od dnia oglądania. Zegar na pasku statusu może pokazywać prawdziwą godzinę.

## 5. Persony (AUDYT B5)

| Persona | Rola w pokazie | Start w trybie |
|---|---|---|
| **Marta Kowalczyk**, 35 l., Warszawa; córka **Zofia** ur. 12.11.2026 | Przepływ 1: proaktywne 800+ | zwykły |
| **Halina Wiśniewska**, 81 l., Lublin | Przepływ 2: nadaje upoważnienie, widzi dziennik | **„Prościej” włączony** |
| **Ewa Nowak**, 57 l., Lublin, córka Haliny, nauczycielka | Przepływ 2: działa w imieniu mamy | zwykły |
| **Kacper Zieliński**, 20 l., Gdańsk, student, PESEL zastrzeżony | Przepływ 3: dziennik dostępu + kod 18+ | zwykły |
| **Jan Mazur**, 43 l., Kraków, przedsiębiorca | Przepływ 4: wymiana dowodu | zwykły |

Numery PESEL, dowodów, IBAN, numery spraw i adresy: dokładnie jak w AUDYT B5, **z wyjątkami z `koordynacja/DECYZJE.md`**
(D-11 fikcyjne nazwy firm, D-12 pismo Haliny = decyzja podatkowa, D-13 numer `UPW/…`, D-15 „badanie techniczne”). Zamiast zdjęć: neutralna sylwetka SVG
albo inicjały. Każda persona ma też 2–4 dokumenty w zakładce Dokumenty, żeby aplikacja wyglądała kompletnie.

## 6. Mapa ekranów

**Dolna nawigacja (zawsze widoczna, 4 zakładki, ikona + podpis):** Start · Dokumenty · Sprawy · Prywatność.

**Górny pasek:** awatar z inicjałem otwierający Panel pokazu (D-14) · przełącznik **Prościej** (ikona + podpis, `aria-pressed`) ·
skrzynka (pisma).

| Zakładka | Zawartość |
|---|---|
| **Start** | Powitanie z imieniem; sekcja **Do załatwienia** (proaktywne karty spraw, max 3, w „Prościej” max 2); skrót do dokumentów; pole **„Znajdź sprawę lub zapytaj”** otwierające szufladę asystenta z 3 chipami |
| **Dokumenty** | Lista kart dokumentów ze statusem (ikona + tekst + kolor); szczegóły dokumentu; **Uporządkuj** z przyciskami **W górę / W dół** (bez przeciągania), komunikat `aria-live` |
| **Sprawy** | Sprawy w toku z osią czasu (4 etapy); sekcja **Bliscy i upoważnienia** (nadane i otrzymane) |
| **Prywatność** | **Kto sprawdzał Twoje dane** (dziennik dostępu z filtrami) · **Potwierdź tylko wiek 18+** · status zastrzeżenia PESEL |
| Szuflada asystenta | Arkusz od dołu: pole tekstowe + chipy kontekstowe + mikrofon jako opcja; odpowiada skryptowo; **nigdy sam nie wysyła wniosku**, zawsze kieruje do karty sprawy i potwierdzenia |

## 7. Przepływy demo i kryteria akceptacji

Teksty UI, stany błędów i przejścia ekran po ekranie: **AUDYT B2**. Poniżej to, co agent musi sprawdzić po każdej iteracji.

### P1. Proaktywne 800+ (Marta) — AUDYT B2, ekrany 1.1–1.4
- [ ] Na Start Marty pierwsza karta: „800+ dla Zofii — gotowe do wysłania”, licznik **76 dni**, termin **12.02.2027**.
- [ ] Gotowy wniosek: dane Zofii i Marty tylko do odczytu (z linkiem „Zgłoś błąd w danych”), konto do zmiany z walidacją IBAN (26 cyfr), obowiązkowe oświadczenie.
- [ ] Pierwsza wypłata **506,70 zł**, potem 800,00 zł do 31.05.2027.
- [ ] Potwierdzenie: blok Odbiorca (ZUS) / Kanał / Przekazywane dane / Skutek → Face ID albo PIN.
- [ ] Sukces + oś czasu 4 etapów; sprawa pojawia się w zakładce Sprawy; karta na Start zmienia się w status „W weryfikacji ZUS”.
- [ ] Link „Nie chcę składać wniosku teraz” ukrywa kartę i daje sposób jej przywrócenia.

### P2. „Pomagam mamie” (Halina → Ewa) — AUDYT B2, ekrany 2.1–2.4
- [ ] Halina startuje w trybie „Prościej” (tekst ≥ 19 px, cele ≥ 56 px, max 2 karty na Start).
- [ ] Halina: wybór osoby (przycisk skanowania kodu bliskiej osoby + ręcznie: imię, nazwisko, PESEL z walidacją 11 cyfr i sumy kontrolnej).
- [ ] Zakres: 3 duże kafelki-checkboxy, czas (6 mies. / 12 mies. / własna data), stała ramka „NIE pozwala na kredyty, sprzedaż mieszkania, dostęp do konta w banku”.
- [ ] Zatwierdzenie Face ID/PIN → karta aktywnego upoważnienia, „Zobacz dziennik działań Ewy”, „Cofnij upoważnienie natychmiast” (z potwierdzeniem).
- [ ] Przełączenie na Ewę: w Sprawach → Bliscy widzi upoważnienie od mamy; po wejściu stały, przyklejony baner „Działasz w imieniu Haliny Wiśniewskiej (do 30.11.2027)” + „Wróć do siebie”.
- [ ] Ewa: e-recepta mamy (kod QR do apteki), pismo z UM Lublin z przyciskiem „Wyjaśnij prostym językiem” (szuflada asystenta, odpowiedź skryptowa w 3 zdaniach + termin + jedna akcja).
- [ ] Każda czynność Ewy dopisuje wpis do dziennika widocznego u Haliny (z godziną).
- [ ] Gdy Halina cofnie upoważnienie, Ewa widzi stan „Upoważnienie wygasło lub zostało cofnięte”.
- [ ] Bez upoważnienia (stan początkowy) Ewa nie widzi spraw mamy.

### P3. Dziennik dostępu + 18+ (Kacper) — AUDYT B2, ekrany 3.1–3.3
- [ ] „Kto sprawdzał Twoje dane”: filtry Wszystkie / Urzędy i rejestry / Zastrzeżenie PESEL; 3 wpisy z AUDYT; rozwijane szczegóły (instytucja, rejestr, zakres danych, cel, data).
- [ ] „Zgłoś to sprawdzenie do UODO” → potwierdzenie → sukces z numerem UODO/2026/11842; wpis dostaje oznaczenie „Zgłoszone”.
- [ ] „Potwierdź tylko wiek 18+”: dwa bloki *Przekażesz wyłącznie* / *Zostaje ukryte* → Face ID → kod QR z odliczaniem 60 s, po 0 kod zamazany + „Wygeneruj nowy kod”.
- [ ] Kod 18+ nie zawiera i nie pokazuje imienia, PESEL ani daty urodzenia.

### P4. Wymiana dowodu (Jan) — AUDYT B2, ekrany 4.1–4.4
- [ ] Karta na Start: „Twój dowód osobisty wygasa za 48 dni” (CDJ 889540, 15.01.2027), kolor ostrzegawczy + ikona + tekst.
- [ ] Wniosek: zdjęcie z kontrolą 3 kryteriów (w tym przycisk pokazujący stan błędu „cień na twarzy”), podpis osobisty, wybór urzędu i terminu wizyty na odciski (domyślnie śr. 02.12.2026, 09:20, UM Kraków), informacja o terminie ostatecznym 28.12.2026.
- [ ] Podsumowanie z ostrzeżeniem o 30 dniach → Face ID/PIN → oś czasu dowodu (4 etapy) bez wpisywania numeru wniosku.
- [ ] Przycisk „Dodaj wizytę do kalendarza” (plik .ics generowany lokalnie) i „Zmień termin”.
- [ ] Przełącznik demo „Pokaż: po wizycie” przesuwa oś czasu do „Gotowy do odbioru”.

### Wspólne
- [ ] Każda karta sprawy na Start ma jeden główny przycisk z czasownikiem.
- [ ] Szuflada asystenta: chipy „Wyjaśnij pismo”, „Kiedy dostanę 800+?”, „Jak złożyć odciski palców?” działają; na pytanie spoza zakresu asystent mówi, czego nie wie, i proponuje karty spraw. Asystent nie wywołuje Face ID ani wysyłki.
- [ ] Ekran „O prototypie” (z menu persony): autorzy, informacja, że dane są fikcyjne i to nie jest oficjalna aplikacja, licencja wzorca.

## 8. Design tokens (AUDYT B3)

Wartości kolorów, kontrasty, typografia, cele dotykowe: **AUDYT B3, tabele 1 i 2**, przeniesione 1:1 do `css/tokens.css`
jako zmienne `:root` i `[data-mode="prosciej"]`. Zasady:
- Kolor nigdy nie jest jedynym sygnałem: zawsze ikona + tekst + kolor.
- 100% ikon z podpisem. Cele dotykowe ≥ 48 px (≥ 56 px w „Prościej”), odstęp ≥ 8 px (12 px).
- Brak przeciągania jako jedynej metody; brak karuzel; brak sztywnych wysokości kontenerów z tekstem.
- Widoczny focus (`--focus-ring`), pełna obsługa klawiaturą, `aria-live` dla zmian statusu, `prefers-reduced-motion`.
- Czerwień (`--danger`) tylko dla błędów, przekroczonych terminów i cofania upoważnienia.

## 9. Definicja ukończenia (DoD)

1. Wszystkie checkboxy z rozdz. 7 spełnione w przeglądarce, na szerokości 390 px i w ramce desktopowej.
2. Brak błędów w konsoli; działa po otwarciu z serwera statycznego w podkatalogu i w oknie prywatnym.
3. `grep` po katalogu `prototyp/` nie znajduje: zasobów z rozdz. 2.2, słów „Skąd to wiemy”, nazw badań i źródeł (OECD, GUS, NN/g, Bain, Eurostat, „badanie”).
4. Kontrasty z tokenów sprawdzone skryptem (≥ 4,5:1 tekst, ≥ 3:1 kontrolki; AAA w „Prościej”).
5. Tekst UI przeszedł checklistę prostego języka (AUDYT B4).
6. Na ścieżce pokazu (AUDYT B6) nie da się trafić na ekran „Ta usługa nie jest częścią pokazu”.
7. Pokaz 3-minutowy (AUDYT B6) da się przeklikać od początku do końca po „Zacznij pokaz od nowa”.

## 10. Poza zakresem

Prawdziwe AI i serwer, głos, wiele języków, pozostałe scenariusze wzorca (stłuczka, kupno auta itd.) poza tym, co zostaje
w szufladzie asystenta, mObywatel Junior, przypomnienia o certyfikacie (opcjonalnie COULD z AUDYT B1, tylko jeśli zostanie czas).

## 11. Korekta do AUDYTU (nie używać na prezentacji)

Sekcja A3 AUDYTU zawiera trzy zarzuty wobec wzorca, które kod wzorca obala:
- tryb domyślny to pole tekstowe, mikrofon jest przyciskiem pomocniczym (głos to osobny widok);
- karty potwierdzenia wzorca pokazują dane i rejestr źródłowy;
- wzorzec ma podgląd statusu PESEL z historią sprawdzeń.
Nasza realna przewaga: proaktywne karty zamiast czatu jako wejścia, jawny odbiorca/kanał/skutek, pełnomocnictwo rodzinne,
dziennik wglądów *urzędów* do rejestrów, selektywne 18+, tryb „Prościej”, oś czasu spraw.
