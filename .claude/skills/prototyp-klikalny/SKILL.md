---
name: prototyp-klikalny
description: Zasady budowy realistycznego, klikalnego prototypu aplikacji mobilnej w vanilla HTML/CSS/JS (ekrany, stany, komponenty, dostępność, testy zrzutami). Użyj przy każdej pracy w katalogu prototyp/.
---

# Klikalny prototyp, który wygląda jak produkt

Prototyp ocenia jury w kilka minut. Wygrywa ten, który **nie łamie iluzji**: każde kliknięcie coś robi,
dane wyglądają prawdziwie, nic nie jest „lorem ipsum”, nic nie wygląda jak makieta.

## 1. Zasady nadrzędne

1. **Brak ślepych zaułków.** Każdy element, który wygląda na klikalny, działa. Jeśli coś jest poza zakresem,
   pokaż uczciwy, ładny stan („Ta usługa nie jest częścią pokazu”) zamiast niczego. Z każdego ekranu jest droga powrotu.
2. **Ścieżka główna jest bez skazy, ścieżki boczne są wiarygodne.** Najpierw dopracuj przepływ z pokazu,
   potem stany błędów, puste i sukcesu. Każdy przepływ ma co najmniej jeden pokazowy stan błędu.
3. **Prawdziwe dane.** Tylko dane z `js/dane.js`. Żadnych „Jan Kowalski 12345”. Daty, kwoty i numery muszą się zgadzać
   między ekranami (ta sama kwota na karcie, w podsumowaniu i na osi czasu).
4. **Deterministyczny stan.** Jeden obiekt stanu, jedna funkcja `render()` na ekran, zmiana stanu → ponowne renderowanie.
   Stan w `localStorage` (try/catch). Zawsze działa „Zacznij pokaz od nowa”.
5. **Sterowanie pokazem oddzielone od produktu.** Przełącznik persony, reset, „Pokaż: po wizycie” są wyraźnie oznaczone jako
   kontrolki pokazu i nie udają funkcji aplikacji.
6. **Zero „raportu” w UI.** Żadnych liczb z badań, źródeł naukowych, „Skąd to wiemy?” (SPEC 2.1).

## 2. Struktura kodu (vanilla, bez budowania)

- Ekran = funkcja zwracająca HTML (`template literal`) + funkcja podpinająca zdarzenia. Delegacja zdarzeń przez `data-akcja`.
- Wspólne komponenty w `js/ui.js`: `kartaSprawy()`, `kartaDokumentu()`, `osCzasu()`, `potwierdzenie()`, `faceId()`, `toast()`,
  `arkusz()` (bottom sheet), `banerKontekstu()`. Nie kopiuj HTML między ekranami.
- Nawigacja: stos ekranów w zakładce; przycisk „Wstecz” zawsze w tym samym miejscu; zmiana ekranu przenosi fokus na nagłówek `h1`.
- Escapuj wszystko, co trafia do HTML z danych (`esc()` z wzorca).
- Tylko ścieżki względne. Brak zależności z CDN.

## 3. Wzorce komponentów

- **Karta sprawy (Start):** ikona + etykieta rodzaju („Nowe świadczenie”), nagłówek z konkretem („800+ dla Zofii — gotowe do wysłania”),
  1–2 zdania z terminem/kwotą, **jeden** główny przycisk z czasownikiem, opcjonalnie jeden link drugorzędny.
- **Potwierdzenie przed wysłaniem:** odbiorca, kanał, przekazywane dane, skutek; przycisk główny „Potwierdź … i wyślij”; alternatywa PIN.
- **Face ID:** krótka animacja (≤ 1,5 s), potem stan sukcesu. Szanuj `prefers-reduced-motion`.
- **Oś czasu:** 4 etapy, każdy: stan (gotowe / trwa / czeka) jako ikona + tekst + kolor, data lub „wyślemy powiadomienie”.
- **Baner kontekstu** (działanie w imieniu kogoś): przyklejony u góry, kontrastowy, zawsze z „Wróć do siebie”.
- **Arkusz od dołu:** uchwyt, tytuł, zamknięcie przyciskiem i Esc, fokus uwięziony w arkuszu, scrim.
- **Statusy:** zawsze ikona + tekst + kolor. Czerwień tylko dla błędów i przekroczonych terminów.

## 4. Szlif wizualny (to odróżnia produkt od makiety)

- Skala odstępów 4/8/12/16/24/32 px — nic pomiędzy. Spójne zaokrąglenia (np. 12 px karty, 999 px pigułki).
- Skala typografii tylko z `tokens.css`. Maks. 2 grubości na ekranie. Liczby i kwoty: `font-variant-numeric: tabular-nums`.
- Cienie subtelne, jeden poziom dla kart, mocniejszy dla arkuszy.
- Ruch 150–250 ms, `ease-out`; bez animacji dla samej animacji.
- Ikony z jednego zestawu (obrys 1,6–1,8 px jak we wzorcu), zawsze z podpisem.
- Długie teksty się zawijają; żadnych sztywnych wysokości; sprawdź „Prościej” — nic nie może się ucinać.
- Pierwszy ekran każdej persony ma wyglądać jak zrzut ze sklepu z aplikacjami.

## 5. Dostępność (minimum, nie opcja)

Cele ≥ 48 px (≥ 56 w „Prościej”), widoczny focus, cała obsługa klawiaturą, `aria-live="polite"` przy zmianach statusu,
role i etykiety dla przycisków-ikon, kontrast z tokenów, brak przeciągania jako jedynej metody, `lang="pl"`.

## 6. Tekst

Prosty język (AUDYT B4): „Ty”, strona czynna, 8–14 słów w zdaniu, najpierw termin/kwota/akcja, skróty rozwinięte przy pierwszym użyciu.
Przyciski to czasowniki („Sprawdź i potwierdź”), nie „OK”/„Dalej” tam, gdzie da się nazwać czynność.

## 7. Sprawdzanie własnej pracy (po każdym zadaniu)

1. Uruchom serwer statyczny z katalogu nadrzędnego (`python3 -m http.server` albo `npx serve`), otwórz `/prototyp/`.
2. Przeklikaj przepływ testem Playwright (preferowane) w rozdzielczości 390×844; zero błędów w konsoli.
3. Zrób zrzuty każdego ekranu przepływu (tryb zwykły, a dla Haliny „Prościej”) do `koordynacja/zrzuty/Z-XXX-<ekran>.png`.
4. **Obejrzyj swoje zrzuty** i oceń je jak wymagający projektant: wyrównania, ucięte teksty, spójność odstępów, hierarchia.
   Popraw, zanim oddasz zadanie.
5. W raporcie wypisz, które checkboxy z SPEC rozdz. 7 są spełnione.
