# Kolejka zadań

Kolejność = priorytet. Kryteria akceptacji są w `SPEC.md` (rozdz. 7 i 9). Wykonawca zmienia tylko pole *Status*.
Punkty kontrolne (**PK**) to miejsca, w których koordynator powinien zrobić przegląd; wykonawca i tak idzie dalej.

---

### Z-001 Szkielet forka i czystość licencyjna
- **Status:** ZAAKCEPTOWANE
- **Zakres:** utwórz `prototyp/` na bazie `mockup/` (SPEC rozdz. 3–4). Usuń moduły i zasoby z SPEC 2.2 i tabeli w rozdz. 3.
  Własne karty dokumentów w CSS/SVG, neutralna sylwetka zamiast zdjęć, własny znak tekstowy zamiast logo.
  `css/tokens.css` z AUDYT B3 (oba tryby). Fonty lokalne/systemowe. Znak autorów pod ramką.
- **Gotowe gdy:** strona otwiera się z serwera statycznego w podkatalogu, bez błędów w konsoli, ramka telefonu działa,
  `grep` z SPEC 9.3 (część o zasobach) nic nie znajduje.

### Z-002 Dane i stan
- **Status:** ZAAKCEPTOWANE
- **Zakres:** `js/dane.js` (5 person + Zofia, dokładnie AUDYT B5, każda persona 2–4 dokumenty), `js/stan.js`
  (localStorage w try/catch, stan współdzielony między personami, „Zacznij pokaz od nowa”), zamrożona data demo 28.11.2026 10:14.
- **Gotowe gdy:** prosty test jednostkowy (Node lub w przeglądarce) sprawdza sumy kontrolne PESEL/dowodów/IBAN z `dane.js`
  oraz liczniki 76 i 48 dni i kwotę 506,70 zł.

### Z-003 Nawigacja, Start, przełącznik persony, tryb „Prościej” — **PK1**
- **Status:** ZAAKCEPTOWANE; raport `raporty/004-Z-003.md`
- **Zakres:** SPEC rozdz. 6: dolna nawigacja 4 zakładek, górny pasek, puste-ale-ładne szkielety Dokumenty/Sprawy/Prywatność,
  Start z sekcją *Do załatwienia* (karty z danych), Dokumenty z *Uporządkuj* (W górę / W dół, aria-live), przełącznik „Prościej”,
  ekran „O prototypie”. Halina startuje w „Prościej”.
- **Gotowe gdy:** zrzuty Start każdej persony w obu trybach w `koordynacja/zrzuty/`.

### Z-004 P1: proaktywne 800+ (Marta) — **PK2**
- **Status:** ZAAKCEPTOWANE
- **Notatka:** raport `raporty/005-Z-004.md`
- **Zakres:** SPEC 7/P1, AUDYT B2 ekrany 1.1–1.4. Zbuduj tu wspólne komponenty: karta potwierdzenia z blokiem
  Odbiorca/Kanał/Dane/Skutek + Face ID/PIN, oś czasu sprawy. Użyjesz ich w P2–P4.
- **Gotowe gdy:** wszystkie checkboxy P1 przechodzą w teście e2e.

### Z-005 P4: wymiana dowodu (Jan)
- **Status:** ZAAKCEPTOWANE
- **Notatka:** zmiany z uwag 005 wprowadzone (raport 006)
- **Zakres:** SPEC 7/P4, AUDYT B2 ekrany 4.1–4.4, plik .ics generowany lokalnie, przełącznik „Pokaż: po wizycie”.

### Z-006 P3: dziennik dostępu + kod 18+ (Kacper)
- **Status:** ZAAKCEPTOWANE
- **Notatka:** raport `raporty/007-Z-006.md`
- **Zakres:** SPEC 7/P3, AUDYT B2 ekrany 3.1–3.3. Generator QR i licznik możesz wziąć z `mockup/znak*.js`.

### Z-007 P2: „Pomagam mamie” (Halina ↔ Ewa) — **PK3**
- **Status:** ZAAKCEPTOWANE
- **Notatka:** raport `raporty/008-Z-007.md` (dopłata 6 zł z D-16 i filtr „Zastrzeżenie PESEL” z D-19 zrobione)
- **Zakres:** SPEC 7/P2, AUDYT B2 ekrany 2.1–2.4. Najtrudniejsze zadanie: stan dzielony przez dwie persony,
  dziennik działań, cofnięcie, stan bez upoważnienia.

### Z-008 Szuflada asystenta
- **Status:** ZAAKCEPTOWANE
- **Notatka:** raport `raporty/009-Z-008.md` (punkty 1–3 z uwag 008 zrobione)
- **Zakres:** SPEC rozdz. 6 i 7/Wspólne. Silnik skryptowy z `mockup/core.js` + `scenarios.js`, przycięty.
  Chipy kontekstowe, „Wyjaśnij prostym językiem” dla pisma z P2, odpowiedź poza zakresem. Asystent nigdy nie wysyła wniosków.

### Z-009 Pełny pokaz, audyt i szlif — **PK4**
- **Status:** ZAAKCEPTOWANE
- **Notatka:** poprawki z uwag 010 zrobione (raport 011)
- **Zakres:** test e2e całego 3-minutowego pokazu (AUDYT B6) od „Zacznij pokaz od nowa”; podagenci:
  `audytor-dostepnosci` i `redaktor-jezyka`; poprawki; SPEC rozdz. 9 w całości.

### Z-010 Publikacja
- **Status:** ZABLOKOWANE
- **Notatka:** zmiana decyzji: Vercel zamiast VPS (D-26); wdrożenie robi człowiek przez `npx vercel --prod` z katalogu `prototyp/`
- **Zakres:** workflow GitHub Actions publikujący `prototyp/` na GitHub Pages (albo instrukcja dla Netlify/Cloudflare Pages).
  Włączenie hostingu w ustawieniach robi **człowiek** — przygotuj instrukcję krok po kroku w raporcie i ustaw `ZABLOKOWANE`.
- **Gotowe gdy:** człowiek potwierdzi publiczny adres https działający w oknie prywatnym.

### Z-011 Usuń pauzy i półpauzy (decyzja człowieka, PILNE)
- **Status:** ZAAKCEPTOWANE
- **Notatka:** raport `raporty/012-Z-011.md`
- **Zakres (D-25):** w całym `prototyp/` nie może być znaków „—” (pauza) ani „–” (półpauza): teksty UI, `<title>`, `aria-label`, ogłoszenia,
  treść pliku .ics, dane w `dane.js`, a dla porządku także komentarze. Teraz jest ich 9 + 7.
  1. **Najpierw przeredaguj zdanie** tak, żeby myślnik nie był potrzebny: dwukropek, kropka, przecinek albo nawias.
     Przykłady: „800+ dla Zofii — gotowe do wysłania” → „800+ dla Zofii: gotowe do wysłania”; „Twój nowy dowód — postęp sprawy” → „Postęp sprawy: nowy dowód osobisty”;
     „Najpierw złóż wniosek — termin wizyty wybierzesz w nim.” → „Najpierw złóż wniosek. Termin wizyty wybierzesz w nim.”;
     `<title>`: „mObywatel: prototyp konkursowy”.
  2. Zwykły łącznik „-” tylko tam, gdzie pasuje naturalnie: zakresy („4-8 cyfr”, „ekrany 1.1-1.4”), słowa złożone.
  3. Cytat z pisma (`dane.js`): „ustawy z dnia 29 sierpnia 1997 r. Ordynacja podatkowa” (bez myślnika).
  4. `asystent.js` `nazwaSprawy()` dzieli tytuł po „ — ”. Zmień logikę razem z tytułami (np. osobne pole z krótką nazwą sprawy), żeby przyciski
     w odpowiedzi „poza zakresem” nadal pokazywały „800+ dla Zofii”.
  5. **Test czystości:** dopisz do `jednostkowe/czystosc.test.mjs` zakaz „—” i „–” we wszystkich plikach `prototyp/`.
- **Gotowe gdy:** `grep -rn '[—–]' prototyp/` nic nie zwraca, testy jednostkowe i e2e przechodzą, zrzuty pokazu odświeżone, redaktor przeczytał zmienione zdania.
