# Nauka Niemieckiego — Trening PWA

Lekka, mobilna aplikacja webowa (PWA) zaprojektowana do szybkiej nauki i powtórek z **lekcji języka niemieckiego** (np. w przerwach między seriami treningowymi lub w trakcie 5-minutowego podsumowania dnia).

System automatycznie pobiera Twoje notatki z **Notability (folder `Notability/Niemiecki`)** oraz zdjęcia zeszytu z folderu **`Zeszyt`**, zamienia je przez **Gemini API** w fiszki i quizy kontekstowe, przechowuje w **Google Sheets** z algorytmem powtórek (Spaced Repetition) i serwuje codzienną sesję w aplikacji na **GitHub Pages**.

---

## Architektura systemu

```mermaid
flowchart LR
    A["Notability (iPad Air M3)<br/>Auto-Backup PDF"] --> C["Google Drive<br/>Notability/Niemiecki"]
    B["iPhone<br/>Apple Shortcut / Aparat PWA"] --> D["Google Drive<br/>Nauka Niemieckiego/Zeszyt"]
    C --> E["Google Apps Script<br/>Harmonogram + Web App API"]
    D --> E
    E <--> F["Gemini API<br/>(gemini-2.5-flash)"]
    E <--> G["Google Sheets<br/>Baza słownictwa + SRS"]
    E <--> H["GitHub Pages PWA (/docs)<br/>Safari / iOS Standalone"]
```

- **Zero płatnych serwerów i baz danych:** całość działa na darmowych planach Google Drive, Google Sheets, Google Apps Script, Gemini API (AI Studio) oraz GitHub Pages.
- **Prywatny dostęp:** każdy request do backendu jest chroniony Twoim kluczem `SECRET_PIN`.

---

## Funkcje aplikacji

- **Obsługa jedną ręką:** duże kafelki, brak wpisywania tekstu na klawiaturze, wyraźny kontrast (motyw ciemny i jasny) oraz wsparcie `safe-area` dla iPhone'a i iPada.
- **Wybór zakresu z zeskanowanego PDF-a:** gdy skanujesz cały rozdział lub arkusz kart pracy w PDF, ale na lekcji przerabiacie tylko część, możesz wybrać konkretny plik z `Notability/Niemiecki`, rozpoznać jego sekcje/strony przez AI (lub wpisać zakres stron/zadań ręcznie) i wygenerować powtórkę wyłącznie z wybranego fragmentu.
- **Wymowa `de-DE` na 1 klik:** wbudowany lektor (Web Speech API) odczytujący słówko lub całe zdanie przykładowe.
- **Kompletne fiszki z lekcji niemieckiego:**
  - rzeczowniki zawsze z rodzajnikiem (`der/die/das`) i liczbą mnogą,
  - czasowniki z formami podstawowymi i rekcją (np. `sich interessieren für (+ Akk.)`),
  - naturalne zdania przykładowe DE + PL oraz krótkie fiszki gramatyczne, jeśli gramatyka pojawiła się w notatkach.
- **Inteligentna sesja dzienna (~20 kart):**
  - ~70% materiału z najnowszej lekcji (`isNew: true`),
  - ~30% powtórek z algorytmu **Spaced Repetition** (pudełka 1–5: interwały 1, 3, 7, 14, 30 dni),
  - w dni bez nowych notatek automatyczny tryb `review_only`, który podtrzymuje codzienną serię (streak 7/7).
- **Tryb Quiz (Kontekst):** 4 duże kafelki z dystraktorami (uzupełnianie luki w zdaniu) — zero pisania na klawiaturze.
- **5-minutowe podsumowanie & eksport do Quizleta:**
  - szybka mini-powtórka słówek oznaczonych jako trudne („Powtórz” lub błędne w Quizie),
  - 1-klik **„Kopiuj do Quizleta”** (czysty format TSV `Term\tDefinition`, deduplikowany, z podaną dokładną liczbą fiszek).
- **Awaryjne zdjęcie zeszytu w PWA + Tryb Demo:** możesz wysłać zdjęcie zeszytu bezpośrednio z zakładki *Sync* (z automatyczną kompresją na urządzeniu), a przed podpięciem backendu przetestować aplikację na wbudowanym zestawie Demo.

---

## Harmonogram automatycznej synchronizacji (`Europe/Warsaw`)

Backend sprawdza nowe pliki na Google Drive raz dziennie, tuż po ustawionej godzinie lekcji/poranka:

| Dzień tygodnia | Godzina synchronizacji | Cel |
| :--- | :---: | :--- |
| **Poniedziałek** | `13:35` | Po lekcji niemieckiego |
| **Wtorek** | `15:40` | Po lekcji niemieckiego |
| **Środa** | `15:40` | Po lekcji niemieckiego |
| **Czwartek** | `16:30` | Po lekcji niemieckiego |
| **Piątek** | `15:40` | Po lekcji niemieckiego |
| **Sobota** | `09:00` | Poranna sesja powtórkowa / weekend |
| **Niedziela** | `09:00` | Poranna sesja powtórkowa / weekend |

Dodatkowo w dowolnym momencie możesz uruchomić ręczne odświeżenie przyciskiem **„Odśwież lekcję teraz”** w aplikacji lub wysłać zdjęcie zeszytu z natychmiastową synchronizacją.

---

## Struktura projektu

```text
niemiecki-trening-pwa/
├── README.md                 # Przegląd projektu (ten plik)
├── INSTALACJA.md             # Kompletna instrukcja wdrożenia krok po kroku
├── API_CONTRACT.md           # Kontrakt API między backendem a PWA
├── backend/
│   ├── Code.gs               # Google Apps Script (Drive, Gemini, Sheets, SRS, API)
│   └── appsscript.json       # Manifest GAS (strefa czasowa, uprawnienia, Web App)
└── docs/                     # Statyczna aplikacja PWA serwowana przez GitHub Pages
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── sw.js                 # Service Worker (cache offline)
    ├── manifest.json         # Manifest PWA (iOS/Android)
    └── icons/                # Ikony aplikacji
```

---

## Szybkie linki

- **[INSTALACJA.md](./INSTALACJA.md)** — pełna instrukcja konfiguracji od zera (Gemini API, Google Sheets/Apps Script, Notability, Skrót na iPhone, GitHub Pages, rozwiązywanie problemów).
- **[API_CONTRACT.md](./API_CONTRACT.md)** — specyfikacja endpointów (`getSession`, `submitReview`, `triggerSync`, `uploadPhoto`, `health`) i schematu fiszki.
