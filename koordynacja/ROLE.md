# Role i protokół współpracy

W projekcie pracują dwa agenty i ludzie. Komunikują się **wyłącznie przez branch `prototyp` w tym repo**.
Żaden agent nie widzi rozmowy drugiego. Co nie jest zapisane w repo, nie istnieje.

## Kto jest kim

### Koordynator — Claude w claude.ai (przeglądarka)
- **Właściciel:** `SPEC.md`, `docs/`, `koordynacja/ZADANIA.md`, `koordynacja/DECYZJE.md`, `koordynacja/uwagi/`.
- Robi research, podejmuje decyzje produktowe, dzieli pracę na zadania, przegląda raporty i zrzuty ekranu wykonawcy.
- Akceptuje zadania albo zleca poprawki. Odpowiada na pytania wykonawcy.
- **Nie pisze kodu aplikacji** (`prototyp/`). Wyjątek: człowiek wprost o to poprosi.
- Działa tylko wtedy, gdy człowiek otworzy rozmowę w claude.ai. Nie zakładaj, że odpowie szybko.

### Wykonawca — Claude Code CLI (komputer człowieka)
- **Właściciel:** `prototyp/`, `testy/`, `koordynacja/raporty/`, `koordynacja/zrzuty/`, `.github/workflows/`.
- Buduje zadania z kolejki, testuje, robi zrzuty ekranu, pisze raporty.
- Może uruchamiać podagentów z `.claude/agents/` (tester, audytor dostępności, redaktor języka).
- **Nie zmienia** `SPEC.md`, `ZADANIA.md` (poza polem *Status*), `DECYZJE.md` ani `uwagi/`.
  Gdy uważa, że SPEC jest błędny, pisze to w raporcie w sekcji *Pytania do koordynatora*.

### Ludzie — Kamil Piejko, Mateusz Grabowski
- Uruchamiają obu agentów, przekazują „pałeczkę” („koordynatorze, jest nowy raport”).
- **Ostatnie słowo** we wszystkim. Sami robią: publikację w internecie (ustawienia hostingu), wysłanie zgłoszenia, nagranie wideo.
- Polecenie człowieka ma pierwszeństwo przed `ZADANIA.md`. Wykonawca odnotowuje je w raporcie.

## Pliki komunikacji

| Plik | Pisze | Czyta | Po co |
|---|---|---|---|
| `SPEC.md` | Koordynator | Wykonawca | Co budujemy i kryteria akceptacji |
| `koordynacja/ZADANIA.md` | Koordynator (wykonawca tylko pole *Status*) | Obaj | Kolejka zadań |
| `koordynacja/DECYZJE.md` | Koordynator | Obaj | Dziennik decyzji i ich powodów |
| `koordynacja/raporty/NNN-Z-XXX.md` | Wykonawca | Koordynator | Raport po zadaniu (szablon niżej) |
| `koordynacja/uwagi/NNN-Z-XXX.md` | Koordynator | Wykonawca | Przegląd: akceptacja albo poprawki |
| `koordynacja/zrzuty/Z-XXX-*.png` | Wykonawca | Koordynator | Dowód wizualny (koordynator ogląda obrazy) |

`NNN` to kolejny numer (001, 002…), żeby kolejność była jasna.

## Statusy zadań

`DO ZROBIENIA` → `W TOKU` → `DO PRZEGLĄDU` → `ZAAKCEPTOWANE` albo `DO POPRAWY` (→ znów `W TOKU`).
`ZABLOKOWANE` = czeka na człowieka albo koordynatora; w polu *Notatka* napisz na co.

## Pętla wykonawcy (jedna iteracja)

1. `git pull --rebase`.
2. Przeczytaj nowe pliki w `koordynacja/uwagi/`. Zadania `DO POPRAWY` mają pierwszeństwo przed nowymi.
3. Weź pierwsze zadanie `DO ZROBIENIA` (albo `DO POPRAWY`) w kolejności z `ZADANIA.md`, ustaw *Status* na `W TOKU`, commit.
4. Zbuduj. Sprawdź kryteria akceptacji z `SPEC.md` przypisane do zadania. Uruchom testy, zrób zrzuty ekranu (390×844).
5. Napisz raport, ustaw *Status* `DO PRZEGLĄDU`, commit i push.
6. **Nie czekaj na przegląd.** Przejdź do następnego zadania. Przegląd koordynatora przychodzi asynchronicznie.
7. Pytanie blokujące: przyjmij najrozsądniejsze założenie, zapisz je w raporcie jako *Założenie*, idź dalej.
   Zatrzymaj się tylko, gdy decyzja jest nieodwracalna albo wymaga człowieka (hosting, konta, płatności).

## Pętla koordynatora

1. Człowiek mówi „jest nowy raport” → koordynator pobiera repo, czyta raporty, ogląda zrzuty, sprawdza kod wyrywkowo.
2. Pisze `uwagi/NNN-Z-XXX.md`: **AKCEPTUJĘ** albo **POPRAWKI** (lista konkretnych, sprawdzalnych punktów).
3. Aktualizuje statusy w `ZADANIA.md`, dopisuje nowe zadania i decyzje. Commit i push.

## Szablon raportu wykonawcy

```markdown
# Raport NNN — Z-XXX: <tytuł>
Data i godzina:
## Co zrobiłem
## Jak sprawdziłem (komendy i wyniki; który checkbox ze SPEC spełniony)
## Zrzuty ekranu (ścieżki w koordynacja/zrzuty/)
## Odstępstwa od SPEC i założenia
## Pytania do koordynatora
## Następne zadanie
```

## Szablon uwag koordynatora

```markdown
# Uwagi NNN — Z-XXX
Werdykt: AKCEPTUJĘ | POPRAWKI
## Poprawki (każda sprawdzalna)
## Co jest dobre (żeby nie zepsuć)
## Decyzje / odpowiedzi na pytania
```

## Zasady commitów

- Prefiks: `[K]` koordynator, `[W]` wykonawca, `[L]` człowiek. Przykład: `[W] Z-004: przepływ 800+, ekrany 1.1–1.4`.
- Małe commity, push po każdym zadaniu. Przed push zawsze `git pull --rebase`.
- Każdy pisze tylko w swoich plikach (tabela wyżej), więc konfliktów nie powinno być.
