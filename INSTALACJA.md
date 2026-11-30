# Instrukcja instalacji krok po kroku

Ten przewodnik przeprowadzi Cię przez pełną konfigurację systemu na Twoim zestawie: **Windows PC (Microsoft Edge)** + **iPad Air (M3)** + **iPhone 16 Pro Max**. Całość zajmuje ok. 15–20 minut i nie wymaga żadnych płatnych subskrypcji.

---

## Krok 1: Darmowy klucz Gemini API (Google AI Studio)

1. Na komputerze z Windows otwórz [Google AI Studio – API Keys](https://aistudio.google.com/apikey) i zaloguj się na swoje konto Google (najlepiej to samo, na którym masz Google Drive i Notability).
2. Kliknij **Create API key** (Utwórz klucz API). Jeśli pojawi się prośba o wybór projektu Google Cloud, wybierz domyślny lub utwórz nowy projekt jednym kliknięciem.
3. Skopiuj wygenerowany klucz (zaczyna się zwykle od `AIza...`) i zapisz go tymczasowo w Notatniku — wkleisz go w Kroku 2.

> **Wskazówka:** Domyślny model (`gemini-2.5-flash`) mieści się w darmowym limicie Google AI Studio dla codziennych notatek z lekcji. Nigdy nie wrzucaj tego klucza na GitHuba — przechowujemy go wyłącznie po stronie Google Apps Script.

---

## Krok 2: Google Sheets + Google Apps Script (Backend)

### 2.1. Utworzenie arkusza i wklejenie kodu
1. Otwórz [Google Sheets](https://sheets.google.com) i utwórz nowy pusty arkusz. Nazwij go np. `Niemiecki DSD B2 – Baza`.
2. W górnym menu arkusza kliknij **Rozszerzenia → Apps Script**. Otworzy się edytor Google Apps Script.
3. W lewym pasku kliknij ikonę koła zębatego (**Ustawienia projektu / Project Settings**) i zaznacz opcję:
   - **`Pokaż plik manifestu „appsscript.json” w edytorze`** (*Show "appsscript.json" manifest file in editor*).
4. Wróć do widoku **Edytor** (`< >`):
   - Kliknij plik `Code.gs`, usuń całą jego zawartość i wklej pełny kod z pliku `backend/Code.gs` z tego repozytorium.
   - Kliknij plik `appsscript.json`, usuń zawartość i wklej pełny kod z pliku `backend/appsscript.json`.
5. Naciśnij **Ctrl + S** (Zapisz projekt).

### 2.2. Dodanie klucza `GEMINI_API_KEY`
1. Ponownie wejdź w **Ustawienia projektu** (ikona koła zębatego po lewej).
2. Zjedź na sam dół do sekcji **Właściwości skryptu** (*Script Properties*) i kliknij **Dodaj właściwość skryptu**.
3. Wpisz:
   - **Właściwość (Property):** `GEMINI_API_KEY`
   - **Wartość (Value):** Twój klucz z Kroku 1 (`AIza...`)
4. Kliknij **Zapisz właściwości skryptu**.

### 2.3. Konfiguracja początkowa i harmonogram
1. Wróć do zakładki **Edytor** (`Code.gs`).
2. Na górnym pasku z listą funkcji wybierz **`setupProject`** i kliknij **Uruchom** (*Run*).
3. Przy pierwszym uruchomieniu Google poprosi o uprawnienia:
   - Kliknij **Sprawdź uprawnienia** → wybierz swoje konto Google.
   - Gdy pojawi się ostrzeżenie *„Google nie zweryfikowało tej aplikacji”*, kliknij **Zaawansowane** (*Advanced*) → **Przejdź do: … (niebezpieczne)** → **Zezwól** (*Allow*).
   - *(To Twój własny prywatny skrypt na Twoim koncie — ostrzeżenie pojawia się zawsze przy nieopublikowanych skryptach Apps Script).*
4. Po zakończeniu zobaczysz w dzienniku wykonania (na dole):
   - utworzone zakładki w Google Sheets (`Vocabulary`, `DailySession`, `ProcessedFiles`, `Config`, `Logs`),
   - utworzony folder na Google Drive: `Niemiecki DSD` z podfolderami `Notability` i `Zeszyt`,
   - wygenerowany **`SECRET_PIN`** (np. `DSD-XXXXXX`) — skopiuj go! (Zawsze znajdziesz go też w **Ustawienia projektu → Właściwości skryptu** pod nazwą `SECRET_PIN` albo w menu arkusza **`🇩🇪 Niemiecki DSD → Sprawdź status`**).
5. Teraz z listy funkcji na górnym pasku wybierz **`installScheduleTrigger`** i kliknij **Uruchom**.
   - Zainstaluje to automatyczny wyzwalacz sprawdzający harmonogram (`Europe/Warsaw`: pon 13:35, wt/śr/pt 15:40, czw 16:30, sob/nd 09:00).
   - *(Opcjonalnie: po odświeżeniu karty z Google Sheets zobaczysz w górnym menu własną zakładkę skryptu, z której możesz ręcznie wywoływać synchronizację i sprawdzać status).*

### 2.4. Wdrożenie jako aplikacja internetowa (Web App)
1. W prawym górnym rogu edytora Apps Script kliknij **Wdróż → Nowe wdrożenie** (*Deploy → New deployment*).
2. Kliknij ikonę koła zębatego obok *Wybierz typ* i wybierz **Aplikacja internetowa** (*Web app*).
3. Ustaw dokładnie następujące opcje:
   - **Opis:** `Niemiecki DSD B2 API v1`
   - **Wykonaj jako** (*Execute as*): **`Ja`** (*Me*)
   - **Kto ma dostęp** (*Who has access*): **`Każdy`** (*Anyone*) — *(wymagane, aby PWA na GitHub Pages mogła wysyłać zapytania; dostęp do danych i tak jest zablokowany Twoim `SECRET_PIN`)*.
4. Kliknij **Wdróż** (*Deploy*).
5. Skopiuj **Adres URL aplikacji internetowej** (kończy się na `/exec`, np. `https://script.google.com/macros/s/AKfycb.../exec`). Będzie potrzebny w Kroku 4 i 5.

---

## Krok 3: Notability Auto-Backup (iPad Air M3)

1. Otwórz aplikację **Notability** na iPadzie Air M3.
2. Stuknij ikonę koła zębatego (**Settings / Ustawienia**) w lewym dolnym rogu.
3. Wybierz **Auto-Backup** → **Google Drive** i zaloguj się na to samo konto Google co w Kroku 2.
4. Skonfiguruj opcje kopii zapasowej:
   - **Destination (Folder docelowy):** kliknij i ustaw ścieżkę na `Niemiecki DSD/Notability` (folder został już automatycznie utworzony przez `setupProject()`).
   - **File Format (Format pliku):** **`PDF`**.
   - **Subjects to Back Up (Przedmioty do kopii):** zaznacz **wyłącznie** temat/przedmiot **`Niemiecki`** (odznacz matematykę, fizykę i inne przedmioty, żeby nie trafiały do generatora fiszek!).
5. Zamknij ustawienia. Od teraz każda edycja notatek z niemieckiego w Notability automatycznie wyśle aktualny plik PDF na Google Drive.

---

## Krok 4: Skrót na iPhonie 16 Pro Max — „Zdjęcie zeszytu → Niemiecki”

Poniżej masz **dwa darmowe warianty** (zero płatnych aplikacji). Wybierz ten, który jest dla Ciebie wygodniejszy.

### Wariant A (Rekomendowany): Bezpośrednie wysłanie + natychmiastowa synchronizacja
Zdjęcie leci prosto do Twojego API (`uploadPhoto`), zapisuje się w folderze `Niemiecki DSD/Zeszyt` i od razu uruchamia generowanie fiszek (bez czekania na harmonogram).

1. Otwórz wbudowaną aplikację **Skróty** (*Shortcuts*) na iPhonie i kliknij **`+`** (Nowy skrót).
2. Nazwij skrót: `Zdjęcie zeszytu → Niemiecki`.
3. Dodaj kolejno następujące akcje (wyszukuj je w dolnym pasku):
   1. **Zrób zdjęcie** (*Take Photo*) — `1 zdjęcie`, aparat `Tylny`.
   2. **Zmień rozmiar obrazu** (*Resize Image*) — wybierz zmienną `Zdjęcie`, tryb `Szerokość`, wpisz `1600` (wysokość: Automatycznie).
   3. **Konwertuj obraz** (*Convert Image*) — konwertuj `Obraz o zmienionym rozmiarze` na **`JPEG`**, jakość ok. `80%`, wyłącz „Zachowaj metadane”.
   4. **Zakoduj w Base64** (*Base64 Encode*) — zakoduj `Przekonwertowany obraz`; rozwiń strzałkę opcji i ustaw **Łamanie wierszy (Line Breaks): `Brak (None)`** *(bardzo ważne, żeby JSON był poprawny!)*.
   5. **Tekst** (*Text*) — wklej dokładnie poniższy szablon, podmieniając `TWOJ_SECRET_PIN` na swój PIN, a w miejsce `[Base64]` wstaw zmienną `Zakodowane w Base64` (i w miejscu `[Data]` opcjonalnie zmienną `Bieżąca data` w formacie `yyyy-MM-dd_HH-mm`):
      ```json
      {"action":"uploadPhoto","pin":"TWOJ_SECRET_PIN","payload":{"fileName":"zeszyt_[Data].jpg","mimeType":"image/jpeg","base64Data":"[Base64]","syncAfter":true}}
      ```
   6. **Pobierz zawartość URL** (*Get Contents of URL*):
      - **URL:** wklej swój adres Web App z Kroku 2.4 (`https://script.google.com/macros/s/.../exec`).
      - Rozwiń opcje (`>`):
        - **Metoda:** `POST`
        - **Nagłówki (Headers):** dodaj klucz `Content-Type` o wartości `text/plain;charset=utf-8`
        - **Treść żądania (Request Body):** wybierz **`Plik`** (*File*) i wskaż zmienną **`Tekst`** z kroku 5.
   7. **Pokaż powiadomienie** (*Show Notification*) — wpisz: `Zdjęcie zeszytu wysłane! Fiszki DSD B2 są gotowe.`
4. **Szybkie uruchamianie 1 tapnięciem:**
   - Stuknij ikonę Udostępnij na dole skrótu → **Dodaj do ekranu początkowego** (*Add to Home Screen*), **LUB**
   - Przypisz skrót do **Przycisku czynności (Action Button)** w iPhone 16 Pro Max: *Ustawienia → Przycisk czynności → Skrót → Zdjęcie zeszytu → Niemiecki*.

### Wariant B (Najprostszy do wyklikania — bez JSON-a): Zapis do Google Drive przez aplikację Pliki
Jeśli wolisz prostszy 3-krokowy skrót (zdjęcie trafi na Dysk i zostanie przerobione o godzinie z harmonogramu lub po kliknięciu „Odśwież lekcję teraz” w PWA):

1. Zainstaluj darmową aplikację **Google Drive** na iPhonie i zaloguj się na swoje konto.
2. Otwórz systemową aplikację Apple **Pliki** (*Files*) → zakładka **Przeglądaj** → ikona `...` w prawym górnym rogu → **Edycja** → włącz przełącznik **Dysk Google** (Google Drive).
3. W aplikacji **Skróty** utwórz nowy skrót `Zdjęcie zeszytu → Drive` z 3 akcjami:
   1. **Zrób zdjęcie** (*Take Photo*) — 1 zdjęcie, aparat tylny.
   2. **Konwertuj obraz** (*Convert Image*) — na **`JPEG`**.
   3. **Zapisz plik** (*Save File*) — rozwiń opcje, **wyłącz** „Pytaj, gdzie zapisać” (*Ask Where to Save*), a jako folder docelowy wskaż `Dysk Google → Mój dysk → Niemiecki DSD → Zeszyt`.

> **Wariant C (Awaryjny, bez żadnych skrótów):** W samej aplikacji PWA wejdź w zakładkę **Ustawienia** i użyj przycisku **„Zrób / wybierz zdjęcie zeszytu”** — aplikacja sama zmniejszy zdjęcie i wyśle je z natychmiastową synchronizacją.

---

## Krok 5: GitHub Pages + instalacja PWA na iPhonie i iPadzie

### 5.1. Publikacja na GitHub Pages (Windows PC)
1. Załóż nowe repozytorium na [GitHubie](https://github.com/new) (np. `niemiecki-trening-pwa`; może być **Public**, żeby darmowy GitHub Pages działał bez ograniczeń — w repozytorium nie ma żadnych haseł ani kluczy API).
2. Wrzuć zawartość folderu `C:\Users\natan\.gemini\antigravity\scratch\niemiecki-trening-pwa` do repozytorium (przez Git w terminalu lub przycisk *Upload files* na stronie GitHuba):
   ```powershell
   cd C:\Users\natan\.gemini\antigravity\scratch\niemiecki-trening-pwa
   git init
   git add .
   git commit -m "Initial release: Niemiecki DSD B2 PWA"
   git branch -M main
   git remote add origin https://github.com/<TWOJ_NICK>/niemiecki-trening-pwa.git
   git push -u origin main
   ```
3. Na stronie repozytorium na GitHubie wejdź w **Settings → Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** wybierz **`main`** oraz folder **`/docs`**, a następnie kliknij **Save**.
4. Odczekaj 1–2 minuty i odśwież stronę — na górze pojawi się adres Twojej aplikacji, np.:
   `https://<TWOJ_NICK>.github.io/niemiecki-trening-pwa/`

### 5.2. Instalacja jako aplikacja na iPhone 16 Pro Max i iPad Air M3
1. Otwórz link GitHub Pages w przeglądarce **Safari** (na iOS instalacja PWA działa wyłącznie z Safari).
2. Stuknij ikonę **Udostępnij** (kwadrat ze strzałką w górę) → wybierz **Dodaj do ekranu początkowego** (*Add to Home Screen*) → **Dodaj**.
3. Otwórz aplikację z nowej ikony na ekranie głównym.
4. Przejdź do zakładki **Ustawienia**:
   - Wklej **Web App URL** z Kroku 2.4 (`https://script.google.com/macros/s/.../exec`).
   - Wpisz swój **`SECRET_PIN`** z Kroku 2.3.
   - Kliknij **Zapisz** i **Testuj połączenie**.
5. Gdy zobaczysz zielony status połączenia, kliknij **Odśwież lekcję teraz** — gotowe!

---

## Krok 6: Szybkie testy i rozwiązywanie typowych problemów

### Lista szybkich testów po wdrożeniu
- [ ] **Test połączenia (`health`):** W zakładce *Ustawienia* kliknij „Testuj połączenie”. Powinno pokazać wersję backendu, strefę `Europe/Warsaw`, aktywny klucz Gemini oraz gotowe foldery Drive.
- [ ] **Test pliku:** Wrzuć jedno zdjęcie zeszytu lub testowy PDF z notatkami do `Niemiecki DSD/Notability` albo użyj zdjęcia awaryjnego w *Ustawieniach*.
- [ ] **Test nauki:** Przejdź 2–3 fiszki (kliknij „Umiem” / „Powtórz”), sprawdź lektora `de-DE`, zrób Quiz i sprawdź, czy w arkuszu Google Sheets w zakładce `Vocabulary` zaktualizowało się pudełko (`box`) i data powtórki.
- [ ] **Test eksportu do Quizleta:** W zakładce *Podsumowanie* kliknij **„Kopiuj do Quizleta”**, wejdź na Quizlet → utwórz nowy zestaw → **+ Importuj** → wklej ze schowka (ustawienia: między terminem a definicją = **Tabulator**, między kartami = **Nowy wiersz**).

### Rozwiązywanie typowych problemów

| Problem / Komunikat | Przyczyna | Rozwiązanie |
| :--- | :--- | :--- |
| **`UNAUTHORIZED` / Błędny PIN** | Niezgodny `SECRET_PIN` lub przypadkowa spacja przy wklejaniu. | Sprawdź wartość `SECRET_PIN` w Apps Script (*Ustawienia projektu → Właściwości skryptu*) i wpisz go ponownie w *Ustawieniach* PWA bez spacji. |
| **`NO_KEY` / Brak klucza Gemini** | Nie zapisano `GEMINI_API_KEY` w Script Properties. | W Apps Script wejdź w *Ustawienia projektu → Właściwości skryptu*, dodaj dokładnie `GEMINI_API_KEY` i zapisz. |
| **Błąd 429 / limit zapytań Gemini** | Przekroczony chwilowy limit darmowego planu Gemini API (np. wrzucono naraz wiele dużych plików). | Odczekaj 1–2 minuty i kliknij „Odśwież lekcję teraz”. Skrypt automatycznie pomija już przetworzone pliki (`ProcessedFiles`), więc nie stracisz postępu. |
| **Brak uprawnień Drive / „Aplikacja niezweryfikowana”** | Nie zakończono autoryzacji przy `setupProject()` albo zmieniono uprawnienia. | W Apps Script uruchom ponownie `setupProject()` i przejdź ekran *Zaawansowane → Przejdź do… → Zezwól*. |
| **Pusty folder / komunikat o trybie `review_only`** | Od ostatniej synchronizacji nie pojawił się żaden nowy ani zmieniony plik w `Notability` lub `Zeszyt`. | To celowe zachowanie — w dni bez nowych notatek aplikacja serwuje powtórki ze starego materiału. Jeśli dodałeś plik, sprawdź czy trafił dokładnie do `Niemiecki DSD/Notability` lub `Niemiecki DSD/Zeszyt`. |
| **Plik PDF z Notability został pominięty** | Plik przekracza limit rozmiaru pojedynczego wywołania Apps Script/Gemini (zwykle wielostronicowy skan z dużymi zdjęciami). | Sprawdź zakładkę `Logs` w Google Sheets. W Notability rozdziel bardzo duże zeszyty tematyczne na osobne notatki (np. po rozdziałach). |
| **Zmiany w `Code.gs` nie działają w PWA** | Apps Script serwuje starą wersję wdrożenia, dopóki jej nie zaktualizujesz. | W Apps Script kliknij **Wdróż → Zarządzaj wdrożeniami → ikona ołówka (Edytuj) → Wersja: Nowa wersja → Wdróż**. Adres URL pozostanie ten sam! |
| **Brak dźwięku `de-DE` na iPhonie** | Przełącznik wyciszenia z boku iPhone'a lub brak pobranego głosu niemieckiego. | Wyłącz tryb cichy albo wejdź w *Ustawienia iOS → Dostępność → Zawartość mówiona → Głosy → Niemiecki* i pobierz ulepszony głos (np. Anna / Martin). |
