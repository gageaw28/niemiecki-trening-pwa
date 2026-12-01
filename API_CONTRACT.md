# API Contract: Nauka Niemieckiego — Trening PWA

## Architecture Overview
- **Frontend (`docs/`)**: Static PWA hosted on GitHub Pages (`/docs`). Talks to Google Apps Script Web App URL via HTTPS `fetch`.
- **Backend (`backend/Code.gs`)**: Google Apps Script Web App bound to a Google Sheet, reading Google Drive folders (`Notability/Niemiecki` and `Zeszyt`), calling Gemini API (`gemini-2.5-flash`), storing vocab & Spaced Repetition in Google Sheets, and running a precise `Europe/Warsaw` schedule trigger:
  - Monday: `13:35`
  - Tuesday: `15:40`
  - Wednesday: `15:40`
  - Thursday: `16:30`
  - Friday: `15:40`
  - Saturday & Sunday: `09:00`

## CORS-Safe Transport (Important for Google Apps Script!)
- **GET requests**: `?action=<action>&pin=<SECRET_PIN>`
- **POST requests**: Always sent with `Content-Type: text/plain;charset=utf-8` (avoids CORS preflight `OPTIONS` failure in GAS!) and a JSON-stringified body:
  ```json
  { "action": "<action>", "pin": "<SECRET_PIN>", "payload": { ... } }
  ```
- Every response returns `ContentService.createTextOutput(JSON.stringify(...)).setMimeType(ContentService.MimeType.JSON)`.
- Error format: `{ "ok": false, "error": "Human-readable Polish message", "code": "UNAUTHORIZED|NO_KEY|ERROR" }`.

## Card Object Schema
```json
{
  "id": "v_1732990000_1",
  "term": "die Entwicklung",
  "article": "die",
  "plural": "die Entwicklungen",
  "partOfSpeech": "noun",
  "verbForms": "",
  "translationPl": "rozwój, ewolucja",
  "exampleDe": "Die technische Entwicklung verändert unseren Alltag.",
  "examplePl": "Rozwój technologiczny zmienia naszą codzienność.",
  "cardType": "vocab",
  "grammarNote": "",
  "quizSentence": "Die technische ___ verändert unseren Alltag.",
  "quizAnswer": "Entwicklung",
  "quizDistractors": ["Entscheidung", "Erfahrung", "Erklärung"],
  "sourceLesson": "2026-11-30 Notability: Medien & Technik",
  "sourceFileId": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
  "sourceFileName": "2026-11-30_Medien.pdf",
  "sourceFileUrl": "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view",
  "isNew": true,
  "box": 1,
  "lapses": 0,
  "nextReviewDate": "2026-12-01"
}
```
- `cardType`: `"vocab"` or `"grammar"`.
- `partOfSpeech`: `"noun" | "verb" | "adj" | "phrase" | "grammar"`.
- `isNew`: `true` if from the latest lesson (~70% target), `false` if spaced-repetition review (~30% target, or 100% on no-new-lesson review days).
- `term` ALWAYS includes the article for nouns (e.g. `"die Entwicklung"`) and reflexive/preposition for verbs when relevant (e.g. `"sich interessieren für (+ Akk.)"`).

## Endpoints

### 1. `GET ?action=getSession&pin=...`
Returns today's active daily session:
```json
{
  "ok": true,
  "session": {
    "date": "2026-11-30",
    "mode": "lesson_plus_review",
    "lessonTitle": "Medien & Technik (Notability + Zeszyt)",
    "generatedAt": "2026-11-30T15:41:02+01:00",
    "newCount": 14,
    "reviewCount": 6,
    "sources": [
      {
        "fileId": "1AbCdEf...",
        "fileName": "2026-11-30_Medien.pdf",
        "folder": "Notability",
        "mimeType": "application/pdf",
        "lessonTitle": "Medien & Technik",
        "cardsExtracted": 14,
        "processedAt": "2026-11-30T15:41:02+01:00",
        "fileUrl": "https://drive.google.com/file/d/1AbCdEf.../view"
      }
    ],
    "cards": [ /* Card[] */ ]
  },
  "stats": {
    "totalVocab": 128,
    "masteredCount": 54,
    "streakDays": 6,
    "lastSyncAt": "2026-11-30T15:41:02+01:00"
  },
  "recentFiles": [ /* Processed source files with fileUrl */ ]
}
```
- `mode`: `"lesson_plus_review"` | `"review_only"` | `"empty"`.

### 2. `POST` `action: "submitReview"`
Payload:
```json
{
  "results": [
    { "id": "v_1732990000_1", "knew": true },
    { "id": "v_1732990000_2", "knew": false }
  ]
}
```
Updates Leitner/SM-2 box, `nextReviewDate`, `lapses`, and streak in Google Sheets.
Response: `{ "ok": true, "updated": 2, "stats": { ... } }`.

### 3. `POST` `action: "triggerSync"`
Payload: `{ "force": false }`
Scans Google Drive folders (`Notability/Niemiecki` & `Zeszyt`) for new/modified PDFs & images, extracts German lesson cards via Gemini API, deduplicates & merges into `Vocabulary` sheet, rebuilds `DailySession`, and returns the exact same shape as `getSession`.

### 4. `POST` `action: "uploadPhoto"`
Payload:
```json
{
  "fileName": "zeszyt_2026-11-30.jpg",
  "mimeType": "image/jpeg",
  "base64Data": "<raw base64 without data: prefix>",
  "syncAfter": true
}
```
Saves the photo into the `Zeszyt` Google Drive folder and (when `syncAfter: true`) immediately runs `syncDailyLesson()`, returning `{ "ok": true, "fileId": "...", "session": { ... }, "stats": { ... } }`.

### 5. `GET ?action=health&pin=...`
Returns `{ "ok": true, "version": "1.1.0", "timezone": "Europe/Warsaw", "hasGeminiKey": true, "foldersReady": true }`.

### 6. `GET ?action=getSources&pin=...`
Returns `{ "ok": true, "files": [ /* up to 25 recent processed files with fileUrl */ ] }`.

### 7. `POST` `action: "updateCard"`
Payload: `{ "id": "...", "term": "...", "article": "der|die|das|", "plural": "...", "partOfSpeech": "noun|verb|adj|phrase|grammar", "verbForms": "...", "translationPl": "...", "exampleDe": "...", "examplePl": "...", "cardType": "vocab|grammar", "grammarNote": "...", "quizSentence": "...", "quizAnswer": "..." }`.
Updates the card in `Vocabulary` sheet and returns `{ "ok": true, "card": { ... }, "session": { ... }, "stats": { ... }, "recentFiles": [ ... ] }`.

### 8. `POST` `action: "deleteCard"`
Payload: `{ "id": "..." }`.
Removes the card from `Vocabulary` and today's `DailySession` sheets, returning `{ "ok": true, "deletedId": "...", "session": { ... }, "stats": { ... }, "recentFiles": [ ... ] }`.

### 9. `GET ?action=listDriveFiles&pin=...`
Lists up to 40 supported PDF and image files from `Notability/Niemiecki` and `Zeszyt` (newest first) with size, `tooLarge` flag, Drive URL, and processed metadata.

### 10. `POST` `action: "inspectFile"`
Payload: `{ "fileId": "..." }`.
Uses Gemini to inspect a scanned PDF/image and return a lightweight table of contents: `{ "ok": true, "file": { ... }, "inspection": { "summary": "...", "pageCountEstimate": 6, "sections": [{ "id": "sec_1", "title": "...", "pages": "str. 1-2", "description": "..." }] } }`.

### 11. `POST` `action: "generateFromFile"`
Payload: `{ "fileId": "...", "selectedSections": ["..."], "customScope": "strony 2-4, zad. 3", "includeReview": true }`.
Extracts flashcards strictly from the chosen sections/pages of the file, merges into `Vocabulary`, builds today's `DailySession` (70/30 mix when `includeReview: true`, or focused only on the selected fragment when `includeReview: false`), and returns `{ "ok": true, "extractedCount": 12, "scopeLabel": "...", "session": { ... }, "stats": { ... }, "recentFiles": [ ... ] }`.
