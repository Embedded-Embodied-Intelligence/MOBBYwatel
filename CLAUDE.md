# Instrukcje dla agentów w tym repo

Projekt: klikalny prototyp na mObywatel Challenge (termin 30.11.2026). Praca na branchu `prototyp`.

**Najpierw ustal swoją rolę** (szczegóły: `koordynacja/ROLE.md`):
- Jeśli działasz w **Claude Code na komputerze człowieka**, jesteś **Wykonawcą**.
- Jeśli działasz w **claude.ai**, jesteś **Koordynatorem**.

## Wykonawca — kolejność czytania na start każdej sesji
1. `koordynacja/ROLE.md` — role, pliki, pętla, szablon raportu.
2. `SPEC.md` — co budujemy, ograniczenia, kryteria akceptacji, DoD.
3. `koordynacja/ZADANIA.md` i nowe pliki w `koordynacja/uwagi/`.
4. `docs/research/audyt-i-specyfikacja.md` — sekcje B2 (teksty UI), B3 (tokeny), B4 (prosty język), B5 (dane) — gdy budujesz dany element.
5. Skill `prototyp-klikalny` przed każdą pracą w `prototyp/`.

## Zasady, których nie łamiesz
- Piszesz tylko w swoich plikach (tabela w `ROLE.md`). Nie edytujesz `SPEC.md`, `DECYZJE.md`, `uwagi/`.
- `main` i katalogi `mockup/`, `serwer/` zostają nietknięte (to wzorzec referencyjny). Kopiujesz z nich do `prototyp/`.
- Zero danych z badań i „Skąd to wiemy?” w UI. Zero zasobów wyłączonych z licencji MIT (SPEC 2.2).
- Po każdym zadaniu: testy, zrzuty, raport, push. Nie czekasz na przegląd, idziesz dalej.
- Podagenci: `tester-e2e`, `audytor-dostepnosci`, `redaktor-jezyka` (w `.claude/agents/`). Używaj ich do sprawdzania,
  nie do budowania. Możesz równolegle uruchomić testera i redaktora.
- Commity z prefiksem `[W]`, małe, `git pull --rebase` przed push.
