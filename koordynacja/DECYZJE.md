# Dziennik decyzji (prowadzi koordynator)

| # | Data | Decyzja | Powód |
|---|---|---|---|
| D-01 | 2026-11-28 | Fork kodu wzorca (`mockup/`) jako punkt startu, praca na branchu `prototyp`; `main` zostaje nietknięty | Sprawdzony szkielet (ramka, karty potwierdzeń, silnik czatu), mało czasu |
| D-02 | 2026-11-28 | Statyczna strona, vanilla JS, bez kroku budowania i bez backendu | Hosting bez logowania, zero ryzyka przy pokazie |
| D-03 | 2026-11-28 | Zero danych z badań i „Skąd to wiemy?” w UI; dowody tylko w opisie i na prezentacji | Decyzja człowieka: prototyp ma wyglądać jak produkt |
| D-04 | 2026-11-28 | 4 przepływy: proaktywne 800+, „Pomagam mamie”, dziennik dostępu + 18+, wymiana dowodu | AUDYT: luki, których obecny mObywatel nie zamyka |
| D-05 | 2026-11-28 | Persony z AUDYT B5 (Marta Kowalczyk, Halina, Ewa, Kacper, Jan Mazur) | Dane ze sprawdzonymi sumami kontrolnymi |
| D-06 | 2026-11-28 | Data demo zamrożona: 28.11.2026 10:14 | Jury ogląda w grudniu; liczniki muszą się zgadzać |
| D-07 | 2026-11-28 | Tylko polski, bez głosu i bez prawdziwego AI | Zakres na ~24 h pracy |
| D-08 | 2026-11-28 | Usunąć godło, logo mObywatela, grafiki dokumentów, zdjęcia osób | Wyłączone z licencji MIT wzorca |
| D-09 | 2026-11-28 | Współpraca agentów przez repo wg `koordynacja/ROLE.md` | Cel edukacyjny człowieka: komunikacja agent–agent |
| D-10 | 2026-11-28 | Zegar pokazu startuje o 10:14 i płynie od resetu | Godziny w dziennikach zgadzają się z paskiem statusu |
| D-11 | 2026-11-28 | Fikcyjne nazwy firm w dzienniku dostępu (Ubezpieczenia Bałtyckie S.A., Bank Pomorski S.A.) | Nie sugerujemy, że prawdziwe firmy sprawdzały dane |
| D-12 | 2026-11-28 | Pismo Haliny: decyzja zmieniająca wymiar podatku od nieruchomości (dopłata 86 zł do 10.12.2026) zamiast dodatku osłonowego | Dodatek osłonowy wygasł w 2023 r.; podatek wydaje Urząd Miasta, jest kwota i termin do wyjaśnienia |
| D-13 | 2026-11-28 | Numer upoważnienia `UPW/…` | W UI wszędzie „upoważnienie” |
| D-14 | 2026-11-28 | Panel pokazu poza ramką telefonu na desktopie (≥ 900 px); w aplikacji tylko awatar | Sterowanie pokazem nie może udawać funkcji produktu |
| D-15 | 2026-11-28 | „badanie techniczne” (termin urzędowy) z wyjątkiem w teście czystości | Poprawność wobec jury |
| D-16 | 2026-11-28 | Dopłata w piśmie Haliny: 6,00 zł zamiast 86 zł | Realna stawka podatku od lokali mieszkalnych (~1,25 zł/m²) |
| D-17 | 2026-11-28 | Etykiety potwierdzenia: Odbiorca · Jak wyślemy · Jakie dane przekażemy · Co się stanie potem | Prosty język; ta sama przejrzystość |
| D-18 | 2026-11-28 | Jedna nazwa statusu 800+: „ZUS sprawdza wniosek”; bez obietnicy „5 dni” | Spójność; nie obiecujemy terminu, którego ZUS nie gwarantuje |
| D-19 | 2026-11-29 | Filtr dziennika: „Zastrzeżenie PESEL” | Nazwa ustawowa, spójna z sekcją Prywatność |
| D-20 | 2026-11-29 | Po cofnięciu: „Halina Wiśniewska cofnęła Twoje upoważnienie. Nie masz już dostępu do jej spraw.” | W pokazie jest tylko cofnięcie; konkret zamiast „wygasło lub…” |
| D-21 | 2026-11-29 | Chipy asystenta zależne od osoby i kontekstu | Asystent podpowiada sprawy, które ta osoba naprawdę ma |
| D-22 | 2026-11-29 | Baner: „Działasz w imieniu Haliny Wiśniewskiej (do 30.11.2027)” | Poprawna polszczyzna (dopełniacz) |
| D-23 | 2026-11-29 | Przycisk: „Zgłoś to sprawdzenie do UODO” | Czasownik na początku, forma „Ty” |
| D-24 | 2026-11-29 | Publikacja na własnym VPS (OVHcloud) z subdomeną, nginx + Let's Encrypt | Wybór człowieka; pełna kontrola, niezależne od widoczności repo |
| D-25 | 2026-11-29 | Zero „—” i „–” w prototypie; przeredagowanie zdań, „-” tylko w zakresach | Decyzja człowieka: pauzy kojarzą się z tekstem generowanym przez AI |
| D-26 | 2026-11-29 | Publikacja na Vercel (statyczny katalog `prototyp/`, `npx vercel --prod`) zamiast VPS (zastępuje D-24) | Szybko, bez utrzymania serwera; VPS może zniknąć |
