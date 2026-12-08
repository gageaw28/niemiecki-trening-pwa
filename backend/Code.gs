/**
 * Nauka Niemieckiego — Google Apps Script Backend
 *
 * Bound to a Google Spreadsheet. Scans Google Drive folders:
 *   Notability/Niemiecki/  (PDF notes & scanned worksheets from Notability)
 *   Nauka Niemieckiego/Zeszyt/ (photos JPG/PNG/HEIC/WEBP or PDF)
 *
 * Extracts German vocabulary & grammar flashcards via Gemini API (full file or
 * user-selected pages/sections of scanned PDFs), stores deduplicated items with
 * Leitner/SM-2 Spaced Repetition in Google Sheets, runs an automatic
 * Europe/Warsaw daily schedule, and exposes a CORS-safe Web App JSON API for
 * the GitHub Pages PWA.
 */

/* ============================================================================
 * CONSTANTS & CONFIGURATION
 * ========================================================================== */

const APP_VERSION = '1.5.0';
const TIMEZONE = 'Europe/Warsaw';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEPRECATED_GEMINI_MODELS = {
  'gemini-2.5-flash': true,
  'gemini-2.0-flash': true,
  'gemini-2.0-flash-exp': true,
  'gemini-1.5-flash': true,
  'gemini-1.5-pro': true
};

const DAILY_TARGET_CARDS = 20;
const NEW_CARD_RATIO = 0.7;
const MAX_INLINE_BYTES = 15 * 1024 * 1024; // 15 MB raw -> ~20 MB base64 (safe for GAS + Gemini inlineData)
const MAX_NTB_BYTES = 25 * 1024 * 1024;    // 25 MB max .ntb zip archive (embedded PDF still checked vs MAX_INLINE_BYTES)
const AUTO_SYNC_MAX_FILES = 3;             // Cap per auto-sync run to avoid GAS 6-min timeout
const AUTO_SYNC_LOOKBACK_DAYS = 7;         // Only auto-sync files updated within the last 7 days
const MAX_LOG_ROWS = 500;

const ROOT_FOLDER_NAME = 'Nauka Niemieckiego';
const LEGACY_ROOT_FOLDER_NAME = 'Niemiecki DSD';
const NOTABILITY_ROOT_FOLDER_NAME = 'Notability';
const NOTABILITY_FOLDER_NAME = 'Niemiecki';
const ZESZYT_FOLDER_NAME = 'Zeszyt';

const SHEETS = {
  VOCABULARY: 'Vocabulary',
  DAILY_SESSION: 'DailySession',
  PROCESSED_FILES: 'ProcessedFiles',
  CONFIG: 'Config',
  LOGS: 'Logs'
};

const PROPS = {
  SECRET_PIN: 'SECRET_PIN',
  GEMINI_API_KEY: 'GEMINI_API_KEY',
  GEMINI_MODEL: 'GEMINI_MODEL',
  ROOT_FOLDER_ID: 'ROOT_FOLDER_ID',
  NOTABILITY_FOLDER_ID: 'NOTABILITY_FOLDER_ID',
  ZESZYT_FOLDER_ID: 'ZESZYT_FOLDER_ID',
  LAST_AUTO_SYNC_DATE: 'LAST_AUTO_SYNC_DATE',
  LAST_AUTO_SYNC_VERSION: 'LAST_AUTO_SYNC_VERSION',
  LAST_SYNC_AT: 'LAST_SYNC_AT'
};

// Leitner/SM-2 hybrid intervals in days for boxes 1..5
const LEITNER_INTERVALS = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30
};

// Exact Europe/Warsaw auto-sync schedule by JS UTC day-of-week (0=Sun..6=Sat)
const SCHEDULE_MINUTES = {
  1: 13 * 60 + 35, // Monday    13:35
  2: 15 * 60 + 40, // Tuesday   15:40
  3: 15 * 60 + 40, // Wednesday 15:40
  4: 16 * 60 + 30, // Thursday  16:30
  5: 15 * 60 + 40, // Friday    15:40
  6: 9 * 60 + 0,   // Saturday  09:00
  0: 9 * 60 + 0    // Sunday    09:00
};

const SUPPORTED_MIME_TYPES = {
  'application/pdf': true,
  'application/x-notability': true,
  'image/jpeg': true,
  'image/jpg': true,
  'image/png': true,
  'image/webp': true,
  'image/heic': true,
  'image/heif': true
};

const SHEET_HEADERS = {
  Vocabulary: [
    'id',
    'normalizedTerm',
    'term',
    'article',
    'plural',
    'partOfSpeech',
    'verbForms',
    'translationPl',
    'exampleDe',
    'examplePl',
    'cardType',
    'grammarNote',
    'quizSentence',
    'quizAnswer',
    'quizDistractorsJson',
    'sourceLesson',
    'box',
    'lapses',
    'nextReviewDate',
    'createdAt',
    'updatedAt',
    'sourceFileId'
  ],
  DailySession: [
    'sessionDate',
    'mode',
    'lessonTitle',
    'generatedAt',
    'cardId',
    'isNew',
    'orderIndex'
  ],
  ProcessedFiles: [
    'fileId',
    'fileName',
    'folder',
    'mimeType',
    'lastUpdatedMs',
    'processedAt',
    'lessonTitle',
    'cardsExtracted',
    'status',
    'notes'
  ],
  Config: [
    'key',
    'value',
    'updatedAt',
    'description'
  ],
  Logs: [
    'timestamp',
    'level',
    'action',
    'message',
    'details'
  ]
};

/* ============================================================================
 * GOOGLE SHEETS CUSTOM MENU & SETUP
 * ========================================================================== */

/**
 * Adds custom menu when the bound Google Sheet is opened.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🇩🇪 Nauka Niemieckiego')
      .addItem('Uruchom konfigurację początkową', 'menuSetupProject')
      .addItem('Połącz folder Notability/Niemiecki', 'menuRelinkNotabilityFolder')
      .addItem('Zsynchronizuj teraz', 'menuSyncNow')
      .addItem('Zainstaluj harmonogram (pon-nd)', 'menuInstallSchedule')
      .addSeparator()
      .addItem('Sprawdź status', 'menuCheckStatus')
      .addToUi();
  } catch (err) {
    Logger.log('onOpen skipped (no UI context): ' + err.message);
  }
}

function menuRelinkNotabilityFolder() {
  try {
    const props = PropertiesService.getScriptProperties();
    props.deleteProperty(PROPS.NOTABILITY_FOLDER_ID);
    const folders = ensureDriveFolders();
    const msg = [
      'Zaktualizowano folder źródłowy Notability!',
      '',
      '• Nazwa folderu: ' + folders.notability.getName(),
      '• Link: ' + folders.notability.getUrl(),
      '• Folder Zeszyt: ' + folders.zeszyt.getUrl()
    ].join('\n');
    showUiAlert('Folder Notability/Niemiecki', msg);
  } catch (err) {
    showUiAlert('Błąd łączenia folderu', err.message);
  }
}

function menuSetupProject() {
  const result = setupProject();
  const msg = [
    'Konfiguracja zakończona pomyślnie!',
    '',
    '• Folder główny Drive: ' + result.rootFolderUrl,
    '• Folder Notability/Niemiecki: ' + result.notabilityFolderUrl,
    '• Folder Zeszyt: ' + result.zeszytFolderUrl,
    '• Twój SECRET_PIN: ' + result.secretPin,
    '• Klucz GEMINI_API_KEY: ' + (result.hasGeminiKey ? 'USTAWIONY' : 'BRAK — dodaj w Ustawienia projektu → Właściwości skryptu (Script Properties)'),
    '',
    'Kolejne kroki:',
    '1. Ustaw GEMINI_API_KEY w Script Properties (jeśli brak).',
    '2. Uruchom „Zainstaluj harmonogram (pon-nd)”.',
    '3. Wdróż jako Aplikacja internetowa (Web App): Wykonywanie jako Ja, Dostęp: Każdy.'
  ].join('\n');
  showUiAlert('Konfiguracja początkowa', msg);
}

function menuSyncNow() {
  try {
    const res = syncDailyLesson(false);
    const s = res.session;
    const msg = [
      'Synchronizacja zakończona!',
      '',
      '• Data sesji: ' + s.date,
      '• Tryb: ' + s.mode,
      '• Temat: ' + (s.lessonTitle || 'Powtórka'),
      '• Nowe fiszki: ' + s.newCount,
      '• Powtórki: ' + s.reviewCount,
      '• Łącznie w bazie: ' + res.stats.totalVocab
    ].join('\n');
    showUiAlert('Synchronizacja', msg);
  } catch (err) {
    showUiAlert('Błąd synchronizacji', err.message);
  }
}

function menuInstallSchedule() {
  const info = installScheduleTrigger();
  const msg = [
    'Harmonogram został zainstalowany!',
    '',
    '• Trigger: checkScheduleAndSync (co 5 minut)',
    '• Strefa czasowa: ' + TIMEZONE,
    '• Godziny automatycznej synchronizacji:',
    '  - Poniedziałek: 13:35',
    '  - Wtorek, Środa, Piątek: 15:40',
    '  - Czwartek: 16:30',
    '  - Sobota, Niedziela: 09:00',
    '',
    'Aktywne triggery: ' + info.triggerCount
  ].join('\n');
  showUiAlert('Harmonogram (pon-nd)', msg);
}

function menuCheckStatus() {
  const props = PropertiesService.getScriptProperties();
  const hasKey = Boolean((props.getProperty(PROPS.GEMINI_API_KEY) || '').trim());
  const pin = props.getProperty(PROPS.SECRET_PIN) || '(brak)';
  const model = props.getProperty(PROPS.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL;
  const lastAuto = props.getProperty(PROPS.LAST_AUTO_SYNC_DATE) || '(jeszcze nie uruchomiono)';
  const stats = getStats();
  const triggers = ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === 'checkScheduleAndSync';
  });
  const folderInfo = getNotabilityFolderInfo();

  const msg = [
    'Status systemu Nauka Niemieckiego (v' + APP_VERSION + ')',
    '',
    '• GEMINI_API_KEY: ' + (hasKey ? 'OK' : 'BRAK'),
    '• Model Gemini: ' + model,
    '• SECRET_PIN: ' + pin,
    '• Folder Notability: ' + (folderInfo.name || '(brak)'),
    '• Foldery Drive gotowe: ' + (areFoldersReady() ? 'TAK' : 'NIE'),
    '• Harmonogram aktywny: ' + (triggers.length > 0 ? 'TAK (' + triggers.length + ')' : 'NIE'),
    '• Ostatni auto-sync (data): ' + lastAuto,
    '• Ostatni sync (czas): ' + (stats.lastSyncAt || '(brak)'),
    '• Fiszki w bazie: ' + stats.totalVocab + ' (opanowane: ' + stats.masteredCount + ')',
    '• Seria dni (streak): ' + stats.streakDays
  ].join('\n');
  showUiAlert('Status systemu', msg);
}

/**
 * Initializes all Sheets tabs with formatted headers, creates/finds Drive folders,
 * generates SECRET_PIN if missing, and logs setup instructions.
 */
function setupProject() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Ten skrypt musi być powiązany z arkuszem Google Sheets.');
  }

  // Ensure all required sheets exist with styled headers
  ensureSheetWithHeaders(ss, SHEETS.VOCABULARY, SHEET_HEADERS.Vocabulary, '#1e3a8a');
  ensureSheetWithHeaders(ss, SHEETS.DAILY_SESSION, SHEET_HEADERS.DailySession, '#0f766e');
  ensureSheetWithHeaders(ss, SHEETS.PROCESSED_FILES, SHEET_HEADERS.ProcessedFiles, '#475569');
  ensureSheetWithHeaders(ss, SHEETS.CONFIG, SHEET_HEADERS.Config, '#7c3aed');
  ensureSheetWithHeaders(ss, SHEETS.LOGS, SHEET_HEADERS.Logs, '#334155');

  // Ensure Drive folder structure: Notability/Niemiecki + Nauka Niemieckiego/Zeszyt
  const folders = ensureDriveFolders();

  // Ensure SECRET_PIN exists
  const props = PropertiesService.getScriptProperties();
  let secretPin = (props.getProperty(PROPS.SECRET_PIN) || '').trim();
  if (!secretPin) {
    secretPin = generateSecretPin();
    props.setProperty(PROPS.SECRET_PIN, secretPin);
  }
  if (!props.getProperty(PROPS.GEMINI_MODEL)) {
    props.setProperty(PROPS.GEMINI_MODEL, DEFAULT_GEMINI_MODEL);
  }

  // Populate initial Config rows
  setConfigValue('rootFolderUrl', folders.root.getUrl(), 'Link do folderu głównego Nauka Niemieckiego');
  setConfigValue('notabilityFolderUrl', folders.notability.getUrl(), 'Folder na PDF-y z Notability/Niemiecki');
  setConfigValue('zeszytFolderUrl', folders.zeszyt.getUrl(), 'Folder na zdjęcia z zeszytu');
  setConfigValue('scheduleSummary', 'Pon 13:35 | Wt/Śr/Pt 15:40 | Czw 16:30 | Sob/Nd 09:00', 'Harmonogram Europe/Warsaw');
  if (!getConfigValue('streakDays')) {
    setConfigValue('streakDays', '0', 'Aktualna seria dni z powtórką');
  }
  if (!getConfigValue('lastReviewDate')) {
    setConfigValue('lastReviewDate', '', 'Data ostatniej ukończonej powtórki (YYYY-MM-DD)');
  }

  const hasGeminiKey = Boolean((props.getProperty(PROPS.GEMINI_API_KEY) || '').trim());

  logEvent('INFO', 'setupProject', 'Konfiguracja początkowa zakończona', {
    rootFolderId: folders.root.getId(),
    notabilityFolderId: folders.notability.getId(),
    zeszytFolderId: folders.zeszyt.getId(),
    hasGeminiKey: hasGeminiKey
  });

  if (!hasGeminiKey) {
    Logger.log('WAŻNE: Ustaw właściwość skryptu GEMINI_API_KEY (Ustawienia projektu -> Właściwości skryptu).');
  }
  Logger.log('Twój SECRET_PIN dla aplikacji PWA: ' + secretPin);

  return {
    ok: true,
    secretPin: secretPin,
    hasGeminiKey: hasGeminiKey,
    rootFolderUrl: folders.root.getUrl(),
    notabilityFolderUrl: folders.notability.getUrl(),
    zeszytFolderUrl: folders.zeszyt.getUrl()
  };
}

/* ============================================================================
 * SCHEDULE TRIGGER (EUROPE/WARSAW)
 * ========================================================================== */

/**
 * Installs a single every-5-minutes time-based trigger for checkScheduleAndSync().
 */
function installScheduleTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'checkScheduleAndSync') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger('checkScheduleAndSync')
    .timeBased()
    .everyMinutes(5)
    .create();

  setConfigValue('scheduleInstalledAt', getNowIsoWarsaw(), 'Czas instalacji harmonogramu');
  logEvent('INFO', 'installScheduleTrigger', 'Zainstalowano trigger co 5 minut dla checkScheduleAndSync');

  const activeCount = ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === 'checkScheduleAndSync';
  }).length;

  return { ok: true, triggerCount: activeCount };
}

/**
 * Trigger handler running every 5 minutes.
 * Checks Europe/Warsaw weekday & HH:mm against SCHEDULE_MINUTES.
 * Executes syncDailyLesson(false) once per day once current time >= target time.
 */
function checkScheduleAndSync() {
  const now = new Date();
  const todayStr = formatDateWarsaw(now);
  const props = PropertiesService.getScriptProperties();

  const alreadyRanToday = props.getProperty(PROPS.LAST_AUTO_SYNC_DATE) === todayStr;
  let needsUpgradeCatchup = false;

  if (alreadyRanToday) {
    // Allow a single catch-up run after an app upgrade if Vocabulary is still empty
    const lastVer = props.getProperty(PROPS.LAST_AUTO_SYNC_VERSION) || '';
    if (lastVer !== APP_VERSION) {
      try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const vocabSheet = ss && ss.getSheetByName(SHEETS.VOCABULARY);
        if (vocabSheet && vocabSheet.getLastRow() < 2) {
          needsUpgradeCatchup = true;
        }
      } catch (e) {
        // ignore
      }
    }
    if (!needsUpgradeCatchup) {
      return;
    }
  } else {
    const dow = getDayOfWeekFromDateStr(todayStr); // 0=Sun..6=Sat
    const targetMinutes = SCHEDULE_MINUTES[dow];
    if (typeof targetMinutes !== 'number') {
      return;
    }
    const currentMinutes = getMinutesWarsaw(now);
    if (currentMinutes < targetMinutes) {
      return;
    }
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    logEvent('WARN', 'checkScheduleAndSync', 'Nie udało się uzyskać blokady — inna synchronizacja w toku');
    return;
  }

  try {
    // Re-check inside lock to avoid race condition
    if (!needsUpgradeCatchup && props.getProperty(PROPS.LAST_AUTO_SYNC_DATE) === todayStr) {
      return;
    }
    if (needsUpgradeCatchup && props.getProperty(PROPS.LAST_AUTO_SYNC_VERSION) === APP_VERSION) {
      return;
    }

    logEvent('INFO', 'checkScheduleAndSync', needsUpgradeCatchup ? 'Uruchamianie synchronizacji naprawczej po aktualizacji do v' + APP_VERSION : 'Uruchamianie zaplanowanej synchronizacji dziennej', {
      date: todayStr,
      catchup: needsUpgradeCatchup
    });

    // Mark version first so a failing catchup does not loop every 5 min
    props.setProperty(PROPS.LAST_AUTO_SYNC_VERSION, APP_VERSION);
    syncDailyLesson(false);
    props.setProperty(PROPS.LAST_AUTO_SYNC_DATE, todayStr);
  } catch (err) {
    logEvent('ERROR', 'checkScheduleAndSync', 'Błąd zaplanowanej synchronizacji: ' + err.message, {
      stack: err.stack || ''
    });
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * WEB APP API (doGet / doPost)
 * ========================================================================== */

/**
 * Handles GET requests:
 *   ?action=getSession&pin=...
 *   ?action=health&pin=...
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || '').trim();
    const pin = String(params.pin || '').trim();

    const authError = checkPinOrError(pin);
    if (authError) {
      return jsonResponse(authError);
    }

    if (action === 'health') {
      const props = PropertiesService.getScriptProperties();
      const folderInfo = getNotabilityFolderInfo();
      return jsonResponse({
        ok: true,
        version: APP_VERSION,
        timezone: TIMEZONE,
        geminiModel: getActiveGeminiModel(),
        hasGeminiKey: Boolean((props.getProperty(PROPS.GEMINI_API_KEY) || '').trim()),
        foldersReady: areFoldersReady(),
        notabilityFolderName: folderInfo.name,
        notabilityFolderUrl: folderInfo.url
      });
    }

    if (action === 'getSession') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse({
        ok: true,
        session: getOrBuildTodaySession(),
        stats: getStats(),
        recentFiles: loadRecentSources(ss, 15)
      });
    }

    if (action === 'getSources') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      ensureAllSheetsExist(ss);
      return jsonResponse({
        ok: true,
        files: loadRecentSources(ss, 25)
      });
    }

    if (action === 'listDriveFiles') {
      return handleListDriveFiles();
    }

    if (action === 'getVocabulary') {
      return handleGetVocabulary();
    }

    return jsonResponse({
      ok: false,
      error: 'Nieznana akcja GET: ' + (action || '(brak)'),
      code: 'ERROR'
    });
  } catch (err) {
    logEvent('ERROR', 'doGet', err.message, { stack: err.stack || '' });
    return jsonResponse({
      ok: false,
      error: 'Błąd serwera: ' + err.message,
      code: 'ERROR'
    });
  }
}

/**
 * Handles CORS-safe POST requests (Content-Type: text/plain;charset=utf-8):
 *   Body JSON: { "action": "...", "pin": "...", "payload": { ... } }
 *   Actions: submitReview, triggerSync, uploadPhoto, updateCard, deleteCard,
 *            inspectFile, generateFromFile, addCard, autofillCard, loadMoreCards
 */
function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '';
    if (!rawBody) {
      return jsonResponse({
        ok: false,
        error: 'Puste ciało żądania POST.',
        code: 'ERROR'
      });
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch (parseErr) {
      return jsonResponse({
        ok: false,
        error: 'Nieprawidłowy format JSON w żądaniu POST.',
        code: 'ERROR'
      });
    }

    const action = String(body.action || '').trim();
    const pin = String(body.pin || '').trim();
    const payload = body.payload || {};

    const authError = checkPinOrError(pin);
    if (authError) {
      return jsonResponse(authError);
    }

    if (action === 'submitReview') {
      return handleSubmitReview(payload);
    }

    if (action === 'triggerSync') {
      return handleTriggerSync(payload);
    }

    if (action === 'uploadPhoto') {
      return handleUploadPhoto(payload);
    }

    if (action === 'updateCard') {
      return handleUpdateCard(payload);
    }

    if (action === 'deleteCard') {
      return handleDeleteCard(payload);
    }

    if (action === 'inspectFile') {
      return handleInspectFile(payload);
    }

    if (action === 'generateFromFile') {
      return handleGenerateFromFile(payload);
    }

    if (action === 'addCard') {
      return handleAddCard(payload);
    }

    if (action === 'autofillCard') {
      return handleAutofillCard(payload);
    }

    if (action === 'loadMoreCards') {
      return handleLoadMoreCards(payload);
    }

    return jsonResponse({
      ok: false,
      error: 'Nieznana akcja POST: ' + (action || '(brak)'),
      code: 'ERROR'
    });
  } catch (err) {
    logEvent('ERROR', 'doPost', err.message, { stack: err.stack || '' });
    return jsonResponse({
      ok: false,
      error: 'Błąd serwera: ' + err.message,
      code: 'ERROR'
    });
  }
}

function handleSubmitReview(payload) {
  const results = payload && Array.isArray(payload.results) ? payload.results : null;
  if (!results) {
    return jsonResponse({
      ok: false,
      error: 'Brak tablicy wyników (payload.results).',
      code: 'ERROR'
    });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const updated = applyReviewResults(results);
    return jsonResponse({
      ok: true,
      updated: updated,
      stats: getStats()
    });
  } finally {
    lock.releaseLock();
  }
}

function handleTriggerSync(payload) {
  const props = PropertiesService.getScriptProperties();
  if (!(props.getProperty(PROPS.GEMINI_API_KEY) || '').trim()) {
    return jsonResponse({
      ok: false,
      error: 'Brak klucza GEMINI_API_KEY w Script Properties. Dodaj go w edytorze Apps Script.',
      code: 'NO_KEY'
    });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return jsonResponse({
      ok: false,
      error: 'Synchronizacja jest już w toku. Spróbuj ponownie za chwilę.',
      code: 'ERROR'
    });
  }

  try {
    const force = Boolean(payload && payload.force);
    const result = syncDailyLesson(force);
    return jsonResponse({
      ok: true,
      session: result.session,
      stats: result.stats,
      recentFiles: result.recentFiles || [],
      warnings: result.warnings || []
    });
  } catch (err) {
    const isNoKey = err.message && err.message.indexOf('GEMINI_API_KEY') !== -1;
    return jsonResponse({
      ok: false,
      error: err.message,
      code: isNoKey ? 'NO_KEY' : 'ERROR'
    });
  } finally {
    lock.releaseLock();
  }
}

function handleUploadPhoto(payload) {
  const fileName = sanitizeFileName(String((payload && payload.fileName) || ('zeszyt_' + formatDateWarsaw(new Date()) + '.jpg')));
  const mimeType = String((payload && payload.mimeType) || 'image/jpeg').toLowerCase().trim();
  let base64Data = String((payload && payload.base64Data) || '').trim();
  const syncAfter = Boolean(payload && payload.syncAfter);

  if (!base64Data) {
    return jsonResponse({
      ok: false,
      error: 'Brak danych obrazu (base64Data).',
      code: 'ERROR'
    });
  }

  // Strip optional data URI prefix if caller accidentally included it
  const commaIdx = base64Data.indexOf(',');
  if (base64Data.indexOf('data:') === 0 && commaIdx !== -1) {
    base64Data = base64Data.substring(commaIdx + 1);
  }

  if (!SUPPORTED_MIME_TYPES[mimeType]) {
    return jsonResponse({
      ok: false,
      error: 'Nieobsługiwany typ pliku: ' + mimeType,
      code: 'ERROR'
    });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return jsonResponse({
      ok: false,
      error: 'Trwa inna operacja na dysku. Spróbuj za chwilę.',
      code: 'ERROR'
    });
  }

  try {
    const folders = ensureDriveFolders();
    const bytes = Utilities.base64Decode(base64Data);
    if (bytes.length > MAX_INLINE_BYTES) {
      return jsonResponse({
        ok: false,
        error: 'Plik jest zbyt duży (maksymalnie 15 MB).',
        code: 'ERROR'
      });
    }

    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const savedFile = folders.zeszyt.createFile(blob);
    const fileId = savedFile.getId();

    logEvent('INFO', 'uploadPhoto', 'Zapisano zdjęcie w folderze Zeszyt', {
      fileId: fileId,
      fileName: fileName,
      bytes: bytes.length,
      syncAfter: syncAfter
    });

    if (syncAfter) {
      const props = PropertiesService.getScriptProperties();
      if (!(props.getProperty(PROPS.GEMINI_API_KEY) || '').trim()) {
        return jsonResponse({
          ok: false,
          error: 'Zdjęcie zapisano w Drive, ale brak klucza GEMINI_API_KEY do analizy.',
          code: 'NO_KEY'
        });
      }
      const syncResult = syncDailyLesson(false);
      return jsonResponse({
        ok: true,
        fileId: fileId,
        session: syncResult.session,
        stats: syncResult.stats,
        recentFiles: syncResult.recentFiles || []
      });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    return jsonResponse({
      ok: true,
      fileId: fileId,
      session: getOrBuildTodaySession(),
      stats: getStats(),
      recentFiles: loadRecentSources(ss, 15)
    });
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateCard(payload) {
  const id = String((payload && payload.id) || '').trim();
  const term = String((payload && payload.term) || '').trim();
  const translationPl = String((payload && payload.translationPl) || '').trim();

  if (!id) {
    return jsonResponse({
      ok: false,
      error: 'Brak identyfikatora fiszki (id).',
      code: 'ERROR'
    });
  }
  if (!term || !translationPl) {
    return jsonResponse({
      ok: false,
      error: 'Pola „Niemiecki (term)” oraz „Tłumaczenie PL” są wymagane.',
      code: 'ERROR'
    });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheetsExist(ss);

    const vocabStore = loadVocabularyStore(ss);
    const card = vocabStore.byId[id];
    if (!card) {
      return jsonResponse({
        ok: false,
        error: 'Nie znaleziono fiszki o podanym ID.',
        code: 'ERROR'
      });
    }

    const rawPos = String(payload.partOfSpeech || card.partOfSpeech || 'phrase').trim().toLowerCase();
    const allowedPos = { noun: true, verb: true, adj: true, phrase: true, grammar: true };
    const partOfSpeech = allowedPos[rawPos] ? rawPos : 'phrase';

    const rawArt = String(payload.article !== undefined ? payload.article : card.article || '').trim().toLowerCase();
    const article = (rawArt === 'der' || rawArt === 'die' || rawArt === 'das') ? rawArt : '';

    card.term = term;
    card.normalizedTerm = normalizeTerm(term);
    card.article = article;
    card.plural = String(payload.plural !== undefined ? payload.plural : card.plural || '').trim();
    card.partOfSpeech = partOfSpeech;
    card.verbForms = String(payload.verbForms !== undefined ? payload.verbForms : card.verbForms || '').trim();
    card.translationPl = translationPl;
    card.exampleDe = String(payload.exampleDe !== undefined ? payload.exampleDe : card.exampleDe || '').trim();
    card.examplePl = String(payload.examplePl !== undefined ? payload.examplePl : card.examplePl || '').trim();
    card.grammarNote = String(payload.grammarNote !== undefined ? payload.grammarNote : card.grammarNote || '').trim();
    card.cardType = partOfSpeech === 'grammar'
      ? 'grammar'
      : (payload.cardType === 'grammar' ? 'grammar' : 'vocab');

    if (payload.quizSentence !== undefined) {
      card.quizSentence = String(payload.quizSentence || '').trim();
    }
    if (payload.quizAnswer !== undefined) {
      card.quizAnswer = String(payload.quizAnswer || '').trim();
    }
    if (Array.isArray(payload.quizDistractors)) {
      card.quizDistractors = payload.quizDistractors
        .map(function (d) { return String(d || '').trim(); })
        .filter(Boolean)
        .slice(0, 3);
    }
    card.updatedAt = getNowIsoWarsaw();

    saveVocabularyStore(ss, vocabStore);
    logEvent('INFO', 'updateCard', 'Zaktualizowano fiszkę: ' + card.term, { id: id });

    const processedLookup = buildProcessedLookup(ss);
    return jsonResponse({
      ok: true,
      card: toApiCard(card, false, processedLookup),
      session: getOrBuildTodaySession(),
      stats: getStats(),
      recentFiles: loadRecentSources(ss, 15)
    });
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteCard(payload) {
  const id = String((payload && payload.id) || '').trim();
  if (!id) {
    return jsonResponse({
      ok: false,
      error: 'Brak identyfikatora fiszki (id).',
      code: 'ERROR'
    });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheetsExist(ss);

    const vocabStore = loadVocabularyStore(ss);
    const existing = vocabStore.byId[id];
    if (!existing) {
      return jsonResponse({
        ok: false,
        error: 'Fiszka nie istnieje lub została już usunięta.',
        code: 'ERROR'
      });
    }

    vocabStore.rows = vocabStore.rows.filter(function (row) {
      return row.id !== id;
    });
    saveVocabularyStore(ss, vocabStore);

    // Also remove card from today's DailySession tab if present
    const sessionSheet = ss.getSheetByName(SHEETS.DAILY_SESSION);
    const lastRow = sessionSheet.getLastRow();
    if (lastRow >= 2) {
      const colCount = SHEET_HEADERS.DailySession.length;
      const values = sessionSheet.getRange(2, 1, lastRow - 1, colCount).getValues();
      const remaining = [];
      let order = 1;
      for (let i = 0; i < values.length; i++) {
        if (String(values[i][4] || '').trim() === id) {
          continue;
        }
        const rowCopy = values[i].slice();
        rowCopy[6] = order++;
        remaining.push(rowCopy);
      }
      saveDailySessionRows(ss, remaining);
    }

    logEvent('INFO', 'deleteCard', 'Usunięto fiszkę: ' + existing.term, { id: id });

    return jsonResponse({
      ok: true,
      deletedId: id,
      session: getOrBuildTodaySession(),
      stats: getStats(),
      recentFiles: loadRecentSources(ss, 15)
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Returns the full Vocabulary database (newest first) and unique lesson/topic list
 * for the "Baza słówek" browser & custom exam-prep deck builder.
 */
function handleGetVocabulary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const vocabStore = loadVocabularyStore(ss);
  const processedLookup = buildProcessedLookup(ss);
  const rows = vocabStore.rows.slice().sort(function (a, b) {
    return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
  });

  const lessonsSet = {};
  const lessons = [];
  const cards = rows.map(function (v) {
    const apiCard = toApiCard(v, false, processedLookup);
    const lessonKey = apiCard.sourceFileName || apiCard.sourceLesson || '';
    if (lessonKey && !lessonsSet[lessonKey]) {
      lessonsSet[lessonKey] = true;
      lessons.push(lessonKey);
    }
    return apiCard;
  });

  return jsonResponse({
    ok: true,
    cards: cards,
    lessons: lessons,
    stats: getStats()
  });
}

/**
 * Uses Gemini to autofill a single German flashcard from a user-typed term
 * (and optional Polish translation hint).
 */
function handleAutofillCard(payload) {
  const term = String((payload && payload.term) || '').trim();
  const translationPl = String((payload && payload.translationPl) || '').trim();
  if (!term) {
    return jsonResponse({
      ok: false,
      error: 'Wpisz najpierw słówko lub zwrot po niemiecku.',
      code: 'ERROR'
    });
  }

  const props = PropertiesService.getScriptProperties();
  const apiKey = (props.getProperty(PROPS.GEMINI_API_KEY) || '').trim();
  if (!apiKey) {
    return jsonResponse({
      ok: false,
      error: 'Brak klucza GEMINI_API_KEY w Script Properties.',
      code: 'NO_KEY'
    });
  }

  const card = autofillCardWithGemini(term, translationPl, apiKey);
  return jsonResponse({
    ok: true,
    card: card
  });
}

function autofillCardWithGemini(term, translationPlHint, apiKey) {
  const prompt = [
    'Jesteś nauczycielem języka niemieckiego dla polskiego ucznia.',
    'Uzupełnij kompletną fiszkę do nauki na podstawie podanego hasła niemieckiego: "' + term + '".',
    translationPlHint ? ('Podpowiedź znaczenia po polsku od ucznia: "' + translationPlHint + '".') : '',
    '',
    'Zasady:',
    '1. Jeśli to rzeczownik ("noun"), pole "term" MUSI zawierać rodzajnik (der/die/das), podaj też "article" i "plural".',
    '2. Jeśli to czasownik ("verb"), dopisz ewentualną rekcję w "term" oraz 3 formy podstawowe i rekcję w "verbForms".',
    '3. Podaj dokładne polskie tłumaczenie ("translationPl"), naturalne zdanie przykładowe DE ("exampleDe") i PL ("examplePl").',
    '4. Jeśli warto, dodaj krótką wskazówkę gramatyczną po polsku w "grammarNote".',
    '5. Stwórz 4-opcjowy quiz lukowy: "quizSentence" z "___", poprawną odpowiedź "quizAnswer" oraz 3 wiarygodne dystraktory w "quizDistractors".'
  ].filter(Boolean).join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      term: { type: 'STRING' },
      article: { type: 'STRING' },
      plural: { type: 'STRING' },
      partOfSpeech: { type: 'STRING', enum: ['noun', 'verb', 'adj', 'phrase', 'grammar'] },
      verbForms: { type: 'STRING' },
      translationPl: { type: 'STRING' },
      exampleDe: { type: 'STRING' },
      examplePl: { type: 'STRING' },
      cardType: { type: 'STRING', enum: ['vocab', 'grammar'] },
      grammarNote: { type: 'STRING' },
      quizSentence: { type: 'STRING' },
      quizAnswer: { type: 'STRING' },
      quizDistractors: { type: 'ARRAY', items: { type: 'STRING' } }
    },
    required: [
      'term',
      'partOfSpeech',
      'translationPl',
      'exampleDe',
      'examplePl',
      'cardType',
      'quizSentence',
      'quizAnswer',
      'quizDistractors'
    ]
  };

  const requestPayload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: responseSchema
    }
  };

  const partText = callGeminiGenerateContent(apiKey, requestPayload, 'autofill:' + term);
  const parsed = JSON.parse(stripMarkdownCodeFences(partText));
  const clean = sanitizeExtractedCard(parsed);
  if (!clean) {
    throw new Error('Nie udało się poprawnie uzupełnić fiszki dla: ' + term);
  }
  return clean;
}

/**
 * Manually adds a single flashcard to Vocabulary and optionally appends it to today's DailySession.
 */
function handleAddCard(payload) {
  const clean = sanitizeExtractedCard(payload);
  if (!clean) {
    return jsonResponse({
      ok: false,
      error: 'Pola „Niemiecki (term)” oraz „Tłumaczenie PL” są wymagane.',
      code: 'ERROR'
    });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheetsExist(ss);

    const todayStr = formatDateWarsaw(new Date());
    const customLesson = String((payload && payload.sourceLesson) || '').trim();
    const sourceLesson = customLesson || (todayStr + ' Własna fiszka');
    const addToSession = !(payload && payload.addToTodaySession === false);

    const vocabStore = loadVocabularyStore(ss);
    const mergedIds = mergeExtractedCards(vocabStore, [clean], sourceLesson, todayStr, '');
    saveVocabularyStore(ss, vocabStore);

    const cardId = mergedIds[0];
    const savedCard = vocabStore.byId[cardId];

    if (addToSession && savedCard) {
      appendCardIdsToTodaySession(ss, [cardId], todayStr, 'Własne fiszki');
    }

    logEvent('INFO', 'addCard', 'Dodano własną fiszkę: ' + savedCard.term, { id: cardId });

    const processedLookup = buildProcessedLookup(ss);
    return jsonResponse({
      ok: true,
      card: toApiCard(savedCard, true, processedLookup),
      session: getOrBuildTodaySession(),
      stats: getStats(),
      recentFiles: loadRecentSources(ss, 15)
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Appends up to `count` (default 10) additional cards from Vocabulary that are not
 * yet in today's DailySession, prioritizing remaining cards from the latest lesson
 * and overdue/Box 1 SRS cards.
 */
function handleLoadMoreCards(payload) {
  const requestedCount = clampInt((payload && payload.count) || 10, 1, 30);
  const excludeSet = {};
  if (payload && Array.isArray(payload.excludeIds)) {
    for (let i = 0; i < payload.excludeIds.length; i++) {
      const eid = String(payload.excludeIds[i] || '').trim();
      if (eid) excludeSet[eid] = true;
    }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheetsExist(ss);

    const todayStr = formatDateWarsaw(new Date());
    const currentSession = getOrBuildTodaySession();
    const existingCards = Array.isArray(currentSession.cards) ? currentSession.cards : [];
    for (let i = 0; i < existingCards.length; i++) {
      excludeSet[existingCards[i].id] = true;
    }

    const vocabStore = loadVocabularyStore(ss);
    const remaining = vocabStore.rows.filter(function (c) {
      return !excludeSet[c.id];
    });

    if (remaining.length === 0) {
      return jsonResponse({
        ok: true,
        addedCount: 0,
        addedCards: [],
        session: currentSession,
        stats: getStats()
      });
    }

    const latestSourceLesson = findLatestSourceLesson(vocabStore.rows);
    sortReviewCandidates(remaining, todayStr, latestSourceLesson);

    const chosen = remaining.slice(0, requestedCount);
    const chosenIds = chosen.map(function (c) { return c.id; });
    appendCardIdsToTodaySession(ss, chosenIds, todayStr, currentSession.lessonTitle || 'Powtórka niemieckiego');

    const processedLookup = buildProcessedLookup(ss);
    const addedApiCards = chosen.map(function (c) {
      const isFresh = Boolean(latestSourceLesson && c.sourceLesson === latestSourceLesson && c.box === 1);
      return toApiCard(c, isFresh, processedLookup);
    });

    logEvent('INFO', 'loadMoreCards', 'Dobrano kolejne ' + chosenIds.length + ' kart do dzisiejszej sesji');

    return jsonResponse({
      ok: true,
      addedCount: chosenIds.length,
      addedCards: addedApiCards,
      session: getOrBuildTodaySession(),
      stats: getStats()
    });
  } finally {
    lock.releaseLock();
  }
}

function appendCardIdsToTodaySession(ss, cardIds, todayStr, fallbackTitle) {
  if (!cardIds || cardIds.length === 0) return;

  const sessionSheet = ss.getSheetByName(SHEETS.DAILY_SESSION);
  const colCount = SHEET_HEADERS.DailySession.length;
  const lastRow = sessionSheet.getLastRow();
  let rows = [];
  let mode = 'lesson_plus_review';
  let lessonTitle = fallbackTitle || 'Lekcja niemieckiego';
  let generatedAt = getNowIsoWarsaw();
  const existingSet = {};

  if (lastRow >= 2) {
    const values = sessionSheet.getRange(2, 1, lastRow - 1, colCount).getValues();
    const firstDate = formatCellDate(values[0][0]);
    if (firstDate === todayStr) {
      mode = String(values[0][1] || mode);
      lessonTitle = String(values[0][2] || lessonTitle);
      generatedAt = String(values[0][3] || generatedAt);
      for (let i = 0; i < values.length; i++) {
        const cid = String(values[i][4] || '').trim();
        if (!cid) continue;
        existingSet[cid] = true;
        rows.push(values[i]);
      }
    }
  }

  let nextOrder = rows.length + 1;
  for (let i = 0; i < cardIds.length; i++) {
    const cid = String(cardIds[i] || '').trim();
    if (!cid || existingSet[cid]) continue;
    existingSet[cid] = true;
    rows.push([
      todayStr,
      mode,
      lessonTitle,
      generatedAt,
      cid,
      'TRUE',
      nextOrder++
    ]);
  }

  saveDailySessionRows(ss, rows);
}

/**
 * Lists available PDF, Notability (.ntb), and image files from Notability/Niemiecki
 * and Zeszyt folders so the user can pick any file (and pages/sections inside it).
 */
function handleListDriveFiles() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const folders = ensureDriveFolders();
  const processedMap = loadProcessedFilesMap(ss);
  const files = [];

  const targets = [
    { folder: folders.notability, folderName: NOTABILITY_ROOT_FOLDER_NAME + '/' + folders.notability.getName() },
    { folder: folders.zeszyt, folderName: ZESZYT_FOLDER_NAME }
  ];

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const iter = target.folder.getFiles();
    while (iter.hasNext()) {
      const file = iter.next();
      if (file.isTrashed()) continue;

      const fileName = file.getName();
      const mimeType = normalizeMimeType(file.getMimeType(), fileName);
      if (!SUPPORTED_MIME_TYPES[mimeType]) continue;

      const fileId = file.getId();
      const sizeBytes = file.getSize();
      const isNtb = mimeType === 'application/x-notability';
      const maxAllowed = isNtb ? MAX_NTB_BYTES : MAX_INLINE_BYTES;
      const lastUpdated = file.getLastUpdated();
      const lastUpdatedMs = lastUpdated ? lastUpdated.getTime() : 0;
      const pf = processedMap[fileId] || null;

      files.push({
        fileId: fileId,
        fileName: fileName,
        folder: target.folderName,
        mimeType: mimeType,
        isPdf: mimeType === 'application/pdf',
        isNtb: isNtb,
        sizeBytes: sizeBytes,
        tooLarge: sizeBytes > maxAllowed,
        lastUpdatedMs: lastUpdatedMs,
        lastUpdated: lastUpdated ? Utilities.formatDate(lastUpdated, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssZ").replace(/([+-]\d{2})(\d{2})$/, '$1:$2') : '',
        fileUrl: buildDriveFileUrl(fileId),
        processed: Boolean(pf && pf.status === 'OK'),
        lastProcessedAt: pf ? pf.processedAt : '',
        cardsExtracted: pf ? pf.cardsExtracted : 0,
        lastLessonTitle: pf ? pf.lessonTitle : '',
        lastStatus: pf ? pf.status : ''
      });
    }
  }

  files.sort(function (a, b) {
    return b.lastUpdatedMs - a.lastUpdatedMs;
  });

  return jsonResponse({
    ok: true,
    notabilityFolderName: folders.notability.getName(),
    notabilityFolderUrl: folders.notability.getUrl(),
    files: files.slice(0, 50)
  });
}

/**
 * Prepares Gemini multimodal parts for a PDF, image, or Notability (.ntb) archive.
 * For .ntb files, extracts embedded PDFs (assets/*.pdf), embedded images, page-1
 * thumbnail.png (with handwriting/annotations), and typed text from TextIndex.fb.
 */
function prepareFilePartsForGemini(file, mimeType) {
  const fileName = file.getName();
  const rawSize = file.getSize();

  if (rawSize === 0) {
    throw new Error('Plik "' + fileName + '" jest pusty (0 bajtów).');
  }

  if (mimeType !== 'application/x-notability') {
    if (rawSize > MAX_INLINE_BYTES) {
      throw new Error('Plik "' + fileName + '" ma ' + Math.round(rawSize / 1024 / 1024) + ' MB i przekracza limit 15 MB.');
    }
    const bytes = file.getBlob().getBytes();
    if (bytes.length === 0) {
      throw new Error('Plik "' + fileName + '" jest pusty (0 bajtów).');
    }
    return {
      parts: [
        {
          inlineData: {
            mimeType: mimeType,
            data: Utilities.base64Encode(bytes)
          }
        }
      ],
      totalBytes: bytes.length,
      summaryNote: mimeType
    };
  }

  // Handle Notability (.ntb) ZIP archive
  if (rawSize > MAX_NTB_BYTES) {
    throw new Error('Plik Notability "' + fileName + '" ma ' + Math.round(rawSize / 1024 / 1024) + ' MB i przekracza limit 25 MB. Wyeksportuj wybrany fragment jako PDF.');
  }

  const zipBlob = file.getBlob().setContentType('application/zip');
  let entries;
  try {
    entries = Utilities.unzip(zipBlob);
  } catch (zipErr) {
    throw new Error('Nie udało się rozpakować notatki Notability "' + fileName + '": ' + zipErr.message);
  }

  const pdfBlobs = [];
  const assetImageBlobs = [];
  let thumbnailBlob = null;
  let extractedTextSnippets = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const entryName = String(entry.getName() || '');
    const lowerEntry = entryName.toLowerCase();

    if (lowerEntry.endsWith('.pdf')) {
      pdfBlobs.push(entry);
    } else if (lowerEntry === 'thumbnail.png' || lowerEntry.endsWith('/thumbnail.png')) {
      thumbnailBlob = entry;
    } else if (
      lowerEntry.indexOf('assets/') !== -1 &&
      (lowerEntry.endsWith('.jpg') || lowerEntry.endsWith('.jpeg') || lowerEntry.endsWith('.png') || lowerEntry.endsWith('.webp'))
    ) {
      assetImageBlobs.push(entry);
    } else if (lowerEntry.endsWith('textindex.fb')) {
      const txt = extractReadableStringsFromBinary(entry.getBytes());
      if (txt) {
        extractedTextSnippets.push(txt);
      }
    }
  }

  const parts = [];
  let totalBytes = 0;
  const notePieces = [];

  // 1. Prefer embedded PDFs inside assets/ (e.g. scanned worksheets/texts like die Welle.ntb)
  pdfBlobs.sort(function (a, b) {
    return b.getBytes().length - a.getBytes().length;
  });
  for (let i = 0; i < pdfBlobs.length; i++) {
    const pdfBytes = pdfBlobs[i].getBytes();
    if (pdfBytes.length === 0) continue;
    if (pdfBytes.length > MAX_INLINE_BYTES) {
      throw new Error('Wewnętrzny PDF w "' + fileName + '" ma ' + Math.round(pdfBytes.length / 1024 / 1024) + ' MB (limit 15 MB).');
    }
    if (totalBytes + pdfBytes.length <= MAX_INLINE_BYTES) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: Utilities.base64Encode(pdfBytes)
        }
      });
      totalBytes += pdfBytes.length;
      notePieces.push('PDF z .ntb');
    }
  }

  // 2. Include embedded asset images if any (up to 6 images within size budget)
  for (let i = 0; i < assetImageBlobs.length && i < 6; i++) {
    const imgBlob = assetImageBlobs[i];
    const imgBytes = imgBlob.getBytes();
    if (imgBytes.length < 2048) continue;
    if (totalBytes + imgBytes.length <= MAX_INLINE_BYTES) {
      const imgMime = normalizeMimeType(imgBlob.getContentType(), imgBlob.getName()) || 'image/jpeg';
      parts.push({
        inlineData: {
          mimeType: imgMime,
          data: Utilities.base64Encode(imgBytes)
        }
      });
      totalBytes += imgBytes.length;
      notePieces.push('obrazy z .ntb');
    }
  }

  // 3. Include high-res thumbnail.png (shows page 1 + handwritten notes/annotations)
  if (thumbnailBlob) {
    const thumbBytes = thumbnailBlob.getBytes();
    if (thumbBytes.length > 0 && totalBytes + thumbBytes.length <= MAX_INLINE_BYTES) {
      parts.push({
        inlineData: {
          mimeType: 'image/png',
          data: Utilities.base64Encode(thumbBytes)
        }
      });
      totalBytes += thumbBytes.length;
      notePieces.push('podgląd notatki');
    }
  }

  // 4. Include typed text index if present in .ntb
  if (extractedTextSnippets.length > 0) {
    parts.push({
      text: 'Dodatkowy tekst wpisany klawiaturą w notatce Notability:\n' + extractedTextSnippets.join('\n').substring(0, 8000)
    });
    notePieces.push('tekst z .ntb');
  }

  if (parts.length === 0) {
    throw new Error('Notatka "' + fileName + '" (.ntb) nie zawiera odczytywalnego PDF ani podglądu. Zmień w Notability Auto-Backup na PDF.');
  }

  return {
    parts: parts,
    totalBytes: totalBytes,
    summaryNote: notePieces.join(' + ')
  };
}

/**
 * Extracts readable UTF-8 text chunks from a Notability TextIndex.fb binary buffer.
 */
function extractReadableStringsFromBinary(bytes) {
  if (!bytes || bytes.length === 0) return '';
  try {
    const raw = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    const matches = raw.match(/[A-Za-z0-9ÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż][A-Za-z0-9ÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż ,.;:?!()\-+/'"=]{2,}/g);
    if (!matches || matches.length === 0) return '';
    const cleaned = [];
    for (let i = 0; i < matches.length; i++) {
      const s = matches[i].trim();
      if (s.length >= 3 && cleaned.indexOf(s) === -1) {
        cleaned.push(s);
      }
    }
    return cleaned.join('\n');
  } catch (e) {
    return '';
  }
}

/**
 * Inspects a Drive PDF, Notability (.ntb), or image via Gemini to list its
 * sections/pages/exercises so the user can choose which part to study.
 */
function handleInspectFile(payload) {
  const fileId = String((payload && payload.fileId) || '').trim();
  if (!fileId) {
    return jsonResponse({
      ok: false,
      error: 'Brak identyfikatora pliku (fileId).',
      code: 'ERROR'
    });
  }

  const props = PropertiesService.getScriptProperties();
  const apiKey = (props.getProperty(PROPS.GEMINI_API_KEY) || '').trim();
  if (!apiKey) {
    return jsonResponse({
      ok: false,
      error: 'Brak klucza GEMINI_API_KEY w Script Properties.',
      code: 'NO_KEY'
    });
  }

  let file;
  try {
    file = DriveApp.getFileById(fileId);
    if (!file || file.isTrashed()) {
      throw new Error('Plik nie istnieje lub został usunięty.');
    }
  } catch (e) {
    return jsonResponse({
      ok: false,
      error: 'Nie można otworzyć pliku na Google Drive: ' + e.message,
      code: 'ERROR'
    });
  }

  const fileName = file.getName();
  const mimeType = normalizeMimeType(file.getMimeType(), fileName);
  if (!SUPPORTED_MIME_TYPES[mimeType]) {
    return jsonResponse({
      ok: false,
      error: 'Nieobsługiwany typ pliku: ' + mimeType,
      code: 'ERROR'
    });
  }

  let prepared;
  try {
    prepared = prepareFilePartsForGemini(file, mimeType);
  } catch (prepErr) {
    return jsonResponse({
      ok: false,
      error: prepErr.message,
      code: 'ERROR'
    });
  }

  const inspection = inspectFileWithGemini(prepared.parts, fileName, apiKey);
  logEvent('INFO', 'inspectFile', 'Rozpoznano strukturę pliku: ' + fileName, {
    fileId: fileId,
    sourceType: prepared.summaryNote,
    sectionsCount: inspection.sections.length
  });

  return jsonResponse({
    ok: true,
    file: {
      fileId: fileId,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: file.getSize(),
      fileUrl: buildDriveFileUrl(fileId)
    },
    inspection: inspection
  });
}

/**
 * Generates flashcards strictly from one or more chosen files (fileId or fileIds[])
 * and optional user-selected sections/pages/exercises, then builds today's session.
 */
function handleGenerateFromFile(payload) {
  const fileIds = [];
  if (payload && Array.isArray(payload.fileIds)) {
    for (let i = 0; i < payload.fileIds.length; i++) {
      const fid = String(payload.fileIds[i] || '').trim();
      if (fid && fileIds.indexOf(fid) === -1) {
        fileIds.push(fid);
      }
    }
  }
  const singleFileId = String((payload && payload.fileId) || '').trim();
  if (singleFileId && fileIds.indexOf(singleFileId) === -1) {
    fileIds.push(singleFileId);
  }

  if (fileIds.length === 0) {
    return jsonResponse({
      ok: false,
      error: 'Brak identyfikatora pliku (fileId / fileIds).',
      code: 'ERROR'
    });
  }

  if (fileIds.length > 5) {
    return jsonResponse({
      ok: false,
      error: 'Możesz wybrać maksymalnie 5 plików naraz.',
      code: 'ERROR'
    });
  }

  const props = PropertiesService.getScriptProperties();
  const apiKey = (props.getProperty(PROPS.GEMINI_API_KEY) || '').trim();
  if (!apiKey) {
    return jsonResponse({
      ok: false,
      error: 'Brak klucza GEMINI_API_KEY w Script Properties.',
      code: 'NO_KEY'
    });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return jsonResponse({
      ok: false,
      error: 'Trwa inna synchronizacja. Spróbuj ponownie za chwilę.',
      code: 'ERROR'
    });
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheetsExist(ss);

    const selectedSections = Array.isArray(payload.selectedSections)
      ? payload.selectedSections.map(function (s) { return String(s || '').trim(); }).filter(Boolean)
      : [];
    const customScope = String(payload.customScope || '').trim();
    const includeReview = payload.includeReview !== false;

    const scopeParts = [];
    if (selectedSections.length > 0) {
      scopeParts.push('Wybrane sekcje: ' + selectedSections.join('; '));
    }
    if (customScope) {
      scopeParts.push('Dodatkowy zakres ucznia: ' + customScope);
    }
    const scopeInstruction = scopeParts.join(' | ');
    const shortScopeLabel = customScope
      ? customScope
      : (selectedSections.length > 0 ? selectedSections.slice(0, 2).join(', ') : '');

    const todayStr = formatDateWarsaw(new Date());
    const folderLabel = NOTABILITY_FOLDER_NAME;
    const vocabStore = loadVocabularyStore(ss);
    const processedMap = loadProcessedFilesMap(ss);

    const allMergedIds = [];
    const extractedTitles = [];
    const fileErrors = [];
    let totalExtractedCount = 0;

    for (let fIdx = 0; fIdx < fileIds.length; fIdx++) {
      const fid = fileIds[fIdx];
      let file;
      try {
        file = DriveApp.getFileById(fid);
        if (!file || file.isTrashed()) {
          throw new Error('Plik nie istnieje lub został usunięty z Google Drive.');
        }
      } catch (openErr) {
        fileErrors.push(openErr.message);
        continue;
      }

      const fileName = file.getName();
      const mimeType = normalizeMimeType(file.getMimeType(), fileName);
      if (!SUPPORTED_MIME_TYPES[mimeType]) {
        fileErrors.push(fileName + ': nieobsługiwany format (' + mimeType + ')');
        continue;
      }

      try {
        const prepared = prepareFilePartsForGemini(file, mimeType);
        const extraction = extractCardsWithGemini(prepared.parts, fileName, folderLabel, apiKey, scopeInstruction);
        const extractedTitle = extraction.lessonTitle || stripExtension(fileName);
        if (extractedTitle && extractedTitles.indexOf(extractedTitle) === -1) {
          extractedTitles.push(extractedTitle);
        }

        const titleWithScope = shortScopeLabel && extractedTitle.toLowerCase().indexOf(shortScopeLabel.toLowerCase()) === -1
          ? (extractedTitle + ' — ' + shortScopeLabel)
          : extractedTitle;

        const sourceLesson = todayStr + ' ' + folderLabel + ': ' + titleWithScope;
        const mergedIds = mergeExtractedCards(vocabStore, extraction.cards, sourceLesson, todayStr, fid);
        totalExtractedCount += extraction.cards.length;

        for (let j = 0; j < mergedIds.length; j++) {
          if (allMergedIds.indexOf(mergedIds[j]) === -1) {
            allMergedIds.push(mergedIds[j]);
          }
        }

        recordProcessedFile(ss, processedMap, {
          fileId: fid,
          fileName: fileName,
          folder: folderLabel,
          mimeType: mimeType,
          lastUpdatedMs: file.getLastUpdated().getTime(),
          processedAt: getNowIsoWarsaw(),
          lessonTitle: titleWithScope,
          cardsExtracted: extraction.cards.length,
          status: 'OK',
          notes: (shortScopeLabel ? ('Zakres: ' + shortScopeLabel + ' • ') : '') + 'Zapisano ' + mergedIds.length + ' fiszek (' + prepared.summaryNote + ').'
        });
      } catch (fileErr) {
        fileErrors.push(fileName + ': ' + fileErr.message);
        logEvent('ERROR', 'generateFromFile', 'Błąd pliku ' + fileName + ': ' + fileErr.message, { fileId: fid });
      }
    }

    if (allMergedIds.length === 0) {
      return jsonResponse({
        ok: false,
        error: fileErrors.length > 0
          ? ('Nie udało się wygenerować fiszek: ' + fileErrors[0])
          : 'Nie udało się wyodrębnić żadnych fiszek z wybranych plików.',
        code: 'ERROR'
      });
    }

    saveVocabularyStore(ss, vocabStore);

    const combinedBaseTitle = extractedTitles.slice(0, 2).join(' & ') || 'Wybrana powtórka';
    const finalTitle = shortScopeLabel && combinedBaseTitle.toLowerCase().indexOf(shortScopeLabel.toLowerCase()) === -1
      ? (combinedBaseTitle + ' — ' + shortScopeLabel)
      : combinedBaseTitle;

    setConfigValue('lastLessonTitle', finalTitle, 'Ostatni przeanalizowany temat lekcji');
    const session = buildAndSaveDailySession(ss, allMergedIds, finalTitle, todayStr, {
      onlyNew: !includeReview
    });

    const syncTimestamp = getNowIsoWarsaw();
    props.setProperty(PROPS.LAST_SYNC_AT, syncTimestamp);
    setConfigValue('lastSyncAt', syncTimestamp, 'Czas ostatniej synchronizacji');

    logEvent('INFO', 'generateFromFile', 'Wygenerowano powtórkę z wybranych plików (' + fileIds.length + ')', {
      fileIds: fileIds,
      scope: scopeInstruction || '(cały materiał)',
      includeReview: includeReview,
      cardsExtracted: totalExtractedCount,
      sessionTotal: session.cards.length,
      warnings: fileErrors.length
    });

    return jsonResponse({
      ok: true,
      extractedCount: totalExtractedCount,
      scopeLabel: shortScopeLabel || (fileIds.length > 1 ? (fileIds.length + ' pliki') : 'cały plik'),
      warnings: fileErrors,
      session: session,
      stats: getStats(),
      recentFiles: loadRecentSources(ss, 15)
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err.message,
      code: (err.message && err.message.indexOf('GEMINI_API_KEY') !== -1) ? 'NO_KEY' : 'ERROR'
    });
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * CORE SYNC PIPELINE (DRIVE -> GEMINI -> VOCABULARY -> DAILY SESSION)
 * ========================================================================== */

/**
 * Scans Notability/Niemiecki & Zeszyt folders for recent new/modified files
 * (PDF, Notability .ntb, or photos), extracts German flashcards using Gemini,
 * deduplicates into Vocabulary, and builds DailySession.
 *
 * @param {boolean} force - If true, re-processes the newest recent files.
 * @returns {{ session: Object, stats: Object, recentFiles: Array, warnings: Array }}
 */
function syncDailyLesson(force) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const folders = ensureDriveFolders();
  const props = PropertiesService.getScriptProperties();
  const apiKey = (props.getProperty(PROPS.GEMINI_API_KEY) || '').trim();
  const todayStr = formatDateWarsaw(new Date());

  const processedMap = loadProcessedFilesMap(ss);
  const vocabStore = loadVocabularyStore(ss);
  const candidates = collectFilesToProcess(folders, processedMap, Boolean(force), vocabStore.rows.length === 0);

  const newLessonCardIds = [];
  const lessonTitles = [];
  const sourceFoldersUsed = {};
  const fileErrors = [];

  if (candidates.length > 0) {
    if (!apiKey) {
      throw new Error('Brak klucza GEMINI_API_KEY w Script Properties.');
    }

    for (let i = 0; i < candidates.length; i++) {
      const item = candidates[i];
      const file = item.file;
      const fileId = file.getId();
      const fileName = file.getName();
      const mimeType = normalizeMimeType(file.getMimeType(), fileName);
      const lastUpdatedMs = file.getLastUpdated().getTime();

      try {
        const prepared = prepareFilePartsForGemini(file, mimeType);
        const extraction = extractCardsWithGemini(prepared.parts, fileName, item.folderName, apiKey, '');
        const extractedTitle = extraction.lessonTitle || stripExtension(fileName);
        const sourceLesson = todayStr + ' ' + item.folderName + ': ' + extractedTitle;

        if (extractedTitle && lessonTitles.indexOf(extractedTitle) === -1) {
          lessonTitles.push(extractedTitle);
        }
        sourceFoldersUsed[item.folderName] = true;

        const mergedIds = mergeExtractedCards(vocabStore, extraction.cards, sourceLesson, todayStr, fileId);
        for (let j = 0; j < mergedIds.length; j++) {
          if (newLessonCardIds.indexOf(mergedIds[j]) === -1) {
            newLessonCardIds.push(mergedIds[j]);
          }
        }

        recordProcessedFile(ss, processedMap, {
          fileId: fileId,
          fileName: fileName,
          folder: item.folderName,
          mimeType: mimeType,
          lastUpdatedMs: lastUpdatedMs,
          processedAt: getNowIsoWarsaw(),
          lessonTitle: extractedTitle,
          cardsExtracted: extraction.cards.length,
          status: 'OK',
          notes: 'Zapisano/zaktualizowano ' + mergedIds.length + ' fiszek (' + prepared.summaryNote + ').'
        });
      } catch (fileErr) {
        const errMsg = String(fileErr.message || 'Nieznany błąd');
        fileErrors.push(fileName + ': ' + errMsg);
        logEvent('ERROR', 'syncDailyLesson', 'Błąd przetwarzania pliku ' + fileName + ': ' + errMsg, {
          fileId: fileId,
          folder: item.folderName
        });
        const isTooLarge = errMsg.indexOf('przekracza limit') !== -1;
        recordProcessedFile(ss, processedMap, {
          fileId: fileId,
          fileName: fileName,
          folder: item.folderName,
          mimeType: mimeType,
          lastUpdatedMs: isTooLarge ? lastUpdatedMs : 0, // 0 ensures retry on transient errors
          processedAt: getNowIsoWarsaw(),
          lessonTitle: '',
          cardsExtracted: 0,
          status: isTooLarge ? 'SKIPPED_TOO_LARGE' : 'ERROR',
          notes: errMsg.substring(0, 300)
        });
      }
    }

    if (newLessonCardIds.length > 0) {
      saveVocabularyStore(ss, vocabStore);
    } else if (fileErrors.length > 0) {
      throw new Error('Nie udało się przetworzyć nowych plików (' + fileErrors.length + '): ' + fileErrors[0]);
    }
  }

  // Compose combined lesson title
  let combinedTitle = '';
  if (lessonTitles.length > 0) {
    const folderTags = Object.keys(sourceFoldersUsed).join(' + ');
    combinedTitle = lessonTitles.slice(0, 2).join(' & ') + (folderTags ? ' (' + folderTags + ')' : '');
    setConfigValue('lastLessonTitle', combinedTitle, 'Ostatni przeanalizowany temat lekcji');
  } else {
    combinedTitle = getConfigValue('lastLessonTitle') || 'Powtórka niemieckiego';
  }

  const session = buildAndSaveDailySession(ss, newLessonCardIds, combinedTitle, todayStr);

  const syncTimestamp = getNowIsoWarsaw();
  props.setProperty(PROPS.LAST_SYNC_AT, syncTimestamp);
  setConfigValue('lastSyncAt', syncTimestamp, 'Czas ostatniej synchronizacji');

  logEvent('INFO', 'syncDailyLesson', 'Zakończono synchronizację dzienną', {
    filesProcessed: candidates.length,
    newLessonCards: newLessonCardIds.length,
    sessionMode: session.mode,
    sessionTotal: session.cards.length,
    warnings: fileErrors.length
  });

  return {
    session: session,
    stats: getStats(),
    recentFiles: loadRecentSources(ss, 15),
    warnings: fileErrors
  };
}

/**
 * Collects recent new or modified files from Notability/Niemiecki and Zeszyt Drive folders.
 * Prefers .pdf over .ntb when both exist with the same base name, skips oversized textbooks,
 * and limits auto-sync to recent files (last 7 days, max 3 per run) so it never times out.
 */
function collectFilesToProcess(folders, processedMap, force, vocabIsEmpty) {
  const rawList = [];
  const pdfBaseNamesByFolder = {};
  const targets = [
    { folder: folders.notability, folderName: NOTABILITY_FOLDER_NAME },
    { folder: folders.zeszyt, folderName: ZESZYT_FOLDER_NAME }
  ];

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    pdfBaseNamesByFolder[target.folderName] = {};
    const files = target.folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (file.isTrashed()) continue;

      const fileName = file.getName();
      const mimeType = normalizeMimeType(file.getMimeType(), fileName);
      if (!SUPPORTED_MIME_TYPES[mimeType]) continue;

      const isNtb = mimeType === 'application/x-notability';
      const maxAllowed = isNtb ? MAX_NTB_BYTES : MAX_INLINE_BYTES;
      const sizeBytes = file.getSize();
      if (sizeBytes === 0 || sizeBytes > maxAllowed) continue;

      if (mimeType === 'application/pdf') {
        pdfBaseNamesByFolder[target.folderName][stripExtension(fileName).toLowerCase()] = true;
      }

      rawList.push({
        file: file,
        fileId: file.getId(),
        fileName: fileName,
        mimeType: mimeType,
        folderName: target.folderName,
        lastUpdatedMs: file.getLastUpdated().getTime()
      });
    }
  }

  const nowMs = Date.now();
  const lookbackMs = AUTO_SYNC_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  const recentCandidates = [];
  const allUnprocessed = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    // Skip .ntb if a .pdf with the same base name exists in the same folder
    if (item.mimeType === 'application/x-notability') {
      const base = stripExtension(item.fileName).toLowerCase();
      if (pdfBaseNamesByFolder[item.folderName][base]) continue;
    }

    const prev = processedMap[item.fileId];
    const isNewFile = !prev;
    const isModified = prev && (item.lastUpdatedMs > Number(prev.lastUpdatedMs || 0));
    const wasError = prev && prev.status === 'ERROR';

    if (isNewFile || isModified || wasError || force) {
      allUnprocessed.push(item);
      if ((nowMs - item.lastUpdatedMs) <= lookbackMs) {
        recentCandidates.push(item);
      }
    }
  }

  // Pick newest files first (capped at AUTO_SYNC_MAX_FILES so GAS never hits timeout)
  let selected = recentCandidates;
  if (selected.length === 0 && (vocabIsEmpty || force)) {
    selected = allUnprocessed;
  }

  selected.sort(function (a, b) {
    return b.lastUpdatedMs - a.lastUpdatedMs;
  });

  const capped = selected.slice(0, AUTO_SYNC_MAX_FILES);

  // Process oldest-to-newest within the capped batch so the newest file's title takes precedence
  capped.sort(function (a, b) {
    return a.lastUpdatedMs - b.lastUpdatedMs;
  });

  return capped;
}

/* ============================================================================
 * GEMINI API EXTRACTION & PDF STRUCTURE INSPECTION (GERMAN LESSONS)
 * ========================================================================== */

/**
 * Returns the active Gemini model from Script Properties, automatically migrating
 * away from deprecated models (like gemini-2.5-flash) to DEFAULT_GEMINI_MODEL.
 */
function getActiveGeminiModel() {
  const props = PropertiesService.getScriptProperties();
  let model = String(props.getProperty(PROPS.GEMINI_MODEL) || '').trim();
  if (!model || DEPRECATED_GEMINI_MODELS[model]) {
    model = DEFAULT_GEMINI_MODEL;
    props.setProperty(PROPS.GEMINI_MODEL, model);
  }
  return model;
}

/**
 * Queries Gemini's /v1beta/models endpoint to dynamically discover an active Flash
 * model supporting generateContent if the configured model returns HTTP 404.
 */
function discoverAvailableGeminiModel(apiKey, failedModel) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100';
  const resp = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { 'x-goog-api-key': apiKey },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() < 200 || resp.getResponseCode() >= 300) {
    return '';
  }

  const data = JSON.parse(resp.getContentText());
  const models = Array.isArray(data && data.models) ? data.models : [];
  const candidates = [];

  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
    if (methods.indexOf('generateContent') === -1) continue;

    const shortName = String(m.name || '').replace(/^models\//, '').trim();
    if (!shortName || shortName === failedModel || DEPRECATED_GEMINI_MODELS[shortName]) continue;
    const lower = shortName.toLowerCase();
    if (lower.indexOf('gemini') === -1) continue;
    if (
      lower.indexOf('embedding') !== -1 ||
      lower.indexOf('tts') !== -1 ||
      lower.indexOf('image') !== -1 ||
      lower.indexOf('audio') !== -1 ||
      lower.indexOf('live') !== -1 ||
      lower.indexOf('vision') !== -1
    ) {
      continue;
    }

    // Rank: prefer flash-lite / flash, higher version numbers first, non-exp/non-preview slightly preferred unless newer
    let score = 0;
    if (lower.indexOf('flash-lite') !== -1) score += 300;
    else if (lower.indexOf('flash') !== -1) score += 200;
    else score += 50;

    const verMatch = lower.match(/gemini-(\d+(?:\.\d+)?)/);
    if (verMatch) {
      score += Math.round(parseFloat(verMatch[1]) * 100);
    }
    if (lower.indexOf('preview') === -1 && lower.indexOf('exp') === -1) {
      score += 20;
    }

    candidates.push({ name: shortName, score: score });
  }

  if (candidates.length === 0) return '';
  candidates.sort(function (a, b) { return b.score - a.score; });
  return candidates[0].name;
}

/**
 * Calls Gemini generateContent with automatic model migration and 404 fallback.
 */
function callGeminiGenerateContent(apiKey, requestPayload, fileName) {
  const props = PropertiesService.getScriptProperties();
  let model = getActiveGeminiModel();
  const tried = {};

  for (let attempt = 0; attempt < 3; attempt++) {
    tried[model] = true;
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';

    const response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'x-goog-api-key': apiKey
      },
      payload: JSON.stringify(requestPayload),
      muteHttpExceptions: true
    });

    const code = response.getResponseCode();
    const bodyText = response.getContentText();

    if (code >= 200 && code < 300) {
      const parsedResponse = JSON.parse(bodyText);
      const candidate = parsedResponse && parsedResponse.candidates && parsedResponse.candidates[0];
      const partText = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;
      if (!partText) {
        throw new Error('Gemini API nie zwróciło treści tekstowej dla pliku ' + fileName);
      }
      return partText;
    }

    // If model deprecated/not found (404), auto-discover a working model and retry once
    if (code === 404 && attempt < 2) {
      // First check if error message itself recommends a specific model (e.g. models/gemini-3.5-flash-lite)
      let nextModel = '';
      const recMatch = bodyText.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
      if (recMatch && recMatch[1] && !tried[recMatch[1]]) {
        nextModel = recMatch[1];
      }
      if (!nextModel) {
        const discovered = discoverAvailableGeminiModel(apiKey, model);
        if (discovered && !tried[discovered]) {
          nextModel = discovered;
        }
      }
      if (nextModel) {
        logEvent('WARN', 'callGeminiGenerateContent', 'Przełączono model Gemini z ' + model + ' na ' + nextModel);
        model = nextModel;
        props.setProperty(PROPS.GEMINI_MODEL, nextModel);
        continue;
      }
    }

    throw new Error('Gemini API (' + model + ') zwróciło błąd HTTP ' + code + ': ' + bodyText.substring(0, 300));
  }

  throw new Error('Nie udało się wywołać Gemini API dla pliku ' + fileName);
}

/**
 * Sends prepared multimodal parts (PDF, Notability .ntb contents, or images)
 * to Gemini API and returns structured German lesson cards.
 * Optional scopeInstruction restricts extraction to user-selected pages/sections.
 */
function extractCardsWithGemini(mediaParts, fileName, folderName, apiKey, scopeInstruction) {
  const promptLines = [
    'Jesteś ekspertem języka niemieckiego pomagającym polskiemu uczniowi w powtórce materiału z lekcji niemieckiego.',
    'Przeanalizuj załączone notatki z lekcji (plik: "' + fileName + '", źródło: ' + folderName + ').',
    'Mogą to być notatki z Notability (PDF lub wypakowane z .ntb), zeskanowane karty pracy / podręcznik lub odręczne zdjęcia z zeszytu.'
  ];

  if (scopeInstruction && String(scopeInstruction).trim()) {
    promptLines.push('');
    promptLines.push('WAŻNE — WYBRANY ZAKRES MATERIAŁU:');
    promptLines.push('Plik może zawierać cały zeskanowany rozdział lub wiele stron, ale uczeń chce powtórkę WYŁĄCZNIE z następującej części:');
    promptLines.push('"' + String(scopeInstruction).trim() + '"');
    promptLines.push('Wyodrębnij fiszki TYLKO z tej wybranej części i zignoruj pozostałe strony/zadania w pliku.');
    promptLines.push('W polu "lessonTitle" krótko uwzględnij temat tej wybranej części.');
  }

  promptLines.push('');
  promptLines.push('Twoje zadanie: wyodrębnij najważniejsze słownictwo, zwroty, czasowniki z rekcją oraz kluczowe reguły gramatyczne z materiału.');
  promptLines.push('');
  promptLines.push('ŚCISŁE ZASADY:');
  promptLines.push('1. Rzeczowniki (partOfSpeech: "noun"): pole "term" MUSI ZAWSZE zawierać rodzajnik określony (np. "die Entwicklung", "der Einfluss", "das Vorurteil"). Wypełnij też "article" ("der"/"die"/"das"/"die (Pl.)") oraz "plural" (np. "die Entwicklungen").');
  promptLines.push('2. Czasowniki (partOfSpeech: "verb"): jeśli czasownik ma rekcję lub jest zwrotny, uwzględnij to w "term" (np. "sich interessieren für (+ Akk.)"). W polu "verbForms" podaj 3 formy podstawowe i rekcję (np. "entscheiden, entschied, hat entschieden; sich entscheiden für (+ Akk.)").');
  promptLines.push('3. Przymiotniki ("adj") i zwroty/kolokacje ("phrase"): podaj naturalne, poprawne brzmienie niemieckie.');
  promptLines.push('4. Jeśli w notatkach są reguły gramatyczne (np. Konjunktiv II, Passiv, spójniki dwuczłonowe, rekcja, szyk zdania), utwórz z nich krótkie fiszki gramatyczne (cardType: "grammar", partOfSpeech: "grammar") z jasnym wyjaśnieniem po polsku w "grammarNote".');
  promptLines.push('5. Każda fiszka MUSI mieć:');
  promptLines.push('   - dokładne polskie tłumaczenie ("translationPl"),');
  promptLines.push('   - naturalne niemieckie zdanie przykładowe dopasowane do poziomu notatek ("exampleDe") i jego polskie tłumaczenie ("examplePl"),');
  promptLines.push('   - quiz lukowy 4-opcjowy: "quizSentence" ze spacją i trzema podkreślnikami "___" w miejscu brakującego słowa/formy, dokładną poprawną odpowiedź "quizAnswer", oraz dokładnie 3 wiarygodne, gramatycznie pasujące dystraktory w "quizDistractors" (różne od quizAnswer).');
  promptLines.push('6. Wybierz 8–22 najbardziej wartościowych fiszek (pomijaj oczywiste podstawy A1, chyba że występują w nowym zwrocie lub ćwiczeniu).');
  promptLines.push('7. Pole "lessonTitle" powinno być krótkim, zwięzłym tytułem tematu lekcji (np. "Medien & Technik", "Umweltschutz & Konsum").');

  const prompt = promptLines.join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      lessonTitle: { type: 'STRING' },
      cards: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            term: { type: 'STRING' },
            article: { type: 'STRING' },
            plural: { type: 'STRING' },
            partOfSpeech: {
              type: 'STRING',
              enum: ['noun', 'verb', 'adj', 'phrase', 'grammar']
            },
            verbForms: { type: 'STRING' },
            translationPl: { type: 'STRING' },
            exampleDe: { type: 'STRING' },
            examplePl: { type: 'STRING' },
            cardType: {
              type: 'STRING',
              enum: ['vocab', 'grammar']
            },
            grammarNote: { type: 'STRING' },
            quizSentence: { type: 'STRING' },
            quizAnswer: { type: 'STRING' },
            quizDistractors: {
              type: 'ARRAY',
              items: { type: 'STRING' }
            }
          },
          required: [
            'term',
            'partOfSpeech',
            'translationPl',
            'exampleDe',
            'examplePl',
            'cardType',
            'quizSentence',
            'quizAnswer',
            'quizDistractors'
          ]
        }
      }
    },
    required: ['lessonTitle', 'cards']
  };

  const partsPayload = [{ text: prompt }].concat(Array.isArray(mediaParts) ? mediaParts : []);

  const requestPayload = {
    contents: [
      {
        role: 'user',
        parts: partsPayload
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: responseSchema
    }
  };

  const partText = callGeminiGenerateContent(apiKey, requestPayload, fileName);
  const cleanedJson = stripMarkdownCodeFences(partText);
  const extracted = JSON.parse(cleanedJson);

  const sanitizedCards = [];
  const rawCards = Array.isArray(extracted.cards) ? extracted.cards : [];
  for (let i = 0; i < rawCards.length; i++) {
    const cleanCard = sanitizeExtractedCard(rawCards[i]);
    if (cleanCard) {
      sanitizedCards.push(cleanCard);
    }
  }

  return {
    lessonTitle: String(extracted.lessonTitle || '').trim(),
    cards: sanitizedCards
  };
}

/**
 * Inspects a PDF, Notability (.ntb), or image via Gemini API and returns a
 * lightweight list of sections/pages/exercises so the user can choose which part to study.
 */
function inspectFileWithGemini(mediaParts, fileName, apiKey) {
  const prompt = [
    'Przejrzyj załączony plik z materiałami do nauki języka niemieckiego (plik: "' + fileName + '").',
    'To często zeskanowany cały rozdział, zestaw kart pracy lub notatka z Notability (PDF lub .ntb), z której uczeń przerabiał tylko fragment.',
    '',
    'Twoje zadanie: podziel zawartość pliku na logiczne, krótkie sekcje / strony / ćwiczenia (od 1 do maks. 15 sekcji),',
    'aby uczeń mógł łatwo zaznaczyć, z których konkretnie części chce wygenerować powtórkę.',
    '',
    'Zasady:',
    '- Podaj krótkie, konkretne tytuły po polsku (z niemieckimi tytułami tekstów/tematów, jeśli występują), np. "Tekst: die Welle (rozdz. 1)", "Ćwiczenia 1–3 (Konjunktiv II)", "Słownictwo ze strony 4".',
    '- W polu "pages" wpisz numer(y) stron, np. "str. 1", "str. 2-3" (lub "całość" dla pojedynczej strony/zdjęcia).',
    '- W polu "description" krótko opisz (1 zdanie), co jest w tej sekcji (jakie słownictwo, gramatyka lub zadania).',
    '- W polu "summary" podaj 1-zdaniowe podsumowanie całego pliku po polsku.'
  ].join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      summary: { type: 'STRING' },
      pageCountEstimate: { type: 'INTEGER' },
      sections: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            title: { type: 'STRING' },
            pages: { type: 'STRING' },
            description: { type: 'STRING' }
          },
          required: ['title', 'pages', 'description']
        }
      }
    },
    required: ['summary', 'sections']
  };

  const partsPayload = [{ text: prompt }].concat(Array.isArray(mediaParts) ? mediaParts : []);

  const requestPayload = {
    contents: [
      {
        role: 'user',
        parts: partsPayload
      }
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: responseSchema
    }
  };

  const partText = callGeminiGenerateContent(apiKey, requestPayload, fileName);
  const cleanedJson = stripMarkdownCodeFences(partText);
  const parsed = JSON.parse(cleanedJson);
  const rawSections = Array.isArray(parsed.sections) ? parsed.sections : [];
  const sections = [];

  for (let i = 0; i < rawSections.length; i++) {
    const s = rawSections[i];
    if (!s || !s.title) continue;
    sections.push({
      id: String(s.id || ('sec_' + (i + 1))).trim(),
      title: String(s.title || '').trim(),
      pages: String(s.pages || '').trim(),
      description: String(s.description || '').trim()
    });
  }

  return {
    summary: String(parsed.summary || '').trim(),
    pageCountEstimate: clampInt(parsed.pageCountEstimate || sections.length || 1, 1, 500),
    sections: sections
  };
}

/**
 * Sanitizes and enforces API_CONTRACT.md invariants on an extracted card.
 */
function sanitizeExtractedCard(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  let term = String(raw.term || '').trim().replace(/\s+/g, ' ');
  const translationPl = String(raw.translationPl || '').trim();
  if (!term || !translationPl) {
    return null;
  }

  const validPos = { noun: true, verb: true, adj: true, phrase: true, grammar: true };
  let partOfSpeech = String(raw.partOfSpeech || 'phrase').toLowerCase().trim();
  if (!validPos[partOfSpeech]) {
    partOfSpeech = 'phrase';
  }

  let cardType = String(raw.cardType || (partOfSpeech === 'grammar' ? 'grammar' : 'vocab')).toLowerCase().trim();
  if (cardType !== 'vocab' && cardType !== 'grammar') {
    cardType = partOfSpeech === 'grammar' ? 'grammar' : 'vocab';
  }

  let article = String(raw.article || '').trim();
  if (partOfSpeech === 'noun') {
    // Extract article from term if article field is empty
    const match = term.match(/^(der|die|das)\s+(.+)$/i);
    if (match) {
      article = match[1].toLowerCase();
      term = article + ' ' + match[2];
    } else if (/^(der|die|das)$/i.test(article)) {
      article = article.toLowerCase();
      term = article + ' ' + term;
    }
  }

  const plural = String(raw.plural || '').trim();
  const verbForms = String(raw.verbForms || '').trim();
  const exampleDe = String(raw.exampleDe || '').trim();
  const examplePl = String(raw.examplePl || '').trim();
  const grammarNote = String(raw.grammarNote || '').trim();

  let quizAnswer = String(raw.quizAnswer || '').trim();
  let quizSentence = String(raw.quizSentence || '').trim();
  if (!quizAnswer) {
    quizAnswer = term.replace(/^(der|die|das)\s+/i, '');
  }
  if (!quizSentence || quizSentence.indexOf('___') === -1) {
    if (exampleDe && exampleDe.indexOf(quizAnswer) !== -1) {
      quizSentence = exampleDe.replace(quizAnswer, '___');
    } else {
      quizSentence = exampleDe ? (exampleDe + ' (___)') : ('___ = ' + translationPl);
    }
  }

  // Ensure exactly 3 unique distractors different from quizAnswer
  const distractors = [];
  const rawDistractors = Array.isArray(raw.quizDistractors) ? raw.quizDistractors : [];
  const answerLower = quizAnswer.toLowerCase();
  for (let i = 0; i < rawDistractors.length; i++) {
    const d = String(rawDistractors[i] || '').trim();
    if (d && d.toLowerCase() !== answerLower && distractors.indexOf(d) === -1) {
      distractors.push(d);
    }
    if (distractors.length === 3) {
      break;
    }
  }

  const fallbackPool = ['Entscheidung', 'Erfahrung', 'Erklärung', 'Bedeutung', 'Möglichkeit', 'Veränderung'];
  for (let i = 0; distractors.length < 3 && i < fallbackPool.length; i++) {
    if (fallbackPool[i].toLowerCase() !== answerLower && distractors.indexOf(fallbackPool[i]) === -1) {
      distractors.push(fallbackPool[i]);
    }
  }

  return {
    term: term,
    article: article,
    plural: plural,
    partOfSpeech: partOfSpeech,
    verbForms: verbForms,
    translationPl: translationPl,
    exampleDe: exampleDe,
    examplePl: examplePl,
    cardType: cardType,
    grammarNote: grammarNote,
    quizSentence: quizSentence,
    quizAnswer: quizAnswer,
    quizDistractors: distractors
  };
}

/* ============================================================================
 * VOCABULARY DEDUPLICATION & STORAGE
 * ========================================================================== */

function normalizeTerm(term) {
  return String(term || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '');
}

function loadVocabularyStore(ss) {
  const sheet = ss.getSheetByName(SHEETS.VOCABULARY);
  const lastRow = sheet.getLastRow();
  const rows = [];
  const byNormalized = {};
  const byId = {};

  if (lastRow >= 2) {
    const values = sheet.getRange(2, 1, lastRow - 1, SHEET_HEADERS.Vocabulary.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const r = values[i];
      if (!r[0]) {
        continue;
      }
      const item = rowToVocabObject(r);
      rows.push(item);
      byNormalized[item.normalizedTerm] = item;
      byId[item.id] = item;
    }
  }

  return {
    rows: rows,
    byNormalized: byNormalized,
    byId: byId
  };
}

function mergeExtractedCards(vocabStore, cards, sourceLesson, todayStr, sourceFileId) {
  const mergedIds = [];
  const nowIso = getNowIsoWarsaw();
  const baseTs = Math.floor(Date.now() / 1000);
  const fileIdStr = String(sourceFileId || '').trim();
  let seq = 1;

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const norm = normalizeTerm(c.term);
    if (!norm) {
      continue;
    }

    const existing = vocabStore.byNormalized[norm];
    if (existing) {
      // Merge & enrich missing details without duplicating or resetting SRS progress
      if (!existing.article && c.article) existing.article = c.article;
      if (!existing.plural && c.plural) existing.plural = c.plural;
      if (!existing.verbForms && c.verbForms) existing.verbForms = c.verbForms;
      if (!existing.grammarNote && c.grammarNote) existing.grammarNote = c.grammarNote;
      if (!existing.exampleDe && c.exampleDe) existing.exampleDe = c.exampleDe;
      if (!existing.examplePl && c.examplePl) existing.examplePl = c.examplePl;
      if (!existing.quizSentence && c.quizSentence) {
        existing.quizSentence = c.quizSentence;
        existing.quizAnswer = c.quizAnswer;
        existing.quizDistractors = c.quizDistractors;
      }
      if (c.translationPl && existing.translationPl.toLowerCase().indexOf(c.translationPl.toLowerCase()) === -1) {
        // Keep concise translation without runaway concatenation
        if (existing.translationPl.length < 60) {
          existing.translationPl = existing.translationPl + '; ' + c.translationPl;
        }
      }
      existing.sourceLesson = sourceLesson;
      if (fileIdStr) existing.sourceFileId = fileIdStr;
      existing.updatedAt = nowIso;
      mergedIds.push(existing.id);
    } else {
      let id = 'v_' + baseTs + '_' + seq;
      while (vocabStore.byId[id]) {
        seq++;
        id = 'v_' + baseTs + '_' + seq;
      }
      seq++;

      const newItem = {
        id: id,
        normalizedTerm: norm,
        term: c.term,
        article: c.article,
        plural: c.plural,
        partOfSpeech: c.partOfSpeech,
        verbForms: c.verbForms,
        translationPl: c.translationPl,
        exampleDe: c.exampleDe,
        examplePl: c.examplePl,
        cardType: c.cardType,
        grammarNote: c.grammarNote,
        quizSentence: c.quizSentence,
        quizAnswer: c.quizAnswer,
        quizDistractors: c.quizDistractors,
        sourceLesson: sourceLesson,
        box: 1,
        lapses: 0,
        nextReviewDate: addDaysWarsaw(todayStr, 1),
        createdAt: nowIso,
        updatedAt: nowIso,
        sourceFileId: fileIdStr
      };

      vocabStore.rows.push(newItem);
      vocabStore.byNormalized[norm] = newItem;
      vocabStore.byId[id] = newItem;
      mergedIds.push(id);
    }
  }

  return mergedIds;
}

function saveVocabularyStore(ss, vocabStore) {
  const sheet = ss.getSheetByName(SHEETS.VOCABULARY);
  const colCount = SHEET_HEADERS.Vocabulary.length;
  const existingRows = Math.max(0, sheet.getLastRow() - 1);

  if (vocabStore.rows.length > 0) {
    const matrix = vocabStore.rows.map(vocabObjectToRow);
    sheet.getRange(2, 1, matrix.length, colCount).setValues(matrix);
  }

  if (existingRows > vocabStore.rows.length) {
    sheet.getRange(2 + vocabStore.rows.length, 1, existingRows - vocabStore.rows.length, colCount).clearContent();
  }
}

function rowToVocabObject(r) {
  let distractors = [];
  try {
    distractors = JSON.parse(String(r[14] || '[]'));
    if (!Array.isArray(distractors)) distractors = [];
  } catch (e) {
    distractors = [];
  }

  return {
    id: String(r[0] || ''),
    normalizedTerm: String(r[1] || normalizeTerm(r[2])),
    term: String(r[2] || ''),
    article: String(r[3] || ''),
    plural: String(r[4] || ''),
    partOfSpeech: String(r[5] || 'phrase'),
    verbForms: String(r[6] || ''),
    translationPl: String(r[7] || ''),
    exampleDe: String(r[8] || ''),
    examplePl: String(r[9] || ''),
    cardType: String(r[10] || 'vocab'),
    grammarNote: String(r[11] || ''),
    quizSentence: String(r[12] || ''),
    quizAnswer: String(r[13] || ''),
    quizDistractors: distractors,
    sourceLesson: String(r[15] || ''),
    box: clampInt(Number(r[16] || 1), 1, 5),
    lapses: Math.max(0, parseInt(r[17] || 0, 10) || 0),
    nextReviewDate: formatCellDate(r[18]),
    createdAt: String(r[19] || ''),
    updatedAt: String(r[20] || ''),
    sourceFileId: String(r[21] || '')
  };
}

function vocabObjectToRow(v) {
  return [
    v.id,
    v.normalizedTerm,
    v.term,
    v.article,
    v.plural,
    v.partOfSpeech,
    v.verbForms,
    v.translationPl,
    v.exampleDe,
    v.examplePl,
    v.cardType,
    v.grammarNote,
    v.quizSentence,
    v.quizAnswer,
    JSON.stringify(v.quizDistractors || []),
    v.sourceLesson,
    v.box,
    v.lapses,
    v.nextReviewDate,
    v.createdAt,
    v.updatedAt,
    v.sourceFileId || ''
  ];
}

function buildDriveFileUrl(fileId) {
  const id = String(fileId || '').trim();
  return id ? ('https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view') : '';
}

function resolveCardSource(v, processedLookup) {
  let fileId = String(v.sourceFileId || '').trim();
  let fileName = '';

  if (processedLookup) {
    if (fileId && processedLookup.byId[fileId]) {
      fileName = processedLookup.byId[fileId].fileName;
    } else if (v.sourceLesson) {
      const lessonLower = String(v.sourceLesson).toLowerCase();
      for (let i = 0; i < processedLookup.list.length; i++) {
        const pf = processedLookup.list[i];
        if (!pf.fileId) continue;
        const titleMatch = pf.lessonTitle && lessonLower.indexOf(pf.lessonTitle.toLowerCase()) !== -1;
        const nameMatch = pf.fileName && lessonLower.indexOf(pf.fileName.toLowerCase()) !== -1;
        if (titleMatch || nameMatch) {
          fileId = pf.fileId;
          fileName = pf.fileName;
          break;
        }
      }
    }
  }

  return {
    sourceFileId: fileId,
    sourceFileName: fileName,
    sourceFileUrl: buildDriveFileUrl(fileId)
  };
}

function toApiCard(v, isNew, processedLookup) {
  const src = resolveCardSource(v, processedLookup);
  return {
    id: v.id,
    term: v.term,
    article: v.article,
    plural: v.plural,
    partOfSpeech: v.partOfSpeech,
    verbForms: v.verbForms,
    translationPl: v.translationPl,
    exampleDe: v.exampleDe,
    examplePl: v.examplePl,
    cardType: v.cardType,
    grammarNote: v.grammarNote,
    quizSentence: v.quizSentence,
    quizAnswer: v.quizAnswer,
    quizDistractors: Array.isArray(v.quizDistractors) ? v.quizDistractors : [],
    sourceLesson: v.sourceLesson,
    sourceFileId: src.sourceFileId,
    sourceFileName: src.sourceFileName,
    sourceFileUrl: src.sourceFileUrl,
    isNew: Boolean(isNew),
    box: v.box,
    lapses: v.lapses,
    nextReviewDate: v.nextReviewDate
  };
}

/* ============================================================================
 * DAILY SESSION BUILDER (~70% NEW / ~30% REVIEW, OR REVIEW_ONLY FALLBACK)
 * ========================================================================== */

/**
 * Builds today's DailySession (~20 cards) and persists it to the DailySession tab.
 */
function buildAndSaveDailySession(ss, newLessonCardIds, lessonTitle, todayStr, options) {
  const opts = options || {};
  const onlyNew = Boolean(opts.onlyNew);
  const vocabStore = loadVocabularyStore(ss);
  const allCards = vocabStore.rows;
  const generatedAt = getNowIsoWarsaw();

  if (allCards.length === 0) {
    saveDailySessionRows(ss, []);
    return {
      date: todayStr,
      mode: 'empty',
      lessonTitle: '',
      generatedAt: generatedAt,
      newCount: 0,
      reviewCount: 0,
      sources: [],
      cards: []
    };
  }

  const uniqueNewIds = [];
  const newIdSet = {};
  for (let i = 0; i < newLessonCardIds.length; i++) {
    const id = newLessonCardIds[i];
    if (vocabStore.byId[id] && !newIdSet[id]) {
      newIdSet[id] = true;
      uniqueNewIds.push(id);
    }
  }

  let mode = 'review_only';
  const selectedNew = [];
  const selectedReview = [];

  if (uniqueNewIds.length > 0) {
    mode = 'lesson_plus_review';
    if (onlyNew) {
      const targetOnlyNew = Math.min(uniqueNewIds.length, Math.max(DAILY_TARGET_CARDS, 25));
      for (let i = 0; i < targetOnlyNew; i++) {
        selectedNew.push(vocabStore.byId[uniqueNewIds[i]]);
      }
    } else {
      const targetNew = Math.min(uniqueNewIds.length, Math.round(DAILY_TARGET_CARDS * NEW_CARD_RATIO));
      for (let i = 0; i < targetNew; i++) {
        selectedNew.push(vocabStore.byId[uniqueNewIds[i]]);
      }

      const chosenSet = {};
      for (let i = 0; i < selectedNew.length; i++) {
        chosenSet[selectedNew[i].id] = true;
      }

      // Fill remaining slots with highest-priority spaced repetition review cards
      const reviewCandidates = allCards.filter(function (c) {
        return !chosenSet[c.id];
      });
      sortReviewCandidates(reviewCandidates, todayStr, '');

      const remainingSlots = Math.max(0, DAILY_TARGET_CARDS - selectedNew.length);
      for (let i = 0; i < reviewCandidates.length && selectedReview.length < remainingSlots; i++) {
        selectedReview.push(reviewCandidates[i]);
        chosenSet[reviewCandidates[i].id] = true;
      }

      // If review pool was smaller than remaining slots, top up with extra new cards from today's lesson
      for (let i = targetNew; i < uniqueNewIds.length && (selectedNew.length + selectedReview.length) < DAILY_TARGET_CARDS; i++) {
        const extraCard = vocabStore.byId[uniqueNewIds[i]];
        if (extraCard && !chosenSet[extraCard.id]) {
          selectedNew.push(extraCard);
          chosenSet[extraCard.id] = true;
        }
      }
    }
  } else {
    // No new files today -> review_only session from overdue SRS + most recent lesson
    mode = 'review_only';
    const latestSourceLesson = findLatestSourceLesson(allCards);
    const candidates = allCards.slice();
    sortReviewCandidates(candidates, todayStr, latestSourceLesson);

    const count = Math.min(DAILY_TARGET_CARDS, candidates.length);
    for (let i = 0; i < count; i++) {
      selectedReview.push(candidates[i]);
    }
  }

  // Interleave 2 new cards : 1 review card for engaging study flow
  const orderedEntries = [];
  let ni = 0;
  let ri = 0;
  while (ni < selectedNew.length || ri < selectedReview.length) {
    for (let k = 0; k < 2 && ni < selectedNew.length; k++) {
      orderedEntries.push({ card: selectedNew[ni++], isNew: true });
    }
    if (ri < selectedReview.length) {
      orderedEntries.push({ card: selectedReview[ri++], isNew: false });
    }
  }

  const effectiveTitle = lessonTitle || (mode === 'review_only' ? 'Powtórka niemieckiego' : 'Lekcja niemieckiego');

  const sessionRows = orderedEntries.map(function (entry, idx) {
    return [
      todayStr,
      mode,
      effectiveTitle,
      generatedAt,
      entry.card.id,
      entry.isNew ? 'TRUE' : 'FALSE',
      idx + 1
    ];
  });
  saveDailySessionRows(ss, sessionRows);

  const processedLookup = buildProcessedLookup(ss);
  const apiCards = orderedEntries.map(function (entry) {
    return toApiCard(entry.card, entry.isNew, processedLookup);
  });

  return {
    date: todayStr,
    mode: mode,
    lessonTitle: effectiveTitle,
    generatedAt: generatedAt,
    newCount: selectedNew.length,
    reviewCount: selectedReview.length,
    sources: collectSessionSources(apiCards, processedLookup),
    cards: apiCards
  };
}

/**
 * Returns today's DailySession from sheet (joined with live Vocabulary SRS state).
 * If no session exists for today yet, automatically builds a review_only session
 * from existing Vocabulary so the 7-day habit works seamlessly.
 */
function getOrBuildTodaySession() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const todayStr = formatDateWarsaw(new Date());
  const sessionSheet = ss.getSheetByName(SHEETS.DAILY_SESSION);
  const lastRow = sessionSheet.getLastRow();

  if (lastRow >= 2) {
    const values = sessionSheet.getRange(2, 1, lastRow - 1, SHEET_HEADERS.DailySession.length).getValues();
    const firstDate = formatCellDate(values[0][0]);

    if (firstDate === todayStr) {
      const vocabStore = loadVocabularyStore(ss);
      const processedLookup = buildProcessedLookup(ss);
      const mode = String(values[0][1] || 'review_only');
      const lessonTitle = String(values[0][2] || '');
      const generatedAt = String(values[0][3] || getNowIsoWarsaw());

      const cards = [];
      let newCount = 0;
      let reviewCount = 0;

      for (let i = 0; i < values.length; i++) {
        const cardId = String(values[i][4] || '').trim();
        if (!cardId) continue;
        const vocab = vocabStore.byId[cardId];
        if (!vocab) continue;

        const isNew = values[i][5] === true || String(values[i][5]).toUpperCase() === 'TRUE';
        if (isNew) newCount++; else reviewCount++;
        cards.push(toApiCard(vocab, isNew, processedLookup));
      }

      if (cards.length > 0) {
        return {
          date: todayStr,
          mode: mode,
          lessonTitle: lessonTitle,
          generatedAt: generatedAt,
          newCount: newCount,
          reviewCount: reviewCount,
          sources: collectSessionSources(cards, processedLookup),
          cards: cards
        };
      }
    }
  }

  // Fallback: build today's review_only session (or empty if no vocab yet)
  const fallbackTitle = getConfigValue('lastLessonTitle') || 'Powtórka niemieckiego';
  return buildAndSaveDailySession(ss, [], fallbackTitle, todayStr);
}

function saveDailySessionRows(ss, rows) {
  const sheet = ss.getSheetByName(SHEETS.DAILY_SESSION);
  const colCount = SHEET_HEADERS.DailySession.length;
  const existingRows = Math.max(0, sheet.getLastRow() - 1);

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, colCount).setValues(rows);
  }
  if (existingRows > rows.length) {
    sheet.getRange(2 + rows.length, 1, existingRows - rows.length, colCount).clearContent();
  }
}

function sortReviewCandidates(cards, todayStr, latestSourceLesson) {
  cards.sort(function (a, b) {
    // 1. Overdue cards first
    const aDue = (!a.nextReviewDate || a.nextReviewDate <= todayStr) ? 0 : 1;
    const bDue = (!b.nextReviewDate || b.nextReviewDate <= todayStr) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;

    // 2. Lowest Leitner box first
    if (a.box !== b.box) return a.box - b.box;

    // 3. Highest lapses first (hardest words)
    if (a.lapses !== b.lapses) return b.lapses - a.lapses;

    // 4. Boost cards from the most recent lesson on review_only days
    if (latestSourceLesson) {
      const aLatest = a.sourceLesson === latestSourceLesson ? 0 : 1;
      const bLatest = b.sourceLesson === latestSourceLesson ? 0 : 1;
      if (aLatest !== bLatest) return aLatest - bLatest;
    }

    // 5. Oldest nextReviewDate first
    return String(a.nextReviewDate || '').localeCompare(String(b.nextReviewDate || ''));
  });
}

function findLatestSourceLesson(cards) {
  let latestDate = '';
  let latestLesson = '';
  for (let i = 0; i < cards.length; i++) {
    const updated = String(cards[i].updatedAt || cards[i].createdAt || '');
    if (updated > latestDate && cards[i].sourceLesson) {
      latestDate = updated;
      latestLesson = cards[i].sourceLesson;
    }
  }
  return latestLesson;
}

/* ============================================================================
 * SPACED REPETITION ENGINE (LEITNER / SM-2 HYBRID)
 * ========================================================================== */

/**
 * Applies review results [{ id, knew }] to Vocabulary sheet and updates streakDays.
 *
 * @param {Array<{id: string, knew: boolean}>} results
 * @returns {number} Count of updated cards
 */
function applyReviewResults(results) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const vocabStore = loadVocabularyStore(ss);
  const todayStr = formatDateWarsaw(new Date());
  const nowIso = getNowIsoWarsaw();
  let updatedCount = 0;

  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    if (!item || !item.id) continue;

    const card = vocabStore.byId[String(item.id)];
    if (!card) continue;

    const knew = Boolean(item.knew);
    if (knew) {
      card.box = clampInt(card.box + 1, 1, 5);
      const intervalDays = LEITNER_INTERVALS[card.box] || 1;
      card.nextReviewDate = addDaysWarsaw(todayStr, intervalDays);
    } else {
      card.box = 1;
      card.lapses = card.lapses + 1;
      card.nextReviewDate = addDaysWarsaw(todayStr, 1);
    }

    card.updatedAt = nowIso;
    updatedCount++;
  }

  if (updatedCount > 0) {
    saveVocabularyStore(ss, vocabStore);
    updateStreakAfterReview(todayStr);
    logEvent('INFO', 'submitReview', 'Zaktualizowano wyniki powtórki', {
      updated: updatedCount
    });
  }

  return updatedCount;
}

function loadReviewDatesList() {
  const raw = getConfigValue('reviewDatesJson') || '';
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(function (d) { return String(d || '').trim(); }).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

function updateStreakAfterReview(todayStr) {
  const lastReviewDate = getConfigValue('lastReviewDate') || '';
  const currentStreak = parseInt(getConfigValue('streakDays') || '0', 10) || 0;

  // Always record today in rolling 14-day review history
  const history = loadReviewDatesList();
  if (history.indexOf(todayStr) === -1) {
    history.push(todayStr);
    history.sort();
    const trimmed = history.slice(-14);
    setConfigValue('reviewDatesJson', JSON.stringify(trimmed), 'Ostatnie daty ukończonych powtórek');
  }

  if (lastReviewDate === todayStr) {
    return;
  }

  const yesterdayStr = addDaysWarsaw(todayStr, -1);
  const nextStreak = (lastReviewDate === yesterdayStr) ? (currentStreak + 1) : 1;

  setConfigValue('streakDays', String(nextStreak), 'Aktualna seria dni z powtórką');
  setConfigValue('lastReviewDate', todayStr, 'Data ostatniej ukończonej powtórki (YYYY-MM-DD)');
}

function getStats() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheetsExist(ss);

  const vocabStore = loadVocabularyStore(ss);
  const totalVocab = vocabStore.rows.length;
  const todayStr = formatDateWarsaw(new Date());
  const yesterdayStr = addDaysWarsaw(todayStr, -1);
  const tomorrowStr = addDaysWarsaw(todayStr, 1);

  let masteredCount = 0;
  let dueToday = 0;
  let dueTomorrow = 0;
  const boxCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  for (let i = 0; i < vocabStore.rows.length; i++) {
    const row = vocabStore.rows[i];
    const b = clampInt(row.box || 1, 1, 5);
    boxCounts[b] = (boxCounts[b] || 0) + 1;
    if (b >= 4) {
      masteredCount++;
    }
    const nextDate = String(row.nextReviewDate || '').trim();
    if (!nextDate || nextDate <= todayStr) {
      dueToday++;
    } else if (nextDate === tomorrowStr) {
      dueTomorrow++;
    }
  }

  // Calculate active streak (0 if missed more than 1 full day)
  const lastReviewDate = getConfigValue('lastReviewDate') || '';
  const storedStreak = parseInt(getConfigValue('streakDays') || '0', 10) || 0;
  const activeStreak = (lastReviewDate === todayStr || lastReviewDate === yesterdayStr) ? storedStreak : 0;

  // Build 7-day activity calendar (oldest -> today)
  const reviewDates = loadReviewDatesList();
  const reviewedSet = {};
  for (let i = 0; i < reviewDates.length; i++) {
    reviewedSet[reviewDates[i]] = true;
  }
  if (lastReviewDate) {
    reviewedSet[lastReviewDate] = true;
  }
  const dayNames = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'];
  const reviewHistory = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dStr = addDaysWarsaw(todayStr, offset);
    const dow = getDayOfWeekFromDateStr(dStr);
    reviewHistory.push({
      date: dStr,
      label: dayNames[dow] || '',
      reviewed: Boolean(reviewedSet[dStr]),
      isToday: offset === 0
    });
  }

  const props = PropertiesService.getScriptProperties();
  const lastSyncAt = props.getProperty(PROPS.LAST_SYNC_AT) || getConfigValue('lastSyncAt') || '';

  return {
    totalVocab: totalVocab,
    masteredCount: masteredCount,
    streakDays: activeStreak,
    lastSyncAt: lastSyncAt,
    boxCounts: boxCounts,
    dueToday: dueToday,
    dueTomorrow: dueTomorrow,
    reviewHistory: reviewHistory
  };
}

/* ============================================================================
 * PROCESSED FILES, CONFIG, LOGS & DRIVE HELPERS
 * ========================================================================== */

function loadProcessedFilesMap(ss) {
  const sheet = ss.getSheetByName(SHEETS.PROCESSED_FILES);
  const lastRow = sheet.getLastRow();
  const map = {};

  if (lastRow >= 2) {
    const values = sheet.getRange(2, 1, lastRow - 1, SHEET_HEADERS.ProcessedFiles.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const fileId = String(values[i][0] || '').trim();
      if (!fileId) continue;
      map[fileId] = {
        rowNumber: i + 2,
        fileId: fileId,
        fileName: String(values[i][1] || ''),
        folder: String(values[i][2] || ''),
        mimeType: String(values[i][3] || ''),
        lastUpdatedMs: Number(values[i][4] || 0),
        processedAt: String(values[i][5] || ''),
        lessonTitle: String(values[i][6] || ''),
        cardsExtracted: Number(values[i][7] || 0),
        status: String(values[i][8] || ''),
        notes: String(values[i][9] || '')
      };
    }
  }
  return map;
}

function buildProcessedLookup(ss) {
  const byId = loadProcessedFilesMap(ss);
  const list = Object.keys(byId).map(function (k) { return byId[k]; });
  list.sort(function (a, b) {
    return String(b.processedAt || '').localeCompare(String(a.processedAt || ''));
  });
  return { byId: byId, list: list };
}

function loadRecentSources(ss, limit) {
  const lookup = buildProcessedLookup(ss);
  const maxItems = limit || 15;
  return lookup.list.slice(0, maxItems).map(function (pf) {
    return {
      fileId: pf.fileId,
      fileName: pf.fileName,
      folder: pf.folder,
      mimeType: pf.mimeType,
      processedAt: pf.processedAt,
      lessonTitle: pf.lessonTitle,
      cardsExtracted: pf.cardsExtracted,
      status: pf.status,
      notes: pf.notes,
      fileUrl: buildDriveFileUrl(pf.fileId)
    };
  });
}

function collectSessionSources(apiCards, processedLookup) {
  const sources = [];
  const seenIds = {};

  for (let i = 0; i < apiCards.length; i++) {
    const c = apiCards[i];
    if (!c.sourceFileId || seenIds[c.sourceFileId]) continue;
    seenIds[c.sourceFileId] = true;
    const pf = (processedLookup && processedLookup.byId[c.sourceFileId]) || null;
    sources.push({
      fileId: c.sourceFileId,
      fileName: (pf && pf.fileName) || c.sourceFileName || c.sourceLesson || 'Plik źródłowy',
      folder: (pf && pf.folder) || '',
      mimeType: (pf && pf.mimeType) || '',
      lessonTitle: (pf && pf.lessonTitle) || '',
      cardsExtracted: (pf && pf.cardsExtracted) || 0,
      processedAt: (pf && pf.processedAt) || '',
      fileUrl: c.sourceFileUrl || buildDriveFileUrl(c.sourceFileId)
    });
  }

  if (sources.length === 0 && processedLookup && processedLookup.list.length > 0) {
    for (let i = 0; i < processedLookup.list.length && sources.length < 3; i++) {
      const pf = processedLookup.list[i];
      if (!pf.fileId || seenIds[pf.fileId] || pf.status !== 'OK') continue;
      seenIds[pf.fileId] = true;
      sources.push({
        fileId: pf.fileId,
        fileName: pf.fileName,
        folder: pf.folder,
        mimeType: pf.mimeType,
        lessonTitle: pf.lessonTitle,
        cardsExtracted: pf.cardsExtracted,
        processedAt: pf.processedAt,
        fileUrl: buildDriveFileUrl(pf.fileId)
      });
    }
  }

  return sources;
}

function recordProcessedFile(ss, processedMap, entry) {
  const sheet = ss.getSheetByName(SHEETS.PROCESSED_FILES);
  const rowValues = [
    entry.fileId,
    entry.fileName,
    entry.folder,
    entry.mimeType,
    entry.lastUpdatedMs,
    entry.processedAt,
    entry.lessonTitle,
    entry.cardsExtracted,
    entry.status,
    entry.notes
  ];

  const existing = processedMap[entry.fileId];
  if (existing && existing.rowNumber) {
    sheet.getRange(existing.rowNumber, 1, 1, rowValues.length).setValues([rowValues]);
    entry.rowNumber = existing.rowNumber;
  } else {
    sheet.appendRow(rowValues);
    entry.rowNumber = sheet.getLastRow();
  }
  processedMap[entry.fileId] = entry;
}

function ensureDriveFolders() {
  const props = PropertiesService.getScriptProperties();

  let rootFolder = null;
  const savedRootId = props.getProperty(PROPS.ROOT_FOLDER_ID);
  if (savedRootId) {
    try {
      const existingRoot = DriveApp.getFolderById(savedRootId);
      if (existingRoot && !existingRoot.isTrashed()) {
        rootFolder = existingRoot;
      }
    } catch (e) {
      // Recreate or find below
    }
  }
  if (!rootFolder) {
    rootFolder = findExistingFolderByName(ROOT_FOLDER_NAME, null)
      || findExistingFolderByName(LEGACY_ROOT_FOLDER_NAME, null)
      || DriveApp.createFolder(ROOT_FOLDER_NAME);
  }
  props.setProperty(PROPS.ROOT_FOLDER_ID, rootFolder.getId());

  // Resolve Notability/Niemiecki folder (auto-migrating away from any old DSD or empty Notability folder)
  let notabilityFolder = null;
  const savedNotabilityId = props.getProperty(PROPS.NOTABILITY_FOLDER_ID);
  if (savedNotabilityId) {
    try {
      const existingN = DriveApp.getFolderById(savedNotabilityId);
      if (existingN && !existingN.isTrashed()) {
        const lowerName = String(existingN.getName() || '').trim().toLowerCase();
        // Auto-migrate if previously pointed to "DSD" or old "Niemiecki DSD/Notability"
        if (lowerName !== 'dsd' && lowerName !== 'notability') {
          notabilityFolder = existingN;
        }
      }
    } catch (e) {
      // Re-resolve below
    }
  }

  if (!notabilityFolder) {
    notabilityFolder = findNotabilitySubjectFolder(NOTABILITY_FOLDER_NAME);
  }
  if (!notabilityFolder) {
    notabilityFolder = getOrCreateFolderByIdOrName('', NOTABILITY_FOLDER_NAME, rootFolder);
  }
  props.setProperty(PROPS.NOTABILITY_FOLDER_ID, notabilityFolder.getId());

  const zeszytFolder = getOrCreateFolderByIdOrName(
    props.getProperty(PROPS.ZESZYT_FOLDER_ID),
    ZESZYT_FOLDER_NAME,
    rootFolder
  );
  props.setProperty(PROPS.ZESZYT_FOLDER_ID, zeszytFolder.getId());

  return {
    root: rootFolder,
    notability: notabilityFolder,
    zeszyt: zeszytFolder
  };
}

/**
 * Searches Google Drive for Notability/<subjectName> (case-insensitive, e.g. Notability/Niemiecki).
 */
function findNotabilitySubjectFolder(subjectName) {
  const targetLower = String(subjectName || 'niemiecki').trim().toLowerCase();
  const notabilityIter = DriveApp.getFoldersByName(NOTABILITY_ROOT_FOLDER_NAME);

  while (notabilityIter.hasNext()) {
    const parent = notabilityIter.next();
    if (parent.isTrashed()) continue;

    const childIter = parent.getFolders();
    while (childIter.hasNext()) {
      const child = childIter.next();
      if (child.isTrashed()) continue;
      if (String(child.getName() || '').trim().toLowerCase() === targetLower) {
        return child;
      }
    }
  }

  return null;
}

function findExistingFolderByName(folderName, parentFolder) {
  const iter = parentFolder
    ? parentFolder.getFoldersByName(folderName)
    : DriveApp.getFoldersByName(folderName);

  while (iter.hasNext()) {
    const candidate = iter.next();
    if (!candidate.isTrashed()) {
      return candidate;
    }
  }
  return null;
}

function getNotabilityFolderInfo() {
  try {
    const folders = ensureDriveFolders();
    return {
      id: folders.notability.getId(),
      name: NOTABILITY_ROOT_FOLDER_NAME + '/' + folders.notability.getName(),
      url: folders.notability.getUrl()
    };
  } catch (e) {
    return { id: '', name: '', url: '' };
  }
}

function getOrCreateFolderByIdOrName(folderId, folderName, parentFolder) {
  if (folderId) {
    try {
      const existing = DriveApp.getFolderById(folderId);
      if (existing && !existing.isTrashed()) {
        return existing;
      }
    } catch (e) {
      // Folder was deleted or inaccessible — recreate below
    }
  }

  const found = findExistingFolderByName(folderName, parentFolder);
  if (found) return found;

  return parentFolder
    ? parentFolder.createFolder(folderName)
    : DriveApp.createFolder(folderName);
}

function areFoldersReady() {
  const props = PropertiesService.getScriptProperties();
  const nId = props.getProperty(PROPS.NOTABILITY_FOLDER_ID);
  const zId = props.getProperty(PROPS.ZESZYT_FOLDER_ID);
  if (!nId || !zId) return false;

  try {
    const nf = DriveApp.getFolderById(nId);
    const zf = DriveApp.getFolderById(zId);
    return Boolean(nf && !nf.isTrashed() && zf && !zf.isTrashed());
  } catch (e) {
    return false;
  }
}

function ensureAllSheetsExist(ss) {
  ensureSheetWithHeaders(ss, SHEETS.VOCABULARY, SHEET_HEADERS.Vocabulary, '#1e3a8a');
  ensureSheetWithHeaders(ss, SHEETS.DAILY_SESSION, SHEET_HEADERS.DailySession, '#0f766e');
  ensureSheetWithHeaders(ss, SHEETS.PROCESSED_FILES, SHEET_HEADERS.ProcessedFiles, '#475569');
  ensureSheetWithHeaders(ss, SHEETS.CONFIG, SHEET_HEADERS.Config, '#7c3aed');
  ensureSheetWithHeaders(ss, SHEETS.LOGS, SHEET_HEADERS.Logs, '#334155');
}

function ensureSheetWithHeaders(ss, name, headers, headerColor) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  const existingHeader = headerRange.getValues()[0];
  let changed = false;

  for (let i = 0; i < headers.length; i++) {
    if (!String(existingHeader[i] || '').trim()) {
      existingHeader[i] = headers[i];
      changed = true;
    }
  }

  if (changed) {
    headerRange.setValues([existingHeader]);
    headerRange
      .setFontWeight('bold')
      .setBackground(headerColor)
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function getConfigValue(key) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return '';
  const sheet = ss.getSheetByName(SHEETS.CONFIG);
  if (!sheet || sheet.getLastRow() < 2) return '';

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === key) {
      return String(values[i][1] !== undefined && values[i][1] !== null ? values[i][1] : '');
    }
  }
  return '';
}

function setConfigValue(key, value, description) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return;
  let sheet = ss.getSheetByName(SHEETS.CONFIG);
  if (!sheet) {
    sheet = ensureSheetWithHeaders(ss, SHEETS.CONFIG, SHEET_HEADERS.Config, '#7c3aed');
  }

  const nowIso = getNowIsoWarsaw();
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) {
        sheet.getRange(i + 2, 2, 1, 3).setValues([[String(value), nowIso, description || '']]);
        return;
      }
    }
  }
  sheet.appendRow([key, String(value), nowIso, description || '']);
}

function logEvent(level, action, message, details) {
  try {
    const ts = getNowIsoWarsaw();
    const detailsStr = details ? JSON.stringify(details).substring(0, 1000) : '';
    Logger.log('[' + level + '] ' + action + ': ' + message + (detailsStr ? ' ' + detailsStr : ''));

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;
    let sheet = ss.getSheetByName(SHEETS.LOGS);
    if (!sheet) {
      sheet = ensureSheetWithHeaders(ss, SHEETS.LOGS, SHEET_HEADERS.Logs, '#334155');
    }
    sheet.appendRow([ts, level, action, String(message || ''), detailsStr]);

    // Trim old log rows periodically so the sheet stays fast
    const totalRows = sheet.getLastRow() - 1;
    if (totalRows > MAX_LOG_ROWS + 100) {
      sheet.deleteRows(2, totalRows - MAX_LOG_ROWS);
    }
  } catch (e) {
    Logger.log('logEvent error: ' + e.message);
  }
}

/* ============================================================================
 * AUTH, DATE & UTILITY HELPERS
 * ========================================================================== */

function checkPinOrError(providedPin) {
  const props = PropertiesService.getScriptProperties();
  const expectedPin = (props.getProperty(PROPS.SECRET_PIN) || '').trim();

  if (!expectedPin) {
    return {
      ok: false,
      error: 'Backend nie jest jeszcze skonfigurowany (brak SECRET_PIN). Uruchom setupProject() w Google Sheets.',
      code: 'UNAUTHORIZED'
    };
  }

  if (!providedPin || !safeEquals(providedPin, expectedPin)) {
    return {
      ok: false,
      error: 'Nieprawidłowy kod PIN.',
      code: 'UNAUTHORIZED'
    };
  }

  return null;
}

function safeEquals(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function generateSecretPin() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = 'DE-';
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function formatDateWarsaw(date) {
  return Utilities.formatDate(date, TIMEZONE, 'yyyy-MM-dd');
}

function getNowIsoWarsaw() {
  // Produces ISO-8601 with Warsaw offset, e.g. 2026-11-30T15:41:02+01:00
  const raw = Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssZ");
  return raw.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
}

function getMinutesWarsaw(date) {
  const hh = parseInt(Utilities.formatDate(date, TIMEZONE, 'HH'), 10);
  const mm = parseInt(Utilities.formatDate(date, TIMEZONE, 'mm'), 10);
  return hh * 60 + mm;
}

function getDayOfWeekFromDateStr(dateStr) {
  const parts = String(dateStr).split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return new Date(Date.UTC(y, m, d)).getUTCDay(); // 0=Sun..6=Sat
}

function addDaysWarsaw(dateStr, days) {
  const parts = String(dateStr).split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dt = new Date(Date.UTC(y, m, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return yy + '-' + mm + '-' + dd;
}

function formatCellDate(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return formatDateWarsaw(val);
  }
  return String(val).trim().substring(0, 10);
}

function normalizeMimeType(mimeType, fileName) {
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.ntb')) return 'application/x-notability';

  const lowerMime = String(mimeType || '').toLowerCase().trim();
  if (lowerMime === 'image/jpg') return 'image/jpeg';
  if (SUPPORTED_MIME_TYPES[lowerMime]) return lowerMime;

  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.heic')) return 'image/heic';
  if (lowerName.endsWith('.heif')) return 'image/heif';
  return lowerMime;
}

function stripMarkdownCodeFences(text) {
  let cleaned = String(text || '').trim();
  if (cleaned.indexOf('```') === 0) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function stripExtension(fileName) {
  return String(fileName || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

function sanitizeFileName(name) {
  return String(name || 'zeszyt.jpg').replace(/[\\\/:*?"<>|]+/g, '_').trim();
}

function clampInt(val, min, max) {
  const n = parseInt(val, 10);
  if (isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function showUiAlert(title, message) {
  try {
    SpreadsheetApp.getUi().alert(title, message, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    Logger.log(title + ': ' + message);
  }
}
