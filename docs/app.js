/* ==========================================================================
   Nauka Niemieckiego — Mobile PWA Application Logic
   Pure ES6+ Vanilla JS • CORS-safe Google Apps Script client • Offline-ready
   ========================================================================== */

'use strict';

(() => {
  const STORAGE_KEYS = {
    API_URL: 'dsd_b2_api_url',
    API_PIN: 'dsd_b2_api_pin',
    THEME: 'dsd_b2_theme',
    DIRECTION: 'dsd_b2_direction',
    SESSION_CACHE: 'dsd_b2_session_cache',
    STATS_CACHE: 'dsd_b2_stats_cache',
    SOURCES_CACHE: 'dsd_b2_sources_cache',
    REVIEW_QUEUE: 'dsd_b2_review_queue',
    PROGRESS: 'dsd_b2_local_progress'
  };

  /* ------------------------------------------------------------------------
     Rich 14-Card Realistic German Lesson Demo Session
     ------------------------------------------------------------------------ */
  const DEMO_STATS = {
    totalVocab: 14,
    masteredCount: 4,
    streakDays: 5,
    lastSyncAt: new Date().toISOString(),
    boxCounts: { 1: 6, 2: 3, 3: 1, 4: 2, 5: 2 },
    dueToday: 6,
    dueTomorrow: 4,
    reviewHistory: [
      { date: '2026-12-02', label: 'Śr', reviewed: false, isToday: false },
      { date: '2026-12-03', label: 'Cz', reviewed: true, isToday: false },
      { date: '2026-12-04', label: 'Pt', reviewed: true, isToday: false },
      { date: '2026-12-05', label: 'So', reviewed: true, isToday: false },
      { date: '2026-12-06', label: 'Nd', reviewed: true, isToday: false },
      { date: '2026-12-07', label: 'Pn', reviewed: true, isToday: false },
      { date: '2026-12-08', label: 'Wt', reviewed: false, isToday: true }
    ]
  };

  const DEMO_SESSION = {
    date: new Date().toISOString().slice(0, 10),
    mode: 'demo',
    lessonTitle: 'Medien, Umwelt & Grammatik (Demo)',
    generatedAt: new Date().toISOString(),
    newCount: 10,
    reviewCount: 4,
    sources: [
      {
        fileId: 'demo_pdf_1',
        fileName: 'Niemiecki_skany_Medien_Umwelt.pdf',
        folder: 'Notability/Niemiecki',
        lessonTitle: 'Medien, Umwelt & Grammatik (Demo)',
        cardsExtracted: 14,
        fileUrl: ''
      }
    ],
    cards: [
      {
        id: 'demo_1',
        term: 'die Entwicklung',
        article: 'die',
        plural: 'die Entwicklungen',
        partOfSpeech: 'noun',
        verbForms: '',
        translationPl: 'rozwój, ewolucja',
        exampleDe: 'Die technische Entwicklung verändert unseren Alltag enorm.',
        examplePl: 'Rozwój technologiczny ogromnie zmienia naszą codzienność.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Die technische ___ verändert unseren Alltag enorm.',
        quizAnswer: 'Entwicklung',
        quizDistractors: ['Entscheidung', 'Erfahrung', 'Erklärung'],
        sourceLesson: 'Lekcja: Medien & Technik',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_2',
        term: 'der Einfluss',
        article: 'der',
        plural: 'die Einflüsse',
        partOfSpeech: 'noun',
        verbForms: 'Einfluss haben auf (+ Akk.)',
        translationPl: 'wpływ (na coś)',
        exampleDe: 'Soziale Medien haben einen großen Einfluss auf Jugendliche.',
        examplePl: 'Media społecznościowe mają duży wpływ na młodzież.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Soziale Medien haben einen großen ___ auf Jugendliche.',
        quizAnswer: 'Einfluss',
        quizDistractors: ['Eindruck', 'Eingang', 'Einblick'],
        sourceLesson: 'Lekcja: Medien & Technik',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_3',
        term: 'das Bewusstsein',
        article: 'das',
        plural: '',
        partOfSpeech: 'noun',
        verbForms: '',
        translationPl: 'świadomość',
        exampleDe: 'Das Bewusstsein für den Klimaschutz wächst weltweit.',
        examplePl: 'Świadomość dotycząca ochrony klimatu rośnie na całym świecie.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Das ___ für den Klimaschutz wächst weltweit.',
        quizAnswer: 'Bewusstsein',
        quizDistractors: ['Verhalten', 'Vertrauen', 'Verständnis'],
        sourceLesson: 'Lekcja: Umwelt & Nachhaltigkeit',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_4',
        term: 'sich auseinandersetzen mit (+ Dat.)',
        article: '',
        plural: '',
        partOfSpeech: 'verb',
        verbForms: 'setzte sich auseinander, hat sich auseinandergesetzt',
        translationPl: 'zajmować się dogłębnie, mierzyć się z czymś',
        exampleDe: 'Im Unterricht setzen wir uns intensiv mit dem Thema KI auseinander.',
        examplePl: 'Na lekcji intensywnie zajmujemy się tematem sztucznej inteligencji.',
        cardType: 'vocab',
        grammarNote: 'Czasownik rozdzielnie złożony + zwrotny + rekcja mit + Dativ.',
        quizSentence: 'Im Unterricht setzen wir uns intensiv ___ dem Thema KI auseinander.',
        quizAnswer: 'mit',
        quizDistractors: ['für', 'über', 'auf'],
        sourceLesson: 'Lekcja: Medien & Technik',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_5',
        term: 'die Nachhaltigkeit',
        article: 'die',
        plural: '',
        partOfSpeech: 'noun',
        verbForms: '',
        translationPl: 'zrównoważony rozwój, trwałość',
        exampleDe: 'Nachhaltigkeit spielt bei modernen Unternehmen eine zentrale Rolle.',
        examplePl: 'Zrównoważony rozwój odgrywa kluczową rolę w nowoczesnych firmach.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: '___ spielt bei modernen Unternehmen eine zentrale Rolle.',
        quizAnswer: 'Nachhaltigkeit',
        quizDistractors: ['Notwendigkeit', 'Möglichkeit', 'Gerechtigkeit'],
        sourceLesson: 'Lekcja: Umwelt & Nachhaltigkeit',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_6',
        term: 'verzichten auf (+ Akk.)',
        article: '',
        plural: '',
        partOfSpeech: 'verb',
        verbForms: 'verzichtete, hat verzichtet',
        translationPl: 'rezygnować z czegoś',
        exampleDe: 'Viele Menschen möchten im Alltag nicht auf ihr Auto verzichten.',
        examplePl: 'Wielu ludzi nie chce na co dzień rezygnować ze swojego samochodu.',
        cardType: 'vocab',
        grammarNote: 'Rekcja: verzichten auf + Akkusativ.',
        quizSentence: 'Viele Menschen möchten im Alltag nicht ___ ihr Auto verzichten.',
        quizAnswer: 'auf',
        quizDistractors: ['von', 'mit', 'an'],
        sourceLesson: 'Lekcja: Umwelt & Nachhaltigkeit',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_7',
        term: 'obwohl vs. trotzdem',
        article: '',
        plural: '',
        partOfSpeech: 'grammar',
        verbForms: 'obwohl (szyk końcowy) / trotzdem (inwersja)',
        translationPl: 'chociaż vs. mimo to (zdania przyzwalające)',
        exampleDe: 'Obwohl es stark regnete, ging er laufen. / Es regnete stark, trotzdem ging er laufen.',
        examplePl: 'Chociaż mocno padało, poszedł biegać. / Mocno padało, mimo to poszedł biegać.',
        cardType: 'grammar',
        grammarNote: 'Po „obwohl” czasownik odmieniony stoi na końcu zdania. Po „trotzdem” czasownik stoi od razu na 2. miejscu (inwersja).',
        quizSentence: '___ die Prüfung sehr schwer war, hat er sie mit Bravour bestanden.',
        quizAnswer: 'Obwohl',
        quizDistractors: ['Trotzdem', 'Deshalb', 'Außerdem'],
        sourceLesson: 'Lekcja: Grammatik',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_8',
        term: 'der Vorteil / der Nachteil',
        article: 'der',
        plural: 'die Vorteile / die Nachteile',
        partOfSpeech: 'noun',
        verbForms: '',
        translationPl: 'zaleta / wada',
        exampleDe: 'Ein wesentlicher Vorteil des Online-Lernens ist die zeitliche Flexibilität.',
        examplePl: 'Istotną zaletą nauki online jest elastyczność czasowa.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Ein wesentlicher ___ des Online-Lernens ist die zeitliche Flexibilität.',
        quizAnswer: 'Vorteil',
        quizDistractors: ['Vorwurf', 'Vorschlag', 'Vorbild'],
        sourceLesson: 'Lekcja: Erörterung & Argumentation',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_9',
        term: 'je ..., desto ...',
        article: '',
        plural: '',
        partOfSpeech: 'grammar',
        verbForms: 'je + Komparativ (... Verb), desto + Komparativ + Verb',
        translationPl: 'im ..., tym ... (stopień wyższy)',
        exampleDe: 'Je mehr man auf Deutsch liest, desto sicherer wird der Wortschatz.',
        examplePl: 'Im więcej czyta się po niemiecku, tym pewniejsze staje się słownictwo.',
        cardType: 'grammar',
        grammarNote: 'W części z „je” czasownik idzie na koniec; w części z „desto” czasownik stoi zaraz po stopniu wyższym.',
        quizSentence: 'Je früher wir anfangen, ___ entspannter sind wir vor dem Abitur.',
        quizAnswer: 'desto',
        quizDistractors: ['dass', 'als', 'wie'],
        sourceLesson: 'Lekcja: Grammatik',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_10',
        term: 'überzeugend',
        article: '',
        plural: '',
        partOfSpeech: 'adj',
        verbForms: '',
        translationPl: 'przekonujący',
        exampleDe: 'Sie hat in der Diskussion sehr überzeugende Argumente genannt.',
        examplePl: 'W dyskusji podała bardzo przekonujące argumenty.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Sie hat in der Diskussion sehr ___ Argumente genannt.',
        quizAnswer: 'überzeugende',
        quizDistractors: ['überraschte', 'übertriebene', 'überforderte'],
        sourceLesson: 'Lekcja: Erörterung & Argumentation',
        isNew: true,
        box: 1,
        lapses: 0,
        nextReviewDate: '2026-12-01'
      },
      {
        id: 'demo_11',
        term: 'die Herausforderung',
        article: 'die',
        plural: 'die Herausforderungen',
        partOfSpeech: 'noun',
        verbForms: 'sich einer Herausforderung stellen',
        translationPl: 'wyzwanie',
        exampleDe: 'Das Studium im Ausland ist eine spannende Herausforderung.',
        examplePl: 'Studia za granicą to ekscytujące wyzwanie.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Das Studium im Ausland ist eine spannende ___.',
        quizAnswer: 'Herausforderung',
        quizDistractors: ['Veranstaltung', 'Voraussetzung', 'Vereinbarung'],
        sourceLesson: 'Powtórka: Studium & Zukunft',
        isNew: false,
        box: 2,
        lapses: 0,
        nextReviewDate: '2026-11-30'
      },
      {
        id: 'demo_12',
        term: 'beitragen zu (+ Dat.)',
        article: '',
        plural: '',
        partOfSpeech: 'verb',
        verbForms: 'trug bei, hat beigetragen',
        translationPl: 'przyczyniać się do czegoś',
        exampleDe: 'Regelmäßiges Training trägt deutlich zur Gesundheit bei.',
        examplePl: 'Regularny trening wyraźnie przyczynia się do zdrowia.',
        cardType: 'vocab',
        grammarNote: 'Rekcja: beitragen zu + Dativ (rozdzielnie złożony).',
        quizSentence: 'Regelmäßiges Training trägt deutlich ___ Gesundheit bei.',
        quizAnswer: 'zur',
        quizDistractors: ['für die', 'auf die', 'mit der'],
        sourceLesson: 'Powtórka: Gesundheit & Alltag',
        isNew: false,
        box: 2,
        lapses: 1,
        nextReviewDate: '2026-11-30'
      },
      {
        id: 'demo_13',
        term: 'das Vorurteil',
        article: 'das',
        plural: 'die Vorurteile',
        partOfSpeech: 'noun',
        verbForms: 'Vorurteile abbauen',
        translationPl: 'uprzedzenie, stereotyp',
        exampleDe: 'Schüleraustausche helfen dabei, Vorurteile abzubauen.',
        examplePl: 'Wymiany uczniowskie pomagają przełamywać uprzedzenia.',
        cardType: 'vocab',
        grammarNote: '',
        quizSentence: 'Schüleraustausche helfen dabei, ___ abzubauen.',
        quizAnswer: 'Vorurteile',
        quizDistractors: ['Vorteile', 'Urteile', 'Bauteile'],
        sourceLesson: 'Powtórka: Gesellschaft',
        isNew: false,
        box: 3,
        lapses: 0,
        nextReviewDate: '2026-11-30'
      },
      {
        id: 'demo_14',
        term: 'in Betracht ziehen',
        article: '',
        plural: '',
        partOfSpeech: 'phrase',
        verbForms: 'zog in Betracht, hat in Betracht gezogen',
        translationPl: 'brać pod uwagę (Funktionsverbgefüge)',
        exampleDe: 'Nach dem Abitur ziehe ich ein Data-Science-Studium in der Schweiz in Betracht.',
        examplePl: 'Po maturze biorę pod uwagę studia Data Science w Szwajcarii.',
        cardType: 'grammar',
        grammarNote: 'Funktionsverbgefüge (wyrażenie rzeczownikowo-czasownikowe) — bardzo przydatne w rozprawkach i wypowiedziach ustnych.',
        quizSentence: 'Nach dem Abitur ziehe ich ein Studium in der Schweiz in ___.',
        quizAnswer: 'Betracht',
        quizDistractors: ['Besitz', 'Betrieb', 'Bezug'],
        sourceLesson: 'Powtórka: Studium & Zukunft',
        isNew: false,
        box: 2,
        lapses: 0,
        nextReviewDate: '2026-11-30'
      }
    ]
  };

  const DEMO_DRIVE_FILES = [
    {
      fileId: 'demo_pdf_1',
      fileName: 'Niemiecki_skany_Medien_Umwelt.pdf',
      folder: 'Notability/Niemiecki',
      mimeType: 'application/pdf',
      isPdf: true,
      sizeBytes: 3450000,
      tooLarge: false,
      lastUpdated: new Date().toISOString(),
      fileUrl: '',
      processed: true,
      cardsExtracted: 14,
      demoInspection: {
        summary: 'Zeskanowany zestaw kart pracy: media, ekologia oraz ćwiczenia gramatyczne (6 stron).',
        pageCountEstimate: 6,
        sections: [
          {
            id: 'demo_sec_1',
            title: 'Tekst i słownictwo: Medien & Technik',
            pages: 'str. 1–2',
            description: 'Słówka z tekstu o mediach społecznościowych i sztucznej inteligencji.',
            cardIds: ['demo_1', 'demo_2', 'demo_4']
          },
          {
            id: 'demo_sec_2',
            title: 'Tekst i zadania: Umwelt & Nachhaltigkeit',
            pages: 'str. 3–4',
            description: 'Ochrona klimatu, zrównoważony rozwój i czasowniki z rekcją.',
            cardIds: ['demo_3', 'demo_5', 'demo_6']
          },
          {
            id: 'demo_sec_3',
            title: 'Gramatyka i argumentacja (ćw. 1–4)',
            pages: 'str. 5–6',
            description: 'Spójniki obwohl/trotzdem, je... desto..., zalety i wady.',
            cardIds: ['demo_7', 'demo_8', 'demo_9', 'demo_10']
          }
        ]
      }
    }
  ];

  /* ------------------------------------------------------------------------
     Application State
     ------------------------------------------------------------------------ */
  const state = {
    activeTab: 'flashcards',
    apiUrl: '',
    apiPin: '',
    theme: 'dark',
    direction: 'DE_PL', // 'DE_PL' | 'PL_DE'

    session: null,
    stats: null,
    recentFiles: [],
    driveFiles: [],
    notabilityFolderName: 'Notability/Niemiecki',
    isDemo: false,

    // Flashcards deck state
    deck: [],
    deckIndex: 0,
    isFlipped: false,
    isDrillMode: false,
    isCustomDeckMode: false,
    customDeckLabel: '',

    // Full vocabulary browser (Baza) state
    allVocab: [],
    vocabLessons: [],
    vocabSearch: '',
    vocabLessonFilter: '',
    vocabBoxFilter: 'all',

    // Per-session progress tracking
    reviewedMap: {}, // { [cardId]: true (knew) | false (repeat) }
    trickyIds: new Set(),
    showAllCards: false,

    // Edit & Add modal state
    editingCardId: null,
    deleteConfirmArmed: false,
    addCardAutofillQuiz: null,

    // Scanned PDF scope picker modal state
    scopeFile: null,
    scopeSections: [],
    selectedSectionIds: new Set(),
    selectedDriveFileIds: new Set(),

    // Quiz state
    quizCards: [],
    quizIndex: 0,
    quizCorrect: 0,
    quizAnswered: false,

    // Offline review queue
    reviewQueue: [],
    flushTimer: null,
    isBusy: false
  };

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  const dom = {
    toast: $('toast'),
    metaTheme: $('meta-theme-color'),
    navItems: Array.from(document.querySelectorAll('.nav-item')),
    views: {
      flashcards: $('view-flashcards'),
      quiz: $('view-quiz'),
      vocab: $('view-vocab'),
      recap: $('view-recap'),
      settings: $('view-settings')
    },

    // Flashcards
    modeBadge: $('session-mode-badge'),
    lessonTitle: $('session-lesson-title'),
    sessionSourcesBar: $('session-sources-bar'),
    btnOpenMaterialPicker: $('btn-open-material-picker'),
    btnDirection: $('btn-direction-toggle'),
    directionLabel: $('direction-label'),
    drillBanner: $('drill-banner'),
    btnExitDrill: $('btn-exit-drill'),
    fcProgressFill: $('fc-progress-fill'),
    fcProgressText: $('fc-progress-text'),
    fcStage: $('fc-stage'),
    fcWrapper: $('flashcard-wrapper'),
    flashcard: $('flashcard'),
    swipeLeft: $('swipe-indicator-left'),
    swipeRight: $('swipe-indicator-right'),
    fcFrontPills: $('fc-front-pills'),
    fcBoxBadge: $('fc-box-badge'),
    fcFrontTerm: $('fc-front-term'),
    btnTtsFront: $('btn-tts-front'),
    fcBackPills: $('fc-back-pills'),
    btnEditCard: $('btn-edit-card'),
    btnTtsBackTerm: $('btn-tts-back-term'),
    fcBackPrimary: $('fc-back-primary'),
    fcBackSecondary: $('fc-back-secondary'),
    fcFormsBlock: $('fc-forms-block'),
    fcGrammarBox: $('fc-grammar-box'),
    fcGrammarText: $('fc-grammar-text'),
    fcExampleBox: $('fc-example-box'),
    fcExampleDe: $('fc-example-de'),
    fcExamplePl: $('fc-example-pl'),
    btnTtsExample: $('btn-tts-example'),
    fcSourceRow: $('fc-source-row'),
    btnRepeat: $('btn-repeat'),
    btnKnow: $('btn-know'),
    fcComplete: $('fc-complete'),
    fcCompleteTitle: $('fc-complete-title'),
    fcCompleteSub: $('fc-complete-sub'),
    btnLoadMoreCards: $('btn-load-more-cards'),
    btnGotoQuiz: $('btn-goto-quiz'),
    btnGotoRecap: $('btn-goto-recap'),
    btnRestartDeck: $('btn-restart-deck'),
    fcEmpty: $('fc-empty'),
    btnEmptySync: $('btn-empty-sync'),
    btnEmptyDemo: $('btn-empty-demo'),

    // Quiz
    quizScorePill: $('quiz-score-pill'),
    quizProgressFill: $('quiz-progress-fill'),
    quizProgressText: $('quiz-progress-text'),
    quizStage: $('quiz-stage'),
    quizCardPills: $('quiz-card-pills'),
    quizSentence: $('quiz-sentence'),
    quizHintPl: $('quiz-hint-pl'),
    quizOptions: $('quiz-options'),
    quizFeedback: $('quiz-feedback'),
    quizFeedbackBadge: $('quiz-feedback-badge'),
    btnQuizTts: $('btn-quiz-tts'),
    quizFullDe: $('quiz-full-de'),
    quizFullPl: $('quiz-full-pl'),
    btnQuizNext: $('btn-quiz-next'),
    quizComplete: $('quiz-complete'),
    quizCompleteSummary: $('quiz-complete-summary'),
    btnQuizToRecap: $('btn-quiz-to-recap'),
    btnQuizRestart: $('btn-quiz-restart'),
    quizEmpty: $('quiz-empty'),

    // Baza (Vocabulary Browser)
    vocabTotalBadge: $('vocab-total-badge'),
    btnRefreshVocab: $('btn-refresh-vocab'),
    btnOpenAddCard: $('btn-open-add-card'),
    vocabSearchInput: $('vocab-search-input'),
    vocabLessonFilter: $('vocab-lesson-filter'),
    vocabBoxFilters: $('vocab-box-filters'),
    btnStudyFiltered: $('btn-study-filtered'),
    vocabStatus: $('vocab-status'),
    vocabList: $('vocab-list'),
    vocabEmptyMsg: $('vocab-empty-msg'),

    // Recap & Quizlet & SRS Progress
    kpiSessionScore: $('kpi-session-score'),
    kpiSessionDetail: $('kpi-session-detail'),
    kpiStreak: $('kpi-streak'),
    kpiMastered: $('kpi-mastered'),
    kpiQuizScore: $('kpi-quiz-score'),
    kpiQuizDetail: $('kpi-quiz-detail'),
    kpiTrickyCount: $('kpi-tricky-count'),
    srsDueSummary: $('srs-due-summary'),
    srsWeekStrip: $('srs-week-strip'),
    srsBoxesBar: $('srs-boxes-bar'),
    srsBoxesLegend: $('srs-boxes-legend'),
    btnTrickyDrill: $('btn-tricky-drill'),
    trickyList: $('tricky-list'),
    trickyEmptyMsg: $('tricky-empty-msg'),
    btnToggleAllCards: $('btn-toggle-all-cards'),
    allCardsList: $('all-cards-list'),
    quizletCountBadge: $('quizlet-count-badge'),
    btnCopyQuizlet: $('btn-copy-quizlet'),
    btnToggleTsv: $('btn-toggle-tsv-preview'),
    quizletStatus: $('quizlet-status'),
    quizletFallbackWrap: $('quizlet-fallback-wrap'),
    quizletTextarea: $('quizlet-tsv-textarea'),

    // Settings
    inputApiUrl: $('input-api-url'),
    inputApiPin: $('input-api-pin'),
    btnTogglePin: $('btn-toggle-pin'),
    btnSaveSettings: $('btn-save-settings'),
    btnTestConnection: $('btn-test-connection'),
    healthStatus: $('health-status'),
    syncMetaInfo: $('sync-meta-info'),
    btnTriggerSync: $('btn-trigger-sync'),
    btnFetchSession: $('btn-fetch-session'),
    btnFlushQueue: $('btn-flush-queue'),
    syncStatus: $('sync-status'),
    materialPickerSection: $('material-picker-section'),
    driveFolderSubtitle: $('drive-folder-subtitle'),
    btnRefreshDriveFiles: $('btn-refresh-drive-files'),
    multiFileBar: $('multi-file-bar'),
    btnGenerateMultiFiles: $('btn-generate-multi-files'),
    driveFilesStatus: $('drive-files-status'),
    driveFilesList: $('drive-files-list'),
    driveFilesEmptyMsg: $('drive-files-empty-msg'),
    sourcesList: $('sources-list'),
    sourcesEmptyMsg: $('sources-empty-msg'),
    inputPhoto: $('input-notebook-photo'),
    photoPreviewWrap: $('photo-preview-wrap'),
    photoPreviewImg: $('photo-preview-img'),
    photoMetaText: $('photo-meta-text'),
    photoStatus: $('photo-status'),
    themeModeDesc: $('theme-mode-desc'),
    btnThemeToggle: $('btn-theme-toggle'),
    btnLoadDemo: $('btn-load-demo'),

    // Edit modal
    editModal: $('edit-card-modal'),
    btnCloseEditModal: $('btn-close-edit-modal'),
    editCardForm: $('edit-card-form'),
    editSourceInfo: $('edit-source-info'),
    editTerm: $('edit-term'),
    editArticle: $('edit-article'),
    editPos: $('edit-pos'),
    editTranslationPl: $('edit-translation-pl'),
    editPlural: $('edit-plural'),
    editVerbForms: $('edit-verb-forms'),
    editExampleDe: $('edit-example-de'),
    editExamplePl: $('edit-example-pl'),
    editGrammarNote: $('edit-grammar-note'),
    editQuizSentence: $('edit-quiz-sentence'),
    editQuizAnswer: $('edit-quiz-answer'),
    editModalStatus: $('edit-modal-status'),
    btnDeleteCard: $('btn-delete-card'),
    btnCancelEdit: $('btn-cancel-edit'),
    btnSaveEdit: $('btn-save-edit'),

    // Scanned PDF Scope Picker modal
    pdfScopeModal: $('pdf-scope-modal'),
    scopeModalTitle: $('scope-modal-title'),
    btnCloseScopeModal: $('btn-close-scope-modal'),
    scopeFileBanner: $('scope-file-banner'),
    btnInspectPdf: $('btn-inspect-pdf'),
    scopeModalStatus: $('scope-modal-status'),
    scopeSectionsWrap: $('scope-sections-wrap'),
    scopeSummaryText: $('scope-summary-text'),
    btnToggleAllSections: $('btn-toggle-all-sections'),
    scopeSectionsList: $('scope-sections-list'),
    inputCustomScope: $('input-custom-scope'),
    checkboxIncludeReview: $('checkbox-include-review'),
    btnCancelScope: $('btn-cancel-scope'),
    btnGenerateScope: $('btn-generate-scope'),

    // Add Custom Card (+ AI Autofill) modal
    addModal: $('add-card-modal'),
    btnCloseAddModal: $('btn-close-add-modal'),
    addCardForm: $('add-card-form'),
    addTerm: $('add-term'),
    btnAiAutofill: $('btn-ai-autofill'),
    addTranslationPl: $('add-translation-pl'),
    addArticle: $('add-article'),
    addPos: $('add-pos'),
    addPlural: $('add-plural'),
    addVerbForms: $('add-verb-forms'),
    addExampleDe: $('add-example-de'),
    addExamplePl: $('add-example-pl'),
    addGrammarNote: $('add-grammar-note'),
    addSourceLesson: $('add-source-lesson'),
    addToTodaySession: $('add-to-today-session'),
    addModalStatus: $('add-modal-status'),
    btnCancelAdd: $('btn-cancel-add'),
    btnSaveAdd: $('btn-save-add')
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  let toastTimeout = null;

  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.classList.add('is-visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2600);
  }

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function shuffleArray(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function formatDateTime(iso) {
    if (!iso) return 'brak danych';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString('pl-PL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  }

  function getPosLabel(pos) {
    switch (pos) {
      case 'noun': return 'Rzeczownik';
      case 'verb': return 'Czasownik';
      case 'adj': return 'Przymiotnik';
      case 'phrase': return 'Zwrot';
      case 'grammar': return 'Gramatyka';
      default: return 'Słówko';
    }
  }

  /**
   * Renders German term into container, coloring leading der/die/das safely via DOM nodes.
   */
  function renderStyledGermanTerm(container, term, article) {
    container.textContent = '';
    const text = String(term || '').trim();
    if (!text) return;

    const match = text.match(/^(der|die|das)\s+(.+)$/i);
    const detectedArt = match ? match[1].toLowerCase() : (article || '').toLowerCase();

    if (match && (detectedArt === 'der' || detectedArt === 'die' || detectedArt === 'das')) {
      const artSpan = document.createElement('span');
      artSpan.className = `art-${detectedArt}`;
      artSpan.textContent = `${match[1]} `;
      container.appendChild(artSpan);
      container.appendChild(document.createTextNode(match[2]));
    } else {
      container.textContent = text;
    }
  }

  function renderPills(container, card) {
    container.textContent = '';
    if (!card) return;

    const statusPill = document.createElement('span');
    statusPill.className = card.isNew ? 'meta-pill meta-pill-new' : 'meta-pill meta-pill-review';
    statusPill.textContent = card.isNew ? 'Nowe' : 'Powtórka';
    container.appendChild(statusPill);

    if (card.cardType === 'grammar') {
      const gPill = document.createElement('span');
      gPill.className = 'meta-pill meta-pill-grammar';
      gPill.textContent = 'Gramatyka';
      container.appendChild(gPill);
    }

    if (card.partOfSpeech && card.partOfSpeech !== 'grammar') {
      const posPill = document.createElement('span');
      posPill.className = 'meta-pill';
      posPill.textContent = getPosLabel(card.partOfSpeech);
      container.appendChild(posPill);
    }
  }

  /* ------------------------------------------------------------------------
     German TTS (1-tap only — NEVER auto-plays!)
     ------------------------------------------------------------------------ */
  function speakGerman(text) {
    const clean = String(text || '').replace(/\(\+[^)]+\)/g, '').trim();
    if (!clean) return;

    if (!('speechSynthesis' in window)) {
      showToast('Przeglądarka nie obsługuje syntezatora mowy.');
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'de-DE';
      utter.rate = 0.95;

      const voices = window.speechSynthesis.getVoices() || [];
      const deVoice =
        voices.find((v) => v.lang === 'de-DE') ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de'));
      if (deVoice) {
        utter.voice = deVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch {
      showToast('Nie udało się odtworzyć wymowy.');
    }
  }

  /* ------------------------------------------------------------------------
     CORS-Safe Google Apps Script API Client
     ------------------------------------------------------------------------ */
  function isApiConfigured() {
    return Boolean(state.apiUrl && state.apiUrl.trim().startsWith('http'));
  }

  async function apiGet(action) {
    if (!isApiConfigured()) {
      throw new Error('Brak zapisanego adresu Web App URL w zakładce Sync.');
    }
    const url = new URL(state.apiUrl.trim());
    url.searchParams.set('action', action);
    if (state.apiPin) {
      url.searchParams.set('pin', state.apiPin);
    }

    const res = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow'
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Serwer zwrócił niepoprawną odpowiedź (sprawdź wdrożenie Apps Script i uprawnienia „Anyone”).');
    }
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Nieznany błąd API.');
    }
    return data;
  }

  async function apiPost(action, payload) {
    if (!isApiConfigured()) {
      throw new Error('Brak zapisanego adresu Web App URL w zakładce Sync.');
    }
    const res = await fetch(state.apiUrl.trim(), {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action,
        pin: state.apiPin || '',
        payload: payload || {}
      })
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Serwer zwrócił niepoprawną odpowiedź JSON.');
    }
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Błąd zapisu na serwerze.');
    }
    return data;
  }

  /* ------------------------------------------------------------------------
     Theme & Direction
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE_KEYS.THEME, state.theme);

    if (dom.metaTheme) {
      dom.metaTheme.setAttribute('content', state.theme === 'light' ? '#F3F5F9' : '#0B0E14');
    }
    if (dom.themeModeDesc && dom.btnThemeToggle) {
      if (state.theme === 'dark') {
        dom.themeModeDesc.textContent = 'Tryb ciemny (domyślny)';
        dom.btnThemeToggle.textContent = 'Przełącz na jasny';
      } else {
        dom.themeModeDesc.textContent = 'Tryb jasny (wysoki kontrast na dzień)';
        dom.btnThemeToggle.textContent = 'Przełącz na ciemny';
      }
    }
  }

  function applyDirection(dir) {
    state.direction = dir === 'PL_DE' ? 'PL_DE' : 'DE_PL';
    localStorage.setItem(STORAGE_KEYS.DIRECTION, state.direction);
    dom.directionLabel.textContent = state.direction === 'DE_PL' ? 'DE → PL' : 'PL → DE';
    renderFlashcard();
  }

  /* ------------------------------------------------------------------------
     Session Loading & Local Progress Persistence
     ------------------------------------------------------------------------ */
  function saveLocalProgress() {
    if (!state.session) return;
    safeWriteJSON(STORAGE_KEYS.PROGRESS, {
      sessionKey: `${state.session.date}_${state.session.mode}_${state.session.lessonTitle}`,
      reviewedMap: state.reviewedMap,
      trickyIds: Array.from(state.trickyIds)
    });
  }

  function restoreLocalProgress(session) {
    const saved = safeReadJSON(STORAGE_KEYS.PROGRESS, null);
    const key = `${session.date}_${session.mode}_${session.lessonTitle}`;
    if (saved && saved.sessionKey === key) {
      state.reviewedMap = saved.reviewedMap || {};
      state.trickyIds = new Set(Array.isArray(saved.trickyIds) ? saved.trickyIds : []);
    } else {
      state.reviewedMap = {};
      state.trickyIds = new Set();
    }
  }

  function applySessionData(session, stats, isDemo, recentFiles, options) {
    const opts = options || {};
    state.session = session || { date: '', mode: 'empty', lessonTitle: 'Brak sesji', sources: [], cards: [] };
    state.stats = stats || state.stats || { totalVocab: 0, masteredCount: 0, streakDays: 0, lastSyncAt: '' };
    state.isDemo = Boolean(isDemo);

    if (Array.isArray(recentFiles)) {
      state.recentFiles = recentFiles;
    } else if (state.isDemo) {
      state.recentFiles = Array.isArray(state.session.sources) ? state.session.sources.slice() : [];
    }

    if (!opts.preservePosition) {
      state.isDrillMode = false;
      state.isCustomDeckMode = false;
      state.customDeckLabel = '';
      restoreLocalProgress(state.session);
      state.deck = Array.isArray(state.session.cards) ? state.session.cards.slice() : [];
      state.deckIndex = 0;
      state.isFlipped = false;
    } else {
      const cardsById = new Map((state.session.cards || []).map((c) => [c.id, c]));
      state.deck = state.deck
        .map((c) => cardsById.get(c.id))
        .filter(Boolean);
      if (state.deckIndex >= state.deck.length && state.deck.length > 0) {
        state.deckIndex = state.deck.length - 1;
      }
    }

    if (!state.isDemo) {
      safeWriteJSON(STORAGE_KEYS.SESSION_CACHE, state.session);
      safeWriteJSON(STORAGE_KEYS.STATS_CACHE, state.stats);
      safeWriteJSON(STORAGE_KEYS.SOURCES_CACHE, state.recentFiles);
    }

    if (!opts.skipQuizReset) {
      initQuiz();
    } else {
      const cardsById = new Map((state.session.cards || []).map((c) => [c.id, c]));
      state.quizCards = state.quizCards.map((c) => cardsById.get(c.id)).filter(Boolean);
      if (state.quizIndex > state.quizCards.length) {
        state.quizIndex = state.quizCards.length;
      }
      renderQuiz();
    }
    renderAll();
  }

  function loadDemoSession() {
    const clonedSession = JSON.parse(JSON.stringify(DEMO_SESSION));
    const clonedStats = JSON.parse(JSON.stringify(DEMO_STATS));
    state.driveFiles = JSON.parse(JSON.stringify(DEMO_DRIVE_FILES));
    state.allVocab = JSON.parse(JSON.stringify(DEMO_SESSION.cards));
    state.vocabLessons = Array.from(new Set(state.allVocab.map((c) => c.sourceLesson).filter(Boolean)));
    applySessionData(clonedSession, clonedStats, true, clonedSession.sources);
    showToast('Załadowano Tryb Demo (14 kart).');
  }

  /* ------------------------------------------------------------------------
     Offline Review Queue & Sync
     ------------------------------------------------------------------------ */
  function loadReviewQueue() {
    const saved = safeReadJSON(STORAGE_KEYS.REVIEW_QUEUE, []);
    state.reviewQueue = Array.isArray(saved) ? saved : [];
    updateQueueButton();
  }

  function saveReviewQueue() {
    safeWriteJSON(STORAGE_KEYS.REVIEW_QUEUE, state.reviewQueue);
    updateQueueButton();
  }

  function updateQueueButton() {
    const count = state.reviewQueue.length;
    if (count > 0) {
      dom.btnFlushQueue.classList.remove('is-hidden');
      dom.btnFlushQueue.textContent = `Wyślij zapisane odpowiedzi offline (${count})`;
    } else {
      dom.btnFlushQueue.classList.add('is-hidden');
    }
  }

  function queueReviewResult(cardId, knew) {
    if (state.isDemo || !isApiConfigured()) {
      return;
    }
    // Keep latest verdict per cardId in queue
    const existingIdx = state.reviewQueue.findIndex((item) => item.id === cardId);
    if (existingIdx >= 0) {
      state.reviewQueue[existingIdx].knew = Boolean(knew);
    } else {
      state.reviewQueue.push({ id: cardId, knew: Boolean(knew) });
    }
    saveReviewQueue();

    clearTimeout(state.flushTimer);
    state.flushTimer = setTimeout(() => {
      flushReviewQueue(true);
    }, 900);
  }

  async function flushReviewQueue(silent) {
    if (state.isDemo || !isApiConfigured() || state.reviewQueue.length === 0) {
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (!silent) showToast('Brak internetu — odpowiedzi czekają w kolejce offline.');
      return;
    }

    const batch = state.reviewQueue.slice();
    try {
      const res = await apiPost('submitReview', { results: batch });
      // Remove only the items we sent (in case user swiped more while in-flight)
      const sentIds = new Set(batch.map((b) => b.id));
      state.reviewQueue = state.reviewQueue.filter((item) => !sentIds.has(item.id));
      saveReviewQueue();

      if (res.stats) {
        state.stats = res.stats;
        safeWriteJSON(STORAGE_KEYS.STATS_CACHE, state.stats);
        renderRecap();
        renderSettingsMeta();
      }
      if (!silent) {
        showToast(`Zapisano ${batch.length} odpowiedzi w Google Sheets.`);
      }
    } catch (err) {
      if (!silent) {
        showToast(`Kolejka offline: ${err.message}`);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Tab Navigation
     ------------------------------------------------------------------------ */
  function switchTab(tabName) {
    if (!dom.views[tabName]) return;
    state.activeTab = tabName;

    Object.entries(dom.views).forEach(([key, section]) => {
      section.classList.toggle('is-active', key === tabName);
    });

    dom.navItems.forEach((btn) => {
      const isCurrent = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (tabName === 'vocab') {
      renderVocabBrowser();
      if (isApiConfigured() && !state.isDemo && state.allVocab.length === 0) {
        fetchVocabulary(true);
      }
    } else if (tabName === 'recap') {
      renderRecap();
    } else if (tabName === 'settings') {
      renderSettingsMeta();
      if (isApiConfigured() && state.driveFiles.length === 0) {
        fetchDriveFiles(true);
      }
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ------------------------------------------------------------------------
     Flashcards Rendering & Interactions
     ------------------------------------------------------------------------ */
  function getCurrentCard() {
    if (!state.deck || state.deckIndex < 0 || state.deckIndex >= state.deck.length) {
      return null;
    }
    return state.deck[state.deckIndex];
  }

  function renderSessionSources() {
    const bar = dom.sessionSourcesBar;
    if (!bar) return;
    bar.textContent = '';

    const sources = (state.session && Array.isArray(state.session.sources)) ? state.session.sources : [];
    if (sources.length === 0) {
      bar.classList.add('is-hidden');
      return;
    }

    sources.slice(0, 3).forEach((src) => {
      const isPdf = String(src.mimeType || '').includes('pdf') || String(src.fileName || '').toLowerCase().endsWith('.pdf');
      const label = (isPdf ? '📄 ' : '🖼️ ') + (src.fileName || src.lessonTitle || 'Źródło');

      if (src.fileUrl) {
        const link = document.createElement('a');
        link.className = 'source-chip';
        link.href = src.fileUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = `${label} ↗`;
        link.title = `Otwórz oryginał na Google Drive (${src.folder || 'Drive'})`;
        bar.appendChild(link);
      } else {
        const chip = document.createElement('span');
        chip.className = 'source-chip source-chip-static';
        chip.textContent = label;
        bar.appendChild(chip);
      }
    });

    bar.classList.remove('is-hidden');
  }

  function renderSessionHeader() {
    const s = state.session;
    if (!s) return;

    dom.lessonTitle.textContent = state.isCustomDeckMode
      ? (state.customDeckLabel || 'Powtórka z bazy słówek')
      : (s.lessonTitle || 'Dzisiejsza lekcja niemieckiego');
    renderSessionSources();

    dom.modeBadge.className = 'badge';
    if (state.isDrillMode) {
      dom.modeBadge.classList.add('badge-warning');
      dom.modeBadge.textContent = 'Powtórka trudnych';
    } else if (state.isCustomDeckMode) {
      dom.modeBadge.classList.add('badge-primary');
      dom.modeBadge.textContent = 'Powtórka z bazy';
    } else if (state.isDemo || s.mode === 'demo') {
      dom.modeBadge.classList.add('badge-demo');
      dom.modeBadge.textContent = 'Tryb Demo';
    } else if (s.mode === 'lesson_plus_review') {
      dom.modeBadge.classList.add('badge-primary');
      dom.modeBadge.textContent = 'Nowa lekcja + Powtórka';
    } else if (s.mode === 'review_only') {
      dom.modeBadge.classList.add('badge-success');
      dom.modeBadge.textContent = 'Powtórka dnia';
    } else {
      dom.modeBadge.classList.add('badge-demo');
      dom.modeBadge.textContent = 'Brak lekcji';
    }

    const showBanner = state.isDrillMode || state.isCustomDeckMode;
    dom.drillBanner.classList.toggle('is-hidden', !showBanner);
    const bannerSpan = dom.drillBanner.querySelector('span');
    if (bannerSpan) {
      bannerSpan.textContent = state.isCustomDeckMode
        ? `Powtórka z bazy (${state.deck.length} kart)`
        : 'Szybka powtórka trudnych słówek';
    }

    const total = state.deck.length;
    const current = Math.min(state.deckIndex, total);
    const pct = total > 0 ? Math.round((current / total) * 100) : 0;
    dom.fcProgressFill.style.width = `${pct}%`;
    dom.fcProgressText.textContent = `${Math.min(current + (current < total ? 1 : 0), total)} / ${total}`;
  }

  function renderFlashcard() {
    renderSessionHeader();

    const total = state.deck.length;
    if (total === 0) {
      dom.fcStage.classList.add('is-hidden');
      dom.fcComplete.classList.add('is-hidden');
      dom.fcEmpty.classList.remove('is-hidden');
      return;
    }

    dom.fcEmpty.classList.add('is-hidden');

    if (state.deckIndex >= total) {
      dom.fcStage.classList.add('is-hidden');
      dom.fcComplete.classList.remove('is-hidden');

      const knownCount = state.deck.filter((c) => state.reviewedMap[c.id] === true).length;
      const trickyCount = state.trickyIds.size;
      dom.fcCompleteTitle.textContent = state.isDrillMode
        ? 'Szybka powtórka trudnych ukończona!'
        : (state.isCustomDeckMode
          ? `Powtórka z bazy ukończona!`
          : 'Seria fiszek ukończona!');
      dom.fcCompleteSub.textContent = `Opanowane w tej talii: ${knownCount} z ${total}. Trudne słówka do 5-min podsumowania: ${trickyCount}.`;
      if (dom.btnLoadMoreCards) {
        const hideMore = state.isDrillMode || state.isCustomDeckMode;
        dom.btnLoadMoreCards.classList.toggle('is-hidden', hideMore);
      }
      return;
    }

    dom.fcComplete.classList.add('is-hidden');
    dom.fcStage.classList.remove('is-hidden');

    const card = getCurrentCard();
    if (!card) return;

    dom.flashcard.classList.toggle('is-flipped', state.isFlipped);
    dom.flashcard.setAttribute('aria-pressed', String(state.isFlipped));

    renderPills(dom.fcFrontPills, card);
    renderPills(dom.fcBackPills, card);
    dom.fcBoxBadge.textContent = `Box ${card.box || 1}`;

    if (state.direction === 'DE_PL') {
      renderStyledGermanTerm(dom.fcFrontTerm, card.term, card.article);
      dom.btnTtsFront.classList.remove('is-hidden');

      dom.fcBackPrimary.textContent = card.translationPl || '';
      renderStyledGermanTerm(dom.fcBackSecondary, card.term, card.article);
    } else {
      dom.fcFrontTerm.textContent = card.translationPl || '';
      dom.btnTtsFront.classList.add('is-hidden');

      renderStyledGermanTerm(dom.fcBackPrimary, card.term, card.article);
      dom.fcBackSecondary.textContent = card.translationPl || '';
    }

    // Plural & verb forms / Rekcja
    dom.fcFormsBlock.textContent = '';
    const formEntries = [];
    if (card.plural) {
      formEntries.push({ label: 'Liczba mnoga:', value: card.plural });
    }
    if (card.verbForms) {
      formEntries.push({ label: 'Formy / Rekcja:', value: card.verbForms });
    }
    if (formEntries.length > 0) {
      formEntries.forEach((entry) => {
        const chip = document.createElement('div');
        chip.className = 'detail-chip';
        const strong = document.createElement('strong');
        strong.textContent = entry.label;
        chip.appendChild(strong);
        chip.appendChild(document.createTextNode(entry.value));
        dom.fcFormsBlock.appendChild(chip);
      });
      dom.fcFormsBlock.classList.remove('is-hidden');
    } else {
      dom.fcFormsBlock.classList.add('is-hidden');
    }

    // Grammar note
    if (card.grammarNote) {
      dom.fcGrammarText.textContent = card.grammarNote;
      dom.fcGrammarBox.classList.remove('is-hidden');
    } else {
      dom.fcGrammarBox.classList.add('is-hidden');
    }

    // Example sentence
    if (card.exampleDe || card.examplePl) {
      dom.fcExampleDe.textContent = card.exampleDe || '';
      dom.fcExamplePl.textContent = card.examplePl || '';
      dom.fcExampleBox.classList.remove('is-hidden');
    } else {
      dom.fcExampleBox.classList.add('is-hidden');
    }

    renderCardSource(card);
  }

  function renderCardSource(card) {
    const row = dom.fcSourceRow;
    if (!row) return;
    row.textContent = '';

    const sourceLabel = card.sourceFileName || card.sourceLesson || '';
    if (!sourceLabel && !card.sourceFileUrl) {
      row.classList.add('is-hidden');
      return;
    }

    const textSpan = document.createElement('span');
    textSpan.textContent = `Źródło: ${sourceLabel || 'Plik na Drive'}`;
    row.appendChild(textSpan);

    if (card.sourceFileUrl) {
      const link = document.createElement('a');
      link.className = 'card-source-link';
      link.href = card.sourceFileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Otwórz PDF / zdjęcie ↗';
      link.addEventListener('click', (e) => e.stopPropagation());
      row.appendChild(link);
    }

    row.classList.remove('is-hidden');
  }

  function flipCard() {
    if (!getCurrentCard()) return;
    state.isFlipped = !state.isFlipped;
    dom.flashcard.classList.toggle('is-flipped', state.isFlipped);
    dom.flashcard.setAttribute('aria-pressed', String(state.isFlipped));
  }

  function submitFlashcardVerdict(knew) {
    const card = getCurrentCard();
    if (!card || state.isBusy) return;
    state.isBusy = true;

    state.reviewedMap[card.id] = Boolean(knew);
    if (!knew) {
      state.trickyIds.add(card.id);
    } else if (state.isDrillMode) {
      state.trickyIds.delete(card.id);
    }
    saveLocalProgress();
    queueReviewResult(card.id, knew);

    dom.flashcard.classList.add(knew ? 'fly-right' : 'fly-left');

    setTimeout(() => {
      dom.flashcard.classList.remove('fly-right', 'fly-left', 'is-flipped');
      dom.flashcard.style.transform = '';
      dom.swipeLeft.style.opacity = '0';
      dom.swipeRight.style.opacity = '0';

      state.deckIndex += 1;
      state.isFlipped = false;
      state.isBusy = false;
      renderFlashcard();
      renderRecap();
    }, 210);
  }

  /* Smooth Touch Swipe Support on Flashcard */
  function bindFlashcardSwipe() {
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let isDragging = false;
    let isHorizontal = false;

    dom.fcWrapper.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || state.isBusy) return;
      if (e.target.closest('button') || e.target.closest('a')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dx = 0;
      isDragging = true;
      isHorizontal = false;
    }, { passive: true });

    dom.fcWrapper.addEventListener('touchmove', (e) => {
      if (!isDragging || e.touches.length !== 1) return;
      const curX = e.touches[0].clientX;
      const curY = e.touches[0].clientY;
      dx = curX - startX;
      const dy = curY - startY;

      if (!isHorizontal) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
          isHorizontal = true;
          dom.flashcard.classList.add('is-dragging');
        } else if (Math.abs(dy) > 12) {
          isDragging = false;
          return;
        }
      }

      if (isHorizontal) {
        const rotate = dx * 0.04;
        const baseFlip = state.isFlipped ? 'rotateY(180deg) ' : '';
        dom.flashcard.style.transform = `translateX(${dx}px) rotate(${rotate}deg) ${baseFlip}`;

        const ratio = Math.min(Math.abs(dx) / 90, 1);
        dom.swipeRight.style.opacity = dx > 10 ? String(ratio) : '0';
        dom.swipeLeft.style.opacity = dx < -10 ? String(ratio) : '0';
      }
    }, { passive: true });

    dom.fcWrapper.addEventListener('touchend', () => {
      if (!isDragging) return;
      isDragging = false;
      dom.flashcard.classList.remove('is-dragging');

      if (!isHorizontal) return;

      const threshold = 85;
      if (dx > threshold) {
        submitFlashcardVerdict(true);
      } else if (dx < -threshold) {
        submitFlashcardVerdict(false);
      } else {
        dom.flashcard.style.transform = '';
        dom.swipeLeft.style.opacity = '0';
        dom.swipeRight.style.opacity = '0';
      }
    });
  }

  /* ------------------------------------------------------------------------
     Quiz (Context) Engine
     ------------------------------------------------------------------------ */
  function initQuiz(customCards) {
    const cards = Array.isArray(customCards)
      ? customCards
      : (state.isCustomDeckMode && Array.isArray(state.deck)
        ? state.deck
        : ((state.session && Array.isArray(state.session.cards)) ? state.session.cards : []));
    state.quizCards = shuffleArray(
      cards.filter((c) =>
        c &&
        c.quizSentence &&
        c.quizAnswer &&
        Array.isArray(c.quizDistractors) &&
        c.quizDistractors.length >= 1
      )
    );
    state.quizIndex = 0;
    state.quizCorrect = 0;
    state.quizAnswered = false;
    renderQuiz();
  }

  function renderQuizSentence(container, sentence, filledAnswer) {
    container.textContent = '';
    const parts = String(sentence || '').split('___');
    parts.forEach((part, idx) => {
      container.appendChild(document.createTextNode(part));
      if (idx < parts.length - 1) {
        const blank = document.createElement('span');
        blank.className = 'quiz-blank';
        blank.textContent = filledAnswer || '___';
        container.appendChild(blank);
      }
    });
  }

  function renderQuiz() {
    const total = state.quizCards.length;
    dom.quizScorePill.textContent = `${state.quizCorrect} / ${total}`;

    if (total === 0) {
      dom.quizStage.classList.add('is-hidden');
      dom.quizComplete.classList.add('is-hidden');
      dom.quizEmpty.classList.remove('is-hidden');
      dom.quizProgressFill.style.width = '0%';
      dom.quizProgressText.textContent = '0 / 0';
      return;
    }

    dom.quizEmpty.classList.add('is-hidden');

    if (state.quizIndex >= total) {
      dom.quizStage.classList.add('is-hidden');
      dom.quizComplete.classList.remove('is-hidden');
      dom.quizProgressFill.style.width = '100%';
      dom.quizProgressText.textContent = `${total} / ${total}`;
      const pct = Math.round((state.quizCorrect / total) * 100);
      dom.quizCompleteSummary.textContent = `Twój wynik: ${state.quizCorrect} z ${total} (${pct}%). Pomylone słówka trafiły automatycznie do 5-minutowego podsumowania.`;
      return;
    }

    dom.quizComplete.classList.add('is-hidden');
    dom.quizStage.classList.remove('is-hidden');

    const card = state.quizCards[state.quizIndex];
    const pct = Math.round((state.quizIndex / total) * 100);
    dom.quizProgressFill.style.width = `${pct}%`;
    dom.quizProgressText.textContent = `${state.quizIndex + 1} / ${total}`;

    renderPills(dom.quizCardPills, card);
    renderQuizSentence(dom.quizSentence, card.quizSentence, null);
    dom.quizHintPl.textContent = card.translationPl ? `Podpowiedź: ${card.translationPl}` : '';
    dom.quizHintPl.classList.add('is-hidden');

    // Build 4 unique shuffled options
    const rawOptions = [card.quizAnswer, ...(card.quizDistractors || [])]
      .map((s) => String(s || '').trim())
      .filter(Boolean);
    const uniqueOptions = Array.from(new Set(rawOptions)).slice(0, 4);
    const options = shuffleArray(uniqueOptions);

    dom.quizOptions.textContent = '';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option-btn';
      btn.textContent = opt;
      btn.dataset.option = opt;
      btn.addEventListener('click', () => handleQuizAnswer(btn, opt, card));
      dom.quizOptions.appendChild(btn);
    });

    dom.quizFeedback.classList.add('is-hidden');
    state.quizAnswered = false;
  }

  function handleQuizAnswer(clickedBtn, chosen, card) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;

    const isCorrect = chosen.trim().toLowerCase() === String(card.quizAnswer).trim().toLowerCase();
    const allBtns = Array.from(dom.quizOptions.querySelectorAll('.quiz-option-btn'));

    allBtns.forEach((btn) => {
      btn.disabled = true;
      const val = (btn.dataset.option || '').trim().toLowerCase();
      if (val === String(card.quizAnswer).trim().toLowerCase()) {
        btn.classList.add('is-correct');
      } else if (btn === clickedBtn && !isCorrect) {
        btn.classList.add('is-wrong');
      }
    });

    renderQuizSentence(dom.quizSentence, card.quizSentence, card.quizAnswer);

    if (isCorrect) {
      state.quizCorrect += 1;
      dom.quizFeedbackBadge.textContent = 'Dobrze!';
      dom.quizFeedbackBadge.className = 'feedback-status is-ok';
    } else {
      dom.quizFeedbackBadge.textContent = `Poprawna odpowiedź: ${card.quizAnswer}`;
      dom.quizFeedbackBadge.className = 'feedback-status is-bad';
      state.trickyIds.add(card.id);
      saveLocalProgress();
      queueReviewResult(card.id, false);
    }

    const fullDe = card.exampleDe || String(card.quizSentence).replace('___', card.quizAnswer);
    dom.quizFullDe.textContent = fullDe;
    dom.quizFullPl.textContent = card.examplePl || card.translationPl || '';
    dom.quizFeedback.classList.remove('is-hidden');
    dom.quizScorePill.textContent = `${state.quizCorrect} / ${state.quizCards.length}`;

    renderRecap();
  }

  /* ------------------------------------------------------------------------
     Recap (5 min) & Quizlet TSV Builder
     ------------------------------------------------------------------------ */
  function buildQuizletTsv(cards) {
    const cleanField = (str) => String(str || '').replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    const mergedMap = new Map();

    (cards || []).forEach((card) => {
      const term = cleanField(card.term);
      if (!term) return;

      const key = term.toLowerCase();
      const defParts = [];

      const pl = cleanField(card.translationPl);
      if (pl) defParts.push(pl);

      const plural = cleanField(card.plural);
      if (plural) defParts.push(`Pl.: ${plural}`);

      const verbForms = cleanField(card.verbForms);
      if (verbForms) defParts.push(verbForms);

      if (card.cardType === 'grammar' && card.grammarNote) {
        const note = cleanField(card.grammarNote);
        if (note) defParts.push(`(${note})`);
      }

      const defString = defParts.join(' | ');
      if (!defString) return;

      if (!mergedMap.has(key)) {
        mergedMap.set(key, {
          term,
          definitions: [defString]
        });
      } else {
        const entry = mergedMap.get(key);
        const exists = entry.definitions.some((d) => d.toLowerCase() === defString.toLowerCase());
        if (!exists) {
          entry.definitions.push(defString);
        }
      }
    });

    const lines = [];
    mergedMap.forEach((entry) => {
      const term = cleanField(entry.term);
      const definition = cleanField(entry.definitions.join(' ; '));
      if (term && definition) {
        lines.push(`${term}\t${definition}`);
      }
    });

    return {
      tsv: lines.join('\n'),
      count: lines.length
    };
  }

  function renderRecap() {
    const allCards = (state.session && Array.isArray(state.session.cards)) ? state.session.cards : [];
    const reviewedEntries = Object.entries(state.reviewedMap);
    const totalReviewed = reviewedEntries.length;
    const knewCount = reviewedEntries.filter(([, val]) => val === true).length;
    const pct = totalReviewed > 0 ? Math.round((knewCount / totalReviewed) * 100) : 0;

    dom.kpiSessionScore.textContent = totalReviewed > 0 ? `${pct}%` : '—';
    dom.kpiSessionDetail.textContent = `${knewCount} z ${totalReviewed} ocenionych`;

    const stats = state.stats || {};
    const streak = Number(stats.streakDays) || 0;
    dom.kpiStreak.textContent = `${streak} ${streak === 1 ? 'dzień' : 'dni'}`;
    dom.kpiMastered.textContent = `Opanowane: ${stats.masteredCount || 0} / ${stats.totalVocab || allCards.length}`;

    if (state.quizIndex > 0) {
      const answered = Math.min(state.quizIndex + (state.quizAnswered ? 1 : 0), state.quizCards.length);
      dom.kpiQuizScore.textContent = `${state.quizCorrect} / ${state.quizCards.length}`;
      dom.kpiQuizDetail.textContent = `Ukończono ${answered} z ${state.quizCards.length} pytań`;
    } else {
      dom.kpiQuizScore.textContent = '—';
      dom.kpiQuizDetail.textContent = `${state.quizCards.length} pytań gotowych`;
    }

    // Tricky words list
    const trickyCards = allCards.filter((c) => state.trickyIds.has(c.id));
    dom.kpiTrickyCount.textContent = String(trickyCards.length);

    dom.trickyList.textContent = '';
    if (trickyCards.length === 0) {
      dom.btnTrickyDrill.classList.add('is-hidden');
      dom.trickyEmptyMsg.classList.remove('is-hidden');
    } else {
      dom.trickyEmptyMsg.classList.add('is-hidden');
      dom.btnTrickyDrill.classList.remove('is-hidden');
      dom.btnTrickyDrill.textContent = `Szybka powtórka trudnych (${trickyCards.length})`;

      trickyCards.forEach((card) => {
        const item = document.createElement('div');
        item.className = 'tricky-item';

        const textWrap = document.createElement('div');
        textWrap.className = 'tricky-item-text';

        const termEl = document.createElement('span');
        termEl.className = 'tricky-term';
        renderStyledGermanTerm(termEl, card.term, card.article);

        const plEl = document.createElement('span');
        plEl.className = 'tricky-pl';
        plEl.textContent = card.translationPl || '';

        textWrap.appendChild(termEl);
        textWrap.appendChild(plEl);

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'btn-icon-sm';
        speakBtn.setAttribute('aria-label', `Odsłuchaj ${card.term}`);
        speakBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
        speakBtn.addEventListener('click', () => speakGerman(card.term));

        item.appendChild(textWrap);
        item.appendChild(speakBtn);
        dom.trickyList.appendChild(item);
      });
    }

    // Quizlet TSV summary
    const { tsv, count } = buildQuizletTsv(allCards);
    dom.quizletCountBadge.textContent = `${count} kart`;
    dom.quizletTextarea.value = tsv;

    renderAllCardsList(allCards);
    renderSrsProgress();
  }

  function renderSrsProgress() {
    if (!dom.srsWeekStrip || !dom.srsBoxesBar || !dom.srsBoxesLegend) return;
    const stats = state.stats || {};

    // Due today / tomorrow summary
    if (dom.srsDueSummary) {
      const dueToday = typeof stats.dueToday === 'number' ? stats.dueToday : 0;
      const dueTomorrow = typeof stats.dueTomorrow === 'number' ? stats.dueTomorrow : 0;
      dom.srsDueSummary.textContent = `Do powtórki dziś: ${dueToday} • Na jutro: ${dueTomorrow}`;
    }

    // 7-day activity calendar strip
    dom.srsWeekStrip.textContent = '';
    const history = Array.isArray(stats.reviewHistory) && stats.reviewHistory.length > 0
      ? stats.reviewHistory
      : buildFallbackWeekHistory();

    history.forEach((day) => {
      const cell = document.createElement('div');
      cell.className = 'week-day' + (day.reviewed ? ' is-done' : '') + (day.isToday ? ' is-today' : '');
      cell.title = `${day.date || ''}: ${day.reviewed ? 'Powtórka wykonana' : 'Brak powtórki'}`;

      const lbl = document.createElement('span');
      lbl.className = 'week-day-label';
      lbl.textContent = day.label || '';

      const dot = document.createElement('span');
      dot.className = 'week-day-dot';
      dot.textContent = day.reviewed ? '✓' : '·';

      cell.appendChild(lbl);
      cell.appendChild(dot);
      dom.srsWeekStrip.appendChild(cell);
    });

    // Leitner Box 1..5 proportional bar + legend
    const boxCounts = stats.boxCounts || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const counts = [1, 2, 3, 4, 5].map((b) => Number(boxCounts[b] || boxCounts[String(b)] || 0));
    const totalCards = counts.reduce((sum, n) => sum + n, 0);

    dom.srsBoxesBar.textContent = '';
    if (totalCards === 0) {
      const emptySeg = document.createElement('div');
      emptySeg.className = 'srs-box-seg srs-box-1';
      emptySeg.style.flex = '1';
      emptySeg.style.opacity = '0.25';
      dom.srsBoxesBar.appendChild(emptySeg);
    } else {
      counts.forEach((cnt, idx) => {
        if (cnt <= 0) return;
        const seg = document.createElement('div');
        seg.className = `srs-box-seg srs-box-${idx + 1}`;
        seg.style.flex = String(cnt);
        seg.title = `Box ${idx + 1}: ${cnt} kart (${Math.round((cnt / totalCards) * 100)}%)`;
        dom.srsBoxesBar.appendChild(seg);
      });
    }

    const boxNames = ['Box 1 (Nowe)', 'Box 2', 'Box 3', 'Box 4', 'Box 5 (Opanowane)'];
    dom.srsBoxesLegend.textContent = '';
    counts.forEach((cnt, idx) => {
      const chip = document.createElement('span');
      chip.className = 'srs-box-chip';
      const dot = document.createElement('span');
      dot.className = `srs-box-dot srs-box-${idx + 1}`;
      chip.appendChild(dot);
      chip.appendChild(document.createTextNode(`${boxNames[idx]}: ${cnt}`));
      dom.srsBoxesLegend.appendChild(chip);
    });
  }

  function buildFallbackWeekHistory() {
    const labels = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'];
    const result = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      result.push({
        date: d.toISOString().slice(0, 10),
        label: labels[d.getDay()],
        reviewed: false,
        isToday: i === 0
      });
    }
    return result;
  }

  function renderAllCardsList(allCards) {
    if (!dom.allCardsList || !dom.btnToggleAllCards) return;
    dom.btnToggleAllCards.textContent = state.showAllCards ? `Ukryj (${allCards.length})` : `Pokaż (${allCards.length})`;
    dom.allCardsList.classList.toggle('is-hidden', !state.showAllCards);

    if (!state.showAllCards) return;

    dom.allCardsList.textContent = '';
    if (!allCards || allCards.length === 0) {
      const emptyNote = document.createElement('p');
      emptyNote.className = 'muted-text-sm';
      emptyNote.textContent = 'Brak fiszek w bieżącej sesji.';
      dom.allCardsList.appendChild(emptyNote);
      return;
    }

    allCards.forEach((card) => {
      const item = document.createElement('div');
      item.className = 'tricky-item';

      const textWrap = document.createElement('div');
      textWrap.className = 'tricky-item-text';

      const termEl = document.createElement('span');
      termEl.className = 'tricky-term';
      renderStyledGermanTerm(termEl, card.term, card.article);

      const plEl = document.createElement('span');
      plEl.className = 'tricky-pl';
      const srcTag = card.sourceFileName || card.sourceLesson || '';
      plEl.textContent = srcTag ? `${card.translationPl} • ${srcTag}` : (card.translationPl || '');

      textWrap.appendChild(termEl);
      textWrap.appendChild(plEl);

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'all-card-actions';

      if (card.sourceFileUrl) {
        const pdfLink = document.createElement('a');
        pdfLink.className = 'btn btn-ghost btn-sm';
        pdfLink.href = card.sourceFileUrl;
        pdfLink.target = '_blank';
        pdfLink.rel = 'noopener noreferrer';
        pdfLink.textContent = 'Plik ↗';
        pdfLink.title = `Otwórz źródło: ${card.sourceFileName || 'Google Drive'}`;
        actionsWrap.appendChild(pdfLink);
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edytuj';
      editBtn.addEventListener('click', () => openEditModal(card.id));
      actionsWrap.appendChild(editBtn);

      item.appendChild(textWrap);
      item.appendChild(actionsWrap);
      dom.allCardsList.appendChild(item);
    });
  }

  async function copyQuizletTsv() {
    const allCards = (state.session && Array.isArray(state.session.cards)) ? state.session.cards : [];
    const { tsv, count } = buildQuizletTsv(allCards);

    if (count === 0) {
      showToast('Brak kart do eksportu.');
      return;
    }

    dom.quizletTextarea.value = tsv;
    let copied = false;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(tsv);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      dom.quizletFallbackWrap.classList.remove('is-hidden');
      dom.quizletTextarea.focus();
      dom.quizletTextarea.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    dom.quizletStatus.classList.remove('is-hidden');
    if (copied) {
      dom.quizletStatus.textContent = `Skopiowano ${count} unikalnych kart do Quizleta (TSV). Wklej w Quizlet → Importuj.`;
      showToast(`Skopiowano ${count} kart do Quizleta!`);
    } else {
      dom.quizletStatus.textContent = `Gotowe ${count} unikalnych kart — zaznacz i skopiuj tekst z pola poniżej.`;
      dom.quizletFallbackWrap.classList.remove('is-hidden');
    }
  }

  function startTrickyDrill() {
    const allCards = (state.session && Array.isArray(state.session.cards)) ? state.session.cards : [];
    const trickyCards = allCards.filter((c) => state.trickyIds.has(c.id));
    if (trickyCards.length === 0) {
      showToast('Brak trudnych słówek do powtórki.');
      return;
    }
    state.isDrillMode = true;
    state.deck = trickyCards;
    state.deckIndex = 0;
    state.isFlipped = false;
    switchTab('flashcards');
    renderFlashcard();
    showToast(`Powtórka ${trickyCards.length} trudnych słówek.`);
  }

  function exitTrickyDrill() {
    state.isDrillMode = false;
    state.isCustomDeckMode = false;
    state.customDeckLabel = '';
    state.deck = (state.session && Array.isArray(state.session.cards)) ? state.session.cards.slice() : [];
    state.deckIndex = 0;
    state.isFlipped = false;
    renderSessionHeader();
    renderFlashcard();
    initQuiz();
  }

  /* ------------------------------------------------------------------------
     Settings, Sync & Client-Side Photo Compression Upload
     ------------------------------------------------------------------------ */
  function setStatusBox(el, text, type) {
    el.textContent = text;
    el.className = 'status-box';
    if (type === 'ok') el.classList.add('is-ok');
    if (type === 'err') el.classList.add('is-err');
    el.classList.remove('is-hidden');
  }

  function renderSettingsMeta() {
    const lastSync = (state.stats && state.stats.lastSyncAt) || (state.session && state.session.generatedAt);
    const modeNote = state.isDemo ? ' (Tryb Demo)' : '';
    dom.syncMetaInfo.textContent = `Ostatnia synchronizacja: ${formatDateTime(lastSync)}${modeNote}`;
    updateQueueButton();
    renderDriveFilesList();
    renderSettingsSources();
  }

  function renderSettingsSources() {
    if (!dom.sourcesList || !dom.sourcesEmptyMsg) return;
    dom.sourcesList.textContent = '';

    const files = Array.isArray(state.recentFiles) && state.recentFiles.length > 0
      ? state.recentFiles
      : ((state.session && Array.isArray(state.session.sources)) ? state.session.sources : []);

    if (files.length === 0) {
      dom.sourcesEmptyMsg.classList.remove('is-hidden');
      return;
    }

    dom.sourcesEmptyMsg.classList.add('is-hidden');
    files.forEach((pf) => {
      const isPdf = String(pf.mimeType || '').includes('pdf') || String(pf.fileName || '').toLowerCase().endsWith('.pdf');
      const icon = isPdf ? '📄' : '🖼️';
      const el = document.createElement(pf.fileUrl ? 'a' : 'div');
      el.className = 'source-item';
      if (pf.fileUrl) {
        el.href = pf.fileUrl;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }

      const main = document.createElement('div');
      main.className = 'source-item-main';

      const title = document.createElement('span');
      title.className = 'source-item-title';
      title.textContent = `${icon} ${pf.fileName || pf.lessonTitle || 'Plik źródłowy'}`;

      const meta = document.createElement('span');
      meta.className = 'source-item-meta';
      const parts = [];
      if (pf.folder) parts.push(pf.folder);
      if (pf.lessonTitle && pf.lessonTitle !== pf.fileName) parts.push(pf.lessonTitle);
      if (typeof pf.cardsExtracted === 'number' && pf.cardsExtracted > 0) parts.push(`${pf.cardsExtracted} fiszek`);
      if (pf.processedAt) parts.push(formatDateTime(pf.processedAt));
      if (pf.status && pf.status !== 'OK') parts.push(`Status: ${pf.status}`);
      meta.textContent = parts.join(' • ') || 'Źródło lekcji';

      main.appendChild(title);
      main.appendChild(meta);
      el.appendChild(main);

      if (pf.fileUrl) {
        const action = document.createElement('span');
        action.className = 'source-item-action';
        action.textContent = 'Otwórz ↗';
        el.appendChild(action);
      }

      dom.sourcesList.appendChild(el);
    });
  }

  function saveApiSettings() {
    state.apiUrl = dom.inputApiUrl.value.trim();
    state.apiPin = dom.inputApiPin.value.trim();
    localStorage.setItem(STORAGE_KEYS.API_URL, state.apiUrl);
    localStorage.setItem(STORAGE_KEYS.API_PIN, state.apiPin);
    showToast('Zapisano ustawienia połączenia.');
  }

  async function testConnection() {
    saveApiSettings();
    dom.btnTestConnection.disabled = true;
    setStatusBox(dom.healthStatus, 'Sprawdzanie połączenia z Google Apps Script...', '');

    try {
      const data = await apiGet('health');
      const geminiInfo = data.hasGeminiKey ? (data.geminiModel ? `OK (${data.geminiModel})` : 'OK') : 'BRAK klucza';
      const foldersInfo = data.foldersReady ? 'OK' : 'do utworzenia';
      const folderName = data.notabilityFolderName ? ` • Folder: ${data.notabilityFolderName}` : '';
      setStatusBox(
        dom.healthStatus,
        `Połączono! Wersja: ${data.version || '1.4'} • Strefa: ${data.timezone || 'Europe/Warsaw'} • Gemini: ${geminiInfo} • Foldery Drive: ${foldersInfo}${folderName}`,
        'ok'
      );
      fetchDriveFiles(true);
    } catch (err) {
      setStatusBox(dom.healthStatus, `Błąd połączenia: ${err.message}`, 'err');
    } finally {
      dom.btnTestConnection.disabled = false;
    }
  }

  async function fetchCurrentSession(silent) {
    if (!isApiConfigured()) {
      if (!silent) setStatusBox(dom.syncStatus, 'Najpierw wpisz i zapisz adres Web App URL.', 'err');
      return;
    }
    dom.btnFetchSession.disabled = true;
    if (!silent) setStatusBox(dom.syncStatus, 'Pobieranie dzisiejszej sesji...', '');

    try {
      const data = await apiGet('getSession');
      applySessionData(data.session, data.stats, false, data.recentFiles);
      if (!silent) {
        const count = (data.session && data.session.cards) ? data.session.cards.length : 0;
        setStatusBox(dom.syncStatus, `Pobrano sesję: „${data.session.lessonTitle || 'Dzisiaj'}” (${count} kart).`, 'ok');
        showToast(`Załadowano ${count} kart.`);
      }
    } catch (err) {
      if (!silent) setStatusBox(dom.syncStatus, `Błąd pobierania: ${err.message}`, 'err');
    } finally {
      dom.btnFetchSession.disabled = false;
    }
  }

  async function triggerSyncNow() {
    saveApiSettings();
    if (!isApiConfigured()) {
      setStatusBox(dom.syncStatus, 'Najpierw wpisz adres Web App URL.', 'err');
      return;
    }

    dom.btnTriggerSync.disabled = true;
    const origText = dom.btnTriggerSync.textContent;
    dom.btnTriggerSync.textContent = 'Synchronizuję z Google Drive...';
    setStatusBox(dom.syncStatus, 'Skanuję folder Notability/Niemiecki oraz Zeszyt i generuję fiszki (może potrwać 10–30 s)...', '');

    try {
      await flushReviewQueue(true);
      const data = await apiPost('triggerSync', { force: false });
      applySessionData(data.session, data.stats, false, data.recentFiles);
      fetchDriveFiles(true);
      const s = data.session || {};
      const total = Array.isArray(s.cards) ? s.cards.length : 0;
      const warnNote = Array.isArray(data.warnings) && data.warnings.length > 0
        ? ` Uwagi (${data.warnings.length}): ${data.warnings[0]}`
        : '';
      setStatusBox(
        dom.syncStatus,
        `Zsynchronizowano! Lekcja: „${s.lessonTitle || 'Dzisiaj'}” — ${total} kart (Nowe: ${s.newCount || 0}, Powtórka: ${s.reviewCount || 0}).${warnNote}`,
        total > 0 ? 'ok' : ''
      );
      showToast(total > 0 ? `Nowa sesja gotowa (${total} kart)!` : 'Brak nowych plików do przetworzenia.');
    } catch (err) {
      setStatusBox(dom.syncStatus, `Błąd synchronizacji: ${err.message}`, 'err');
    } finally {
      dom.btnTriggerSync.disabled = false;
      dom.btnTriggerSync.textContent = origText;
    }
  }

  /**
   * Resizes image client-side via <canvas> (max 1600px, JPEG 0.82) to stay fast & within GAS payload limits.
   */
  function compressImageToJpeg(file, maxDimension, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Nie udało się odczytać pliku zdjęcia.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Plik nie jest poprawnym obrazem.'));
        img.onload = () => {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64Data = dataUrl.split(',')[1] || '';
          const approxKb = Math.round((base64Data.length * 3) / 4 / 1024);

          resolve({
            dataUrl,
            base64Data,
            width,
            height,
            approxKb
          });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  async function handlePhotoSelected(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
      setStatusBox(dom.photoStatus, 'Kompresuję zdjęcie (maks. 1600 px, JPEG 82%)...', '');
      const compressed = await compressImageToJpeg(file, 1600, 0.82);

      dom.photoPreviewImg.src = compressed.dataUrl;
      dom.photoMetaText.textContent = `${compressed.width}×${compressed.height} px • ok. ${compressed.approxKb} KB`;
      dom.photoPreviewWrap.classList.remove('is-hidden');

      saveApiSettings();
      if (!isApiConfigured()) {
        setStatusBox(
          dom.photoStatus,
          'Zdjęcie skompresowane lokalnie, ale brak skonfigurowanego Apps Script URL do wysłania.',
          'err'
        );
        return;
      }

      setStatusBox(dom.photoStatus, 'Wysyłam zdjęcie do folderu Zeszyt i generuję fiszki...', '');

      const today = new Date().toISOString().slice(0, 10);
      const stamp = new Date().toTimeString().slice(0, 5).replace(':', '');
      const fileName = `zeszyt_${today}_${stamp}.jpg`;

      const data = await apiPost('uploadPhoto', {
        fileName,
        mimeType: 'image/jpeg',
        base64Data: compressed.base64Data,
        syncAfter: true
      });

      if (data.session) {
        applySessionData(data.session, data.stats, false, data.recentFiles);
      }

      const cardCount = data.session && Array.isArray(data.session.cards) ? data.session.cards.length : 0;
      setStatusBox(
        dom.photoStatus,
        `Wysłano zdjęcie (${fileName}) i zaktualizowano lekcję! Aktywne fiszki: ${cardCount}.`,
        'ok'
      );
      showToast('Zdjęcie zeszytu przetworzone!');
    } catch (err) {
      setStatusBox(dom.photoStatus, `Błąd wysyłania zdjęcia: ${err.message}`, 'err');
    } finally {
      dom.inputPhoto.value = '';
    }
  }

  /* ------------------------------------------------------------------------
     Edit & Delete Flashcard Modal
     ------------------------------------------------------------------------ */
  function resetDeleteConfirmation() {
    state.deleteConfirmArmed = false;
    if (dom.btnDeleteCard) {
      dom.btnDeleteCard.classList.remove('is-armed');
      dom.btnDeleteCard.textContent = 'Usuń fiszkę';
    }
  }

  function openEditModal(cardId) {
    const sessionCards = (state.session && Array.isArray(state.session.cards)) ? state.session.cards : [];
    const vocabCards = Array.isArray(state.allVocab) ? state.allVocab : [];
    const card = sessionCards.find((c) => c.id === cardId) || vocabCards.find((c) => c.id === cardId);
    if (!card || !dom.editModal) return;

    state.editingCardId = card.id;
    resetDeleteConfirmation();
    dom.editModalStatus.classList.add('is-hidden');

    dom.editTerm.value = card.term || '';
    dom.editArticle.value = card.article || '';
    dom.editPos.value = card.partOfSpeech || (card.cardType === 'grammar' ? 'grammar' : 'phrase');
    dom.editTranslationPl.value = card.translationPl || '';
    dom.editPlural.value = card.plural || '';
    dom.editVerbForms.value = card.verbForms || '';
    dom.editExampleDe.value = card.exampleDe || '';
    dom.editExamplePl.value = card.examplePl || '';
    dom.editGrammarNote.value = card.grammarNote || '';
    dom.editQuizSentence.value = card.quizSentence || '';
    dom.editQuizAnswer.value = card.quizAnswer || '';

    dom.editSourceInfo.textContent = '';
    const srcLabel = card.sourceFileName || card.sourceLesson || '';
    if (srcLabel || card.sourceFileUrl) {
      const span = document.createElement('span');
      span.textContent = `Źródło: ${srcLabel || 'Google Drive'}`;
      dom.editSourceInfo.appendChild(span);
      if (card.sourceFileUrl) {
        const a = document.createElement('a');
        a.className = 'card-source-link';
        a.href = card.sourceFileUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Otwórz PDF / zdjęcie ↗';
        dom.editSourceInfo.appendChild(a);
      }
      dom.editSourceInfo.classList.remove('is-hidden');
    } else {
      dom.editSourceInfo.classList.add('is-hidden');
    }

    dom.editModal.classList.remove('is-hidden');
    dom.editTerm.focus();
  }

  function closeEditModal() {
    if (!dom.editModal) return;
    dom.editModal.classList.add('is-hidden');
    state.editingCardId = null;
    resetDeleteConfirmation();
  }

  async function handleSaveCardEdit(e) {
    e.preventDefault();
    if (!state.editingCardId) return;

    const term = dom.editTerm.value.trim();
    const translationPl = dom.editTranslationPl.value.trim();
    if (!term || !translationPl) {
      setStatusBox(dom.editModalStatus, 'Wpisz słówko niemieckie oraz polskie tłumaczenie.', 'err');
      return;
    }

    const pos = dom.editPos.value || 'phrase';
    const updatedFields = {
      id: state.editingCardId,
      term,
      article: dom.editArticle.value || '',
      partOfSpeech: pos,
      cardType: pos === 'grammar' ? 'grammar' : 'vocab',
      translationPl,
      plural: dom.editPlural.value.trim(),
      verbForms: dom.editVerbForms.value.trim(),
      exampleDe: dom.editExampleDe.value.trim(),
      examplePl: dom.editExamplePl.value.trim(),
      grammarNote: dom.editGrammarNote.value.trim(),
      quizSentence: dom.editQuizSentence.value.trim(),
      quizAnswer: dom.editQuizAnswer.value.trim()
    };

    const syncLocalVocabUpdate = () => {
      if (Array.isArray(state.allVocab) && state.allVocab.length > 0) {
        const vIdx = state.allVocab.findIndex((c) => c.id === updatedFields.id);
        if (vIdx !== -1) {
          state.allVocab[vIdx] = { ...state.allVocab[vIdx], ...updatedFields };
        }
        renderVocabBrowser();
      }
    };

    if (state.isDemo || !isApiConfigured()) {
      const idx = state.session.cards.findIndex((c) => c.id === state.editingCardId);
      if (idx !== -1) {
        state.session.cards[idx] = { ...state.session.cards[idx], ...updatedFields };
      }
      syncLocalVocabUpdate();
      applySessionData(state.session, state.stats, state.isDemo, state.recentFiles, {
        preservePosition: true,
        skipQuizReset: true
      });
      closeEditModal();
      showToast('Zapisano zmiany w trybie lokalnym.');
      return;
    }

    dom.btnSaveEdit.disabled = true;
    dom.btnDeleteCard.disabled = true;
    setStatusBox(dom.editModalStatus, 'Zapisywanie zmian w Google Sheets...', '');

    try {
      const res = await apiPost('updateCard', updatedFields);
      syncLocalVocabUpdate();
      if (res.session) {
        applySessionData(res.session, res.stats, false, res.recentFiles, {
          preservePosition: true,
          skipQuizReset: true
        });
      }
      closeEditModal();
      showToast('Zapisano zmiany fiszki w Google Sheets.');
    } catch (err) {
      setStatusBox(dom.editModalStatus, `Błąd zapisu: ${err.message}`, 'err');
    } finally {
      dom.btnSaveEdit.disabled = false;
      dom.btnDeleteCard.disabled = false;
    }
  }

  async function handleDeleteCard() {
    if (!state.editingCardId) return;

    if (!state.deleteConfirmArmed) {
      state.deleteConfirmArmed = true;
      dom.btnDeleteCard.classList.add('is-armed');
      dom.btnDeleteCard.textContent = 'Kliknij ponownie, aby usunąć';
      return;
    }

    const idToDelete = state.editingCardId;

    const syncLocalVocabDelete = () => {
      if (Array.isArray(state.allVocab) && state.allVocab.length > 0) {
        state.allVocab = state.allVocab.filter((c) => c.id !== idToDelete);
        renderVocabBrowser();
      }
    };

    if (state.isDemo || !isApiConfigured()) {
      state.session.cards = (state.session.cards || []).filter((c) => c.id !== idToDelete);
      state.trickyIds.delete(idToDelete);
      delete state.reviewedMap[idToDelete];
      state.reviewQueue = state.reviewQueue.filter((q) => q.id !== idToDelete);
      saveLocalProgress();
      saveReviewQueue();
      syncLocalVocabDelete();
      applySessionData(state.session, state.stats, state.isDemo, state.recentFiles, {
        preservePosition: true,
        skipQuizReset: true
      });
      closeEditModal();
      showToast('Usunięto fiszkę z sesji.');
      return;
    }

    dom.btnDeleteCard.disabled = true;
    dom.btnSaveEdit.disabled = true;
    setStatusBox(dom.editModalStatus, 'Usuwanie fiszki z Google Sheets...', '');

    try {
      const res = await apiPost('deleteCard', { id: idToDelete });
      state.trickyIds.delete(idToDelete);
      delete state.reviewedMap[idToDelete];
      state.reviewQueue = state.reviewQueue.filter((q) => q.id !== idToDelete);
      saveLocalProgress();
      saveReviewQueue();
      syncLocalVocabDelete();

      if (res.session) {
        applySessionData(res.session, res.stats, false, res.recentFiles, {
          preservePosition: true,
          skipQuizReset: true
        });
      }
      closeEditModal();
      showToast('Usunięto fiszkę z Google Sheets.');
    } catch (err) {
      resetDeleteConfirmation();
      setStatusBox(dom.editModalStatus, `Błąd usuwania: ${err.message}`, 'err');
    } finally {
      dom.btnDeleteCard.disabled = false;
      dom.btnSaveEdit.disabled = false;
    }
  }

  /* ------------------------------------------------------------------------
     Drive File Picker & Scanned PDF Scope Selection
     ------------------------------------------------------------------------ */
  function formatFileSize(bytes) {
    const num = Number(bytes) || 0;
    if (num <= 0) return '';
    if (num < 1024 * 1024) {
      return `${Math.max(1, Math.round(num / 1024))} KB`;
    }
    return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function fetchDriveFiles(silent) {
    if (state.isDemo || !isApiConfigured()) {
      state.driveFiles = JSON.parse(JSON.stringify(DEMO_DRIVE_FILES));
      renderDriveFilesList();
      if (!silent) {
        setStatusBox(dom.driveFilesStatus, 'Tryb Demo — pokazuję przykładowy zeskanowany PDF z sekcjami do wyboru.', 'ok');
      }
      return;
    }

    if (dom.btnRefreshDriveFiles) {
      dom.btnRefreshDriveFiles.disabled = true;
      dom.btnRefreshDriveFiles.textContent = 'Ładowanie...';
    }
    if (!silent) {
      setStatusBox(dom.driveFilesStatus, 'Pobieranie listy plików z Notability/Niemiecki i Zeszyt...', '');
    }

    try {
      const data = await apiGet('listDriveFiles');
      state.driveFiles = Array.isArray(data.files) ? data.files : [];
      if (data.notabilityFolderName) {
        state.notabilityFolderName = `Notability/${data.notabilityFolderName}`;
      }
      renderDriveFilesList();
      if (!silent) {
        setStatusBox(
          dom.driveFilesStatus,
          `Znaleziono ${state.driveFiles.length} plików PDF / zdjęć w ${state.notabilityFolderName} i Zeszyt.`,
          'ok'
        );
      } else if (dom.driveFilesStatus) {
        dom.driveFilesStatus.classList.add('is-hidden');
      }
    } catch (err) {
      if (!silent) {
        setStatusBox(dom.driveFilesStatus, `Błąd pobierania plików: ${err.message}`, 'err');
      }
    } finally {
      if (dom.btnRefreshDriveFiles) {
        dom.btnRefreshDriveFiles.disabled = false;
        dom.btnRefreshDriveFiles.textContent = 'Odśwież';
      }
    }
  }

  function updateMultiFileBar() {
    if (!dom.multiFileBar || !dom.btnGenerateMultiFiles) return;
    const count = state.selectedDriveFileIds.size;
    if (count > 0) {
      dom.multiFileBar.classList.remove('is-hidden');
      dom.btnGenerateMultiFiles.textContent = count === 1
        ? 'Wygeneruj powtórkę z 1 zaznaczonego pliku'
        : `Wygeneruj wspólną powtórkę z ${count} wybranych plików`;
    } else {
      dom.multiFileBar.classList.add('is-hidden');
    }
  }

  async function generateFromSelectedDriveFiles() {
    const fileIds = Array.from(state.selectedDriveFileIds);
    if (fileIds.length === 0) return;

    if (fileIds.length > 5) {
      setStatusBox(dom.driveFilesStatus, 'Możesz wybrać maksymalnie 5 plików naraz.', 'err');
      return;
    }

    if (state.isDemo || !isApiConfigured()) {
      loadDemoSession();
      state.selectedDriveFileIds.clear();
      updateMultiFileBar();
      switchTab('flashcards');
      return;
    }

    dom.btnGenerateMultiFiles.disabled = true;
    const prevText = dom.btnGenerateMultiFiles.textContent;
    dom.btnGenerateMultiFiles.textContent = `Generuję fiszki z ${fileIds.length} plików...`;
    setStatusBox(
      dom.driveFilesStatus,
      `Analizuję ${fileIds.length} wybrane pliki w Gemini i tworzę wspólną sesję powtórkową (15–45 s)...`,
      ''
    );

    try {
      await flushReviewQueue(true);
      const data = await apiPost('generateFromFile', {
        fileIds,
        includeReview: false
      });

      state.selectedDriveFileIds.clear();
      updateMultiFileBar();
      applySessionData(data.session, data.stats, false, data.recentFiles);
      fetchDriveFiles(true);
      switchTab('flashcards');

      const total = (data.session && Array.isArray(data.session.cards)) ? data.session.cards.length : 0;
      const warn = Array.isArray(data.warnings) && data.warnings.length > 0 ? ` (uwagi: ${data.warnings.length})` : '';
      showToast(`Gotowa powtórka z ${fileIds.length} plików (${total} kart)${warn}!`);
    } catch (err) {
      setStatusBox(dom.driveFilesStatus, `Błąd generowania powtórki: ${err.message}`, 'err');
    } finally {
      dom.btnGenerateMultiFiles.disabled = false;
      dom.btnGenerateMultiFiles.textContent = prevText;
      updateMultiFileBar();
    }
  }

  function renderDriveFilesList() {
    if (!dom.driveFilesList || !dom.driveFilesEmptyMsg) return;
    dom.driveFilesList.textContent = '';

    const files = Array.isArray(state.driveFiles) ? state.driveFiles : [];
    const validIds = new Set(files.map((f) => f.fileId));
    Array.from(state.selectedDriveFileIds).forEach((id) => {
      if (!validIds.has(id)) state.selectedDriveFileIds.delete(id);
    });
    updateMultiFileBar();

    if (files.length === 0) {
      dom.driveFilesEmptyMsg.classList.remove('is-hidden');
      return;
    }

    dom.driveFilesEmptyMsg.classList.add('is-hidden');

    files.forEach((f) => {
      const lowerFileName = String(f.fileName || '').toLowerCase();
      const isNtb = Boolean(f.isNtb) || lowerFileName.endsWith('.ntb');
      const isPdf = Boolean(f.isPdf) || lowerFileName.endsWith('.pdf');
      const limitMb = isNtb ? 25 : 15;

      const row = document.createElement('div');
      row.className = 'drive-file-row';

      const checkLabel = document.createElement('label');
      checkLabel.className = 'drive-file-check-wrap';
      checkLabel.title = 'Zaznacz do wspólnej powtórki z wielu plików';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.disabled = Boolean(f.tooLarge);
      cb.checked = state.selectedDriveFileIds.has(f.fileId);
      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (state.selectedDriveFileIds.size >= 5) {
            cb.checked = false;
            showToast('Możesz zaznaczyć maksymalnie 5 plików naraz.');
            return;
          }
          state.selectedDriveFileIds.add(f.fileId);
        } else {
          state.selectedDriveFileIds.delete(f.fileId);
        }
        updateMultiFileBar();
      });
      checkLabel.appendChild(cb);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drive-file-item' + (f.tooLarge ? ' is-too-large' : '');

      const main = document.createElement('div');
      main.className = 'source-item-main';

      const icon = isNtb ? '📓' : (isPdf ? '📄' : '🖼️');
      const title = document.createElement('span');
      title.className = 'source-item-title';
      title.textContent = `${icon} ${f.fileName || 'Plik'}`;

      const meta = document.createElement('span');
      meta.className = 'source-item-meta';
      const parts = [];
      if (f.folder) parts.push(f.folder);
      const sizeStr = formatFileSize(f.sizeBytes);
      if (sizeStr) parts.push(sizeStr);
      if (f.lastUpdated) parts.push(formatDateTime(f.lastUpdated));
      if (f.processed) parts.push(`Przerabiany (${f.cardsExtracted || 0} fiszek)`);
      meta.textContent = parts.join(' • ');

      main.appendChild(title);
      main.appendChild(meta);
      btn.appendChild(main);

      const badge = document.createElement('span');
      badge.className = 'drive-file-badge' + (f.tooLarge ? ' is-warn' : '');
      badge.textContent = f.tooLarge ? `>${limitMb} MB` : 'Zakres';
      btn.appendChild(badge);

      btn.addEventListener('click', () => {
        if (f.tooLarge) {
          showToast(`Plik przekracza ${limitMb} MB — wyeksportuj mniejszy fragment jako PDF.`);
          return;
        }
        openScopeModal(f);
      });

      row.appendChild(checkLabel);
      row.appendChild(btn);
      dom.driveFilesList.appendChild(row);
    });
  }

  function updateScopeGenerateButtonLabel() {
    if (!dom.btnGenerateScope) return;
    const selectedCount = state.selectedSectionIds.size;
    const customText = dom.inputCustomScope ? dom.inputCustomScope.value.trim() : '';
    if (selectedCount > 0) {
      dom.btnGenerateScope.textContent = `Wygeneruj powtórkę (wybrane: ${selectedCount})`;
    } else if (customText) {
      dom.btnGenerateScope.textContent = 'Wygeneruj z wpisanego zakresu';
    } else {
      dom.btnGenerateScope.textContent = 'Wygeneruj z całego pliku';
    }
  }

  function openScopeModal(file) {
    if (!file || !dom.pdfScopeModal) return;

    state.scopeFile = file;
    state.scopeSections = [];
    state.selectedSectionIds = new Set();

    dom.scopeModalTitle.textContent = 'Wybierz zakres powtórki';
    dom.scopeModalStatus.classList.add('is-hidden');
    dom.scopeSectionsWrap.classList.add('is-hidden');
    dom.scopeSectionsList.textContent = '';
    dom.inputCustomScope.value = '';
    dom.checkboxIncludeReview.checked = true;
    dom.btnInspectPdf.disabled = false;
    dom.btnInspectPdf.textContent = '🔍 Rozpoznaj sekcje i strony PDF (AI)';
    dom.btnGenerateScope.disabled = false;

    dom.scopeFileBanner.textContent = '';
    const infoSpan = document.createElement('span');
    const sizeStr = formatFileSize(file.sizeBytes);
    infoSpan.textContent = `${file.fileName}${sizeStr ? ` (${sizeStr})` : ''}`;
    dom.scopeFileBanner.appendChild(infoSpan);

    if (file.fileUrl) {
      const link = document.createElement('a');
      link.className = 'card-source-link';
      link.href = file.fileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Otwórz PDF ↗';
      dom.scopeFileBanner.appendChild(link);
    }

    updateScopeGenerateButtonLabel();
    dom.pdfScopeModal.classList.remove('is-hidden');

    // In Demo Mode, show demo sections immediately so the UX is clear
    if (file.demoInspection) {
      state.scopeSections = file.demoInspection.sections || [];
      renderScopeSections(file.demoInspection.summary || '');
    }
  }

  function closeScopeModal() {
    if (!dom.pdfScopeModal) return;
    dom.pdfScopeModal.classList.add('is-hidden');
    state.scopeFile = null;
    state.scopeSections = [];
    state.selectedSectionIds = new Set();
  }

  function renderScopeSections(summary) {
    if (!dom.scopeSectionsWrap || !dom.scopeSectionsList) return;
    dom.scopeSectionsList.textContent = '';

    if (!state.scopeSections || state.scopeSections.length === 0) {
      dom.scopeSectionsWrap.classList.add('is-hidden');
      return;
    }

    dom.scopeSummaryText.textContent = summary || `Rozpoznano ${state.scopeSections.length} sekcji w pliku:`;
    dom.scopeSectionsWrap.classList.remove('is-hidden');

    state.scopeSections.forEach((sec) => {
      const label = document.createElement('label');
      label.className = 'scope-section-item';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.selectedSectionIds.has(sec.id);
      cb.addEventListener('change', () => {
        if (cb.checked) {
          state.selectedSectionIds.add(sec.id);
        } else {
          state.selectedSectionIds.delete(sec.id);
        }
        updateScopeToggleAllText();
        updateScopeGenerateButtonLabel();
      });

      const body = document.createElement('div');
      body.className = 'scope-section-body';

      const top = document.createElement('div');
      top.className = 'scope-section-top';

      const title = document.createElement('span');
      title.className = 'scope-section-title';
      title.textContent = sec.title || 'Sekcja';
      top.appendChild(title);

      if (sec.pages) {
        const pages = document.createElement('span');
        pages.className = 'scope-section-pages';
        pages.textContent = sec.pages;
        top.appendChild(pages);
      }

      body.appendChild(top);

      if (sec.description) {
        const desc = document.createElement('span');
        desc.className = 'scope-section-desc';
        desc.textContent = sec.description;
        body.appendChild(desc);
      }

      label.appendChild(cb);
      label.appendChild(body);
      dom.scopeSectionsList.appendChild(label);
    });

    updateScopeToggleAllText();
    updateScopeGenerateButtonLabel();
  }

  function updateScopeToggleAllText() {
    if (!dom.btnToggleAllSections) return;
    const allSelected = state.scopeSections.length > 0 && state.selectedSectionIds.size === state.scopeSections.length;
    dom.btnToggleAllSections.textContent = allSelected ? 'Odznacz wszystkie' : 'Zaznacz wszystkie';
  }

  async function inspectSelectedFile() {
    if (!state.scopeFile) return;

    if (state.scopeFile.demoInspection) {
      state.scopeSections = state.scopeFile.demoInspection.sections || [];
      renderScopeSections(state.scopeFile.demoInspection.summary || '');
      setStatusBox(dom.scopeModalStatus, 'Tryb Demo: rozpoznano 3 sekcje w przykładowym PDF. Zaznacz te, które chcesz powtórzyć.', 'ok');
      return;
    }

    if (!isApiConfigured()) {
      setStatusBox(dom.scopeModalStatus, 'Skonfiguruj najpierw połączenie z Google Apps Script.', 'err');
      return;
    }

    dom.btnInspectPdf.disabled = true;
    dom.btnInspectPdf.textContent = 'Analizuję strukturę PDF...';
    setStatusBox(dom.scopeModalStatus, 'Gemini przegląda strony i ćwiczenia w pliku (5–15 s)...', '');

    try {
      const data = await apiPost('inspectFile', { fileId: state.scopeFile.fileId });
      const inspection = data.inspection || {};
      state.scopeSections = Array.isArray(inspection.sections) ? inspection.sections : [];
      state.selectedSectionIds = new Set();

      if (state.scopeSections.length === 0) {
        setStatusBox(dom.scopeModalStatus, 'Nie wykryto osobnych sekcji — wpisz zakres stron lub zadań ręcznie poniżej.', '');
      } else {
        renderScopeSections(inspection.summary || '');
        setStatusBox(
          dom.scopeModalStatus,
          `Rozpoznano ${state.scopeSections.length} sekcji! Zaznacz części przerobione na lekcji i kliknij „Wygeneruj powtórkę”.`,
          'ok'
        );
      }
    } catch (err) {
      setStatusBox(dom.scopeModalStatus, `Błąd rozpoznawania PDF: ${err.message}`, 'err');
    } finally {
      dom.btnInspectPdf.disabled = false;
      dom.btnInspectPdf.textContent = '🔍 Rozpoznaj ponownie sekcje PDF (AI)';
    }
  }

  async function generateFromSelectedScope() {
    if (!state.scopeFile) return;

    const chosenSections = state.scopeSections.filter((s) => state.selectedSectionIds.has(s.id));
    const selectedLabels = chosenSections.map((s) => (s.pages ? `${s.title} (${s.pages})` : s.title));
    const customScope = dom.inputCustomScope ? dom.inputCustomScope.value.trim() : '';
    const includeReview = dom.checkboxIncludeReview ? dom.checkboxIncludeReview.checked : true;

    // Demo Mode handling
    if (state.scopeFile.demoInspection) {
      const cloned = JSON.parse(JSON.stringify(DEMO_SESSION));
      const allowedIds = new Set();
      chosenSections.forEach((sec) => {
        (sec.cardIds || []).forEach((id) => allowedIds.add(id));
      });
      if (allowedIds.size > 0) {
        const filteredNew = cloned.cards.filter((c) => allowedIds.has(c.id));
        const reviewCards = includeReview ? cloned.cards.filter((c) => !c.isNew) : [];
        cloned.cards = [...filteredNew, ...reviewCards];
        cloned.newCount = filteredNew.length;
        cloned.reviewCount = reviewCards.length;
        const label = customScope || chosenSections.map((s) => s.pages || s.title).join(', ');
        cloned.lessonTitle = `Wybrany zakres: ${label} (Demo)`;
      } else if (customScope) {
        cloned.lessonTitle = `Zakres: ${customScope} (Demo)`;
      }
      applySessionData(cloned, JSON.parse(JSON.stringify(DEMO_STATS)), true, cloned.sources);
      closeScopeModal();
      switchTab('flashcards');
      showToast(`Gotowa powtórka (${cloned.cards.length} kart)!`);
      return;
    }

    if (!isApiConfigured()) {
      setStatusBox(dom.scopeModalStatus, 'Brak skonfigurowanego połączenia z backendem.', 'err');
      return;
    }

    dom.btnGenerateScope.disabled = true;
    dom.btnInspectPdf.disabled = true;
    const prevLabel = dom.btnGenerateScope.textContent;
    dom.btnGenerateScope.textContent = 'Generuję fiszki...';
    setStatusBox(
      dom.scopeModalStatus,
      'Wyodrębniam fiszki i quiz wyłącznie z wybranego zakresu PDF (10–25 s)...',
      ''
    );

    try {
      await flushReviewQueue(true);
      const data = await apiPost('generateFromFile', {
        fileId: state.scopeFile.fileId,
        selectedSections: selectedLabels,
        customScope,
        includeReview
      });

      applySessionData(data.session, data.stats, false, data.recentFiles);
      fetchDriveFiles(true);
      closeScopeModal();
      switchTab('flashcards');
      const total = (data.session && Array.isArray(data.session.cards)) ? data.session.cards.length : 0;
      showToast(`Gotowa powtórka: ${total} kart (${data.scopeLabel || 'wybrany zakres'})!`);
    } catch (err) {
      setStatusBox(dom.scopeModalStatus, `Błąd generowania powtórki: ${err.message}`, 'err');
    } finally {
      dom.btnGenerateScope.disabled = false;
      dom.btnInspectPdf.disabled = false;
      dom.btnGenerateScope.textContent = prevLabel;
      updateScopeGenerateButtonLabel();
    }
  }

  /* ------------------------------------------------------------------------
     Feature 1: Baza słówek (Vocabulary Browser & Custom Study Deck)
     ------------------------------------------------------------------------ */
  async function fetchVocabulary(silent) {
    if (state.isDemo || !isApiConfigured()) {
      const demoCards = (state.session && Array.isArray(state.session.cards))
        ? state.session.cards.slice()
        : JSON.parse(JSON.stringify(DEMO_SESSION.cards));
      state.allVocab = demoCards;
      const lessonSet = new Set(demoCards.map((c) => c.sourceLesson || c.sourceFileName || '').filter(Boolean));
      state.vocabLessons = Array.from(lessonSet);
      populateVocabLessonFilter();
      renderVocabBrowser();
      if (!silent && dom.vocabStatus) {
        setStatusBox(dom.vocabStatus, `Tryb Demo — załadowano ${demoCards.length} przykładowych fiszek.`, 'ok');
      }
      return;
    }

    if (dom.btnRefreshVocab) {
      dom.btnRefreshVocab.disabled = true;
      dom.btnRefreshVocab.textContent = 'Ładowanie...';
    }
    if (!silent && dom.vocabStatus) {
      setStatusBox(dom.vocabStatus, 'Pobieranie pełnej bazy słówek z Google Sheets...', '');
    }

    try {
      const data = await apiGet('getVocabulary');
      state.allVocab = Array.isArray(data.cards) ? data.cards : [];
      state.vocabLessons = Array.isArray(data.lessons) ? data.lessons : [];
      populateVocabLessonFilter();
      renderVocabBrowser();
      if (!silent && dom.vocabStatus) {
        setStatusBox(dom.vocabStatus, `Załadowano ${state.allVocab.length} kart z bazy Google Sheets.`, 'ok');
      } else if (dom.vocabStatus) {
        dom.vocabStatus.classList.add('is-hidden');
      }
    } catch (err) {
      if (dom.vocabStatus) {
        setStatusBox(dom.vocabStatus, `Błąd pobierania bazy słówek: ${err.message}`, 'err');
      }
    } finally {
      if (dom.btnRefreshVocab) {
        dom.btnRefreshVocab.disabled = false;
        dom.btnRefreshVocab.textContent = 'Odśwież';
      }
    }
  }

  function populateVocabLessonFilter() {
    if (!dom.vocabLessonFilter) return;
    const prevVal = state.vocabLessonFilter || '';
    dom.vocabLessonFilter.textContent = '';

    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'Wszystkie lekcje / pliki';
    dom.vocabLessonFilter.appendChild(allOpt);

    const lessons = Array.isArray(state.vocabLessons) && state.vocabLessons.length > 0
      ? state.vocabLessons
      : Array.from(new Set((state.allVocab || []).map((c) => c.sourceLesson || c.sourceFileName || '').filter(Boolean)));

    lessons.forEach((lesson) => {
      const opt = document.createElement('option');
      opt.value = lesson;
      opt.textContent = lesson;
      dom.vocabLessonFilter.appendChild(opt);
    });

    if (prevVal && lessons.includes(prevVal)) {
      dom.vocabLessonFilter.value = prevVal;
    } else {
      state.vocabLessonFilter = '';
      dom.vocabLessonFilter.value = '';
    }
  }

  function getFilteredVocab() {
    const list = Array.isArray(state.allVocab) ? state.allVocab : [];
    const query = String(state.vocabSearch || '').trim().toLowerCase();
    const lesson = state.vocabLessonFilter || '';
    const boxFilter = state.vocabBoxFilter || 'all';

    return list.filter((c) => {
      if (!c) return false;
      if (lesson) {
        const cardLesson = c.sourceLesson || c.sourceFileName || '';
        if (cardLesson !== lesson && c.sourceFileName !== lesson && c.sourceLesson !== lesson) {
          return false;
        }
      }

      const box = Number(c.box) || 1;
      if (boxFilter === 'box1' && box !== 1) return false;
      if (boxFilter === 'box23' && (box < 2 || box > 3)) return false;
      if (boxFilter === 'mastered' && box < 4) return false;
      if (boxFilter === 'tricky' && !state.trickyIds.has(c.id) && (Number(c.wrongCount) || 0) === 0) return false;

      if (query) {
        const haystack = [
          c.term,
          c.translationPl,
          c.exampleDe,
          c.examplePl,
          c.grammarNote,
          c.sourceLesson,
          c.sourceFileName
        ].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }

  function renderVocabBrowser() {
    if (!dom.vocabList || !dom.vocabTotalBadge) return;
    const totalAll = Array.isArray(state.allVocab) ? state.allVocab.length : 0;
    const filtered = getFilteredVocab();

    dom.vocabTotalBadge.textContent = filtered.length === totalAll
      ? `${totalAll} kart`
      : `${filtered.length} / ${totalAll} kart`;

    if (dom.btnStudyFiltered) {
      dom.btnStudyFiltered.disabled = filtered.length === 0;
      dom.btnStudyFiltered.textContent = `▶ Powtórz przefiltrowane (${filtered.length})`;
    }

    dom.vocabList.textContent = '';
    if (filtered.length === 0) {
      if (dom.vocabEmptyMsg) {
        dom.vocabEmptyMsg.textContent = totalAll === 0
          ? 'Brak kart w bazie. Zsynchronizuj notatki lub dodaj pierwszą fiszkę przyciskiem „+ Dodaj”.'
          : 'Brak fiszek pasujących do wybranych filtrów.';
        dom.vocabEmptyMsg.classList.remove('is-hidden');
      }
      return;
    }

    if (dom.vocabEmptyMsg) dom.vocabEmptyMsg.classList.add('is-hidden');

    const MAX_RENDER = 150;
    const slice = filtered.slice(0, MAX_RENDER);

    slice.forEach((card) => {
      const item = document.createElement('div');
      item.className = 'tricky-item';

      const textWrap = document.createElement('div');
      textWrap.className = 'tricky-item-text';

      const termEl = document.createElement('span');
      termEl.className = 'tricky-term';
      renderStyledGermanTerm(termEl, card.term, card.article);

      const plEl = document.createElement('span');
      plEl.className = 'tricky-pl';
      plEl.textContent = card.translationPl || '';

      const metaPills = document.createElement('div');
      metaPills.className = 'vocab-meta-pills';

      const boxPill = document.createElement('span');
      boxPill.className = 'pill pill-box';
      boxPill.textContent = `Box ${card.box || 1}`;
      metaPills.appendChild(boxPill);

      const srcLabel = card.sourceLesson || card.sourceFileName || '';
      if (srcLabel) {
        const srcPill = document.createElement('span');
        srcPill.className = 'pill';
        srcPill.textContent = srcLabel.length > 32 ? `${srcLabel.slice(0, 32)}…` : srcLabel;
        metaPills.appendChild(srcPill);
      }

      if ((Number(card.wrongCount) || 0) > 0 || state.trickyIds.has(card.id)) {
        const wrongPill = document.createElement('span');
        wrongPill.className = 'pill pill-hard';
        wrongPill.textContent = 'Trudne';
        metaPills.appendChild(wrongPill);
      }

      textWrap.appendChild(termEl);
      textWrap.appendChild(plEl);
      textWrap.appendChild(metaPills);

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'all-card-actions';

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'btn-icon-sm';
      speakBtn.setAttribute('aria-label', `Odsłuchaj ${card.term}`);
      speakBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
      speakBtn.addEventListener('click', () => speakGerman(card.term));
      actionsWrap.appendChild(speakBtn);

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edytuj';
      editBtn.addEventListener('click', () => openEditModal(card.id));
      actionsWrap.appendChild(editBtn);

      item.appendChild(textWrap);
      item.appendChild(actionsWrap);
      dom.vocabList.appendChild(item);
    });

    if (filtered.length > MAX_RENDER) {
      const moreNote = document.createElement('p');
      moreNote.className = 'muted-text-sm';
      moreNote.textContent = `Wyświetlono pierwsze ${MAX_RENDER} z ${filtered.length} pasujących kart. Zawęź wyszukiwanie lub kliknij „Powtórz przefiltrowane”.`;
      dom.vocabList.appendChild(moreNote);
    }
  }

  function startStudyFilteredVocab() {
    const filtered = getFilteredVocab();
    if (filtered.length === 0) {
      showToast('Brak przefiltrowanych kart do nauki.');
      return;
    }

    const parts = [];
    if (state.vocabLessonFilter) parts.push(state.vocabLessonFilter);
    if (state.vocabBoxFilter && state.vocabBoxFilter !== 'all') {
      const boxLabels = {
        box1: 'Box 1',
        box23: 'Box 2–3',
        mastered: 'Opanowane (4–5)',
        tricky: 'Trudne'
      };
      parts.push(boxLabels[state.vocabBoxFilter] || state.vocabBoxFilter);
    }
    if (state.vocabSearch.trim()) parts.push(`„${state.vocabSearch.trim()}”`);

    state.isDrillMode = false;
    state.isCustomDeckMode = true;
    state.customDeckLabel = parts.length > 0
      ? `Baza: ${parts.join(' • ')} (${filtered.length})`
      : `Baza słówek (${filtered.length})`;
    state.deck = shuffleArray(filtered.slice());
    state.deckIndex = 0;
    state.isFlipped = false;

    renderSessionHeader();
    renderFlashcard();
    initQuiz(state.deck);
    switchTab('flashcards');
    showToast(`Uruchomiono talię z bazy: ${filtered.length} kart.`);
  }

  /* ------------------------------------------------------------------------
     Feature 3: Manual Add Card + AI Autofill Modal
     ------------------------------------------------------------------------ */
  function openAddCardModal() {
    if (!dom.addModal) return;
    state.addCardAutofillQuiz = null;
    if (dom.addCardForm) dom.addCardForm.reset();
    if (dom.addToTodaySession) dom.addToTodaySession.checked = true;
    if (dom.addSourceLesson) {
      dom.addSourceLesson.value = state.vocabLessonFilter || (state.session && state.session.lessonTitle) || 'Własne słówka';
    }
    if (dom.addModalStatus) dom.addModalStatus.classList.add('is-hidden');
    dom.addModal.classList.remove('is-hidden');
    if (dom.addTerm) dom.addTerm.focus();
  }

  function closeAddCardModal() {
    if (!dom.addModal) return;
    dom.addModal.classList.add('is-hidden');
    state.addCardAutofillQuiz = null;
  }

  async function handleAiAutofill() {
    const term = dom.addTerm ? dom.addTerm.value.trim() : '';
    const translationPlHint = dom.addTranslationPl ? dom.addTranslationPl.value.trim() : '';

    if (!term) {
      setStatusBox(dom.addModalStatus, 'Wpisz najpierw niemieckie słówko lub zwrot, a AI uzupełni resztę.', 'err');
      if (dom.addTerm) dom.addTerm.focus();
      return;
    }

    if (state.isDemo || !isApiConfigured()) {
      setStatusBox(
        dom.addModalStatus,
        'Tryb Demo — automatyczne uzupełnianie AI wymaga podłączonego Apps Script URL w Ustawieniach.',
        'err'
      );
      return;
    }

    dom.btnAiAutofill.disabled = true;
    const origText = dom.btnAiAutofill.textContent;
    dom.btnAiAutofill.textContent = '✨ Generuję...';
    setStatusBox(dom.addModalStatus, `Gemini uzupełnia rodzajnik, tłumaczenie, formy i przykład dla „${term}”...`, '');

    try {
      const res = await apiPost('autofillCard', { term, translationPlHint });
      const card = res.card || {};
      if (card.term) dom.addTerm.value = card.term;
      if (card.translationPl) dom.addTranslationPl.value = card.translationPl;
      if (card.article !== undefined) dom.addArticle.value = card.article || '';
      if (card.partOfSpeech) dom.addPos.value = card.partOfSpeech;
      if (card.plural !== undefined) dom.addPlural.value = card.plural || '';
      if (card.verbForms !== undefined) dom.addVerbForms.value = card.verbForms || '';
      if (card.exampleDe !== undefined) dom.addExampleDe.value = card.exampleDe || '';
      if (card.examplePl !== undefined) dom.addExamplePl.value = card.examplePl || '';
      if (card.grammarNote !== undefined) dom.addGrammarNote.value = card.grammarNote || '';

      state.addCardAutofillQuiz = {
        quizSentence: card.quizSentence || '',
        quizAnswer: card.quizAnswer || '',
        quizDistractors: Array.isArray(card.quizDistractors) ? card.quizDistractors : []
      };

      setStatusBox(dom.addModalStatus, 'Gotowe! Sprawdź pola poniżej i kliknij „Dodaj fiszkę”.', 'ok');
    } catch (err) {
      setStatusBox(dom.addModalStatus, `Błąd AI: ${err.message}`, 'err');
    } finally {
      dom.btnAiAutofill.disabled = false;
      dom.btnAiAutofill.textContent = origText;
    }
  }

  async function handleSaveAddCard(e) {
    e.preventDefault();
    const term = dom.addTerm.value.trim();
    const translationPl = dom.addTranslationPl.value.trim();

    if (!term || !translationPl) {
      setStatusBox(dom.addModalStatus, 'Wpisz słówko niemieckie oraz polskie tłumaczenie (lub kliknij ✨ Uzupełnij AI).', 'err');
      return;
    }

    const pos = dom.addPos.value || 'phrase';
    const quizData = state.addCardAutofillQuiz || {};
    const payload = {
      term,
      translationPl,
      article: dom.addArticle.value || '',
      partOfSpeech: pos,
      cardType: pos === 'grammar' ? 'grammar' : 'vocab',
      plural: dom.addPlural.value.trim(),
      verbForms: dom.addVerbForms.value.trim(),
      exampleDe: dom.addExampleDe.value.trim(),
      examplePl: dom.addExamplePl.value.trim(),
      grammarNote: dom.addGrammarNote.value.trim(),
      sourceLesson: dom.addSourceLesson.value.trim() || 'Własne słówka',
      quizSentence: quizData.quizSentence || '',
      quizAnswer: quizData.quizAnswer || '',
      quizDistractors: Array.isArray(quizData.quizDistractors) ? quizData.quizDistractors : [],
      addToTodaySession: Boolean(dom.addToTodaySession && dom.addToTodaySession.checked)
    };

    if (state.isDemo || !isApiConfigured()) {
      const localCard = {
        ...payload,
        id: `local_${Date.now()}`,
        box: 1,
        reviewCount: 0,
        wrongCount: 0,
        isReview: false,
        sourceFileName: payload.sourceLesson
      };
      state.allVocab.unshift(localCard);
      if (payload.addToTodaySession && state.session && Array.isArray(state.session.cards)) {
        state.session.cards.push(localCard);
        applySessionData(state.session, state.stats, state.isDemo, state.recentFiles, {
          preservePosition: true,
          skipQuizReset: false
        });
      }
      populateVocabLessonFilter();
      renderVocabBrowser();
      closeAddCardModal();
      showToast(`Dodano fiszkę „${term}” (Tryb Demo).`);
      return;
    }

    dom.btnSaveAdd.disabled = true;
    dom.btnAiAutofill.disabled = true;
    setStatusBox(dom.addModalStatus, 'Zapisywanie nowej fiszki w Google Sheets...', '');

    try {
      const res = await apiPost('addCard', payload);
      if (res.card) {
        state.allVocab.unshift(res.card);
        if (res.card.sourceLesson && !state.vocabLessons.includes(res.card.sourceLesson)) {
          state.vocabLessons.unshift(res.card.sourceLesson);
        }
        populateVocabLessonFilter();
        renderVocabBrowser();
      }
      if (res.session) {
        applySessionData(res.session, res.stats, false, res.recentFiles, {
          preservePosition: true,
          skipQuizReset: false
        });
      }
      closeAddCardModal();
      showToast(`Dodano „${term}” do bazy${payload.addToTodaySession ? ' i dzisiejszej sesji' : ''}!`);
    } catch (err) {
      setStatusBox(dom.addModalStatus, `Błąd dodawania fiszki: ${err.message}`, 'err');
    } finally {
      dom.btnSaveAdd.disabled = false;
      dom.btnAiAutofill.disabled = false;
    }
  }

  /* ------------------------------------------------------------------------
     Feature 4: Load More Cards (+10) on Flashcards Complete Screen
     ------------------------------------------------------------------------ */
  async function handleLoadMoreCards() {
    if (!dom.btnLoadMoreCards) return;

    if (state.isDemo || !isApiConfigured()) {
      showToast('Tryb Demo — dobieranie dodatkowych kart działa po podłączeniu bazy Google Sheets.');
      return;
    }

    dom.btnLoadMoreCards.disabled = true;
    const origText = dom.btnLoadMoreCards.textContent;
    dom.btnLoadMoreCards.textContent = 'Dobieram karty z bazy...';

    try {
      const prevLen = (state.session && Array.isArray(state.session.cards)) ? state.session.cards.length : 0;
      const res = await apiPost('loadMoreCards', { count: 10 });
      const addedCount = Number(res.addedCount) || 0;

      if (addedCount === 0) {
        showToast('Wszystkie karty z Twojej bazy są już w dzisiejszej sesji!');
        dom.btnLoadMoreCards.classList.add('is-hidden');
        return;
      }

      if (res.session) {
        applySessionData(res.session, res.stats, false, res.recentFiles, {
          preservePosition: false,
          skipQuizReset: false
        });
        // Jump directly to the first newly appended card
        state.deckIndex = Math.min(prevLen, Math.max(0, state.deck.length - addedCount));
        state.isFlipped = false;
        renderFlashcard();
      }

      showToast(`Dobrano +${addedCount} nowych kart z bazy!`);
    } catch (err) {
      showToast(`Błąd dobierania kart: ${err.message}`);
    } finally {
      dom.btnLoadMoreCards.disabled = false;
      dom.btnLoadMoreCards.textContent = origText;
    }
  }

  /* ------------------------------------------------------------------------
     Render All & Event Wiring
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderFlashcard();
    renderQuiz();
    renderRecap();
    renderSettingsMeta();
    if (state.activeTab === 'vocab') {
      renderVocabBrowser();
    }
  }

  function bindEvents() {
    // Bottom nav
    dom.navItems.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Flashcards
    if (dom.btnOpenMaterialPicker) {
      dom.btnOpenMaterialPicker.addEventListener('click', () => {
        switchTab('settings');
        fetchDriveFiles(true);
        if (dom.materialPickerSection) {
          setTimeout(() => {
            dom.materialPickerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 50);
        }
      });
    }

    dom.btnDirection.addEventListener('click', () => {
      applyDirection(state.direction === 'DE_PL' ? 'PL_DE' : 'DE_PL');
    });

    dom.btnExitDrill.addEventListener('click', exitTrickyDrill);

    dom.flashcard.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('a')) return;
      flipCard();
    });

    dom.flashcard.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        flipCard();
      }
    });

    dom.btnTtsFront.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = getCurrentCard();
      if (card) speakGerman(card.term);
    });

    dom.btnEditCard.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = getCurrentCard();
      if (card) openEditModal(card.id);
    });

    dom.btnTtsBackTerm.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = getCurrentCard();
      if (card) speakGerman(card.term);
    });

    dom.btnTtsExample.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = getCurrentCard();
      if (card && card.exampleDe) speakGerman(card.exampleDe);
    });

    dom.btnRepeat.addEventListener('click', () => submitFlashcardVerdict(false));
    dom.btnKnow.addEventListener('click', () => submitFlashcardVerdict(true));

    if (dom.btnLoadMoreCards) {
      dom.btnLoadMoreCards.addEventListener('click', handleLoadMoreCards);
    }
    dom.btnGotoQuiz.addEventListener('click', () => switchTab('quiz'));
    dom.btnGotoRecap.addEventListener('click', () => switchTab('recap'));
    dom.btnRestartDeck.addEventListener('click', () => {
      state.deckIndex = 0;
      state.isFlipped = false;
      renderFlashcard();
    });

    dom.btnEmptySync.addEventListener('click', () => switchTab('settings'));
    dom.btnEmptyDemo.addEventListener('click', loadDemoSession);

    bindFlashcardSwipe();

    // Desktop keyboard shortcuts (Edge)
    document.addEventListener('keydown', (e) => {
      if (dom.addModal && !dom.addModal.classList.contains('is-hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeAddCardModal();
        }
        return;
      }
      if (dom.pdfScopeModal && !dom.pdfScopeModal.classList.contains('is-hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeScopeModal();
        }
        return;
      }
      if (dom.editModal && !dom.editModal.classList.contains('is-hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeEditModal();
        }
        return;
      }
      if (state.activeTab !== 'flashcards') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      if (!getCurrentCard()) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        submitFlashcardVerdict(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        submitFlashcardVerdict(true);
      } else if (e.key.toLowerCase() === 's') {
        const card = getCurrentCard();
        if (card) speakGerman(card.term);
      }
    });

    // Quiz
    dom.btnQuizTts.addEventListener('click', () => {
      const card = state.quizCards[state.quizIndex];
      if (!card) return;
      const fullDe = card.exampleDe || String(card.quizSentence).replace('___', card.quizAnswer);
      speakGerman(fullDe);
    });

    dom.btnQuizNext.addEventListener('click', () => {
      state.quizIndex += 1;
      renderQuiz();
    });

    dom.btnQuizToRecap.addEventListener('click', () => switchTab('recap'));
    dom.btnQuizRestart.addEventListener('click', () => initQuiz());

    // Baza słówek (Vocabulary Browser)
    if (dom.btnRefreshVocab) {
      dom.btnRefreshVocab.addEventListener('click', () => fetchVocabulary(false));
    }
    if (dom.btnOpenAddCard) {
      dom.btnOpenAddCard.addEventListener('click', openAddCardModal);
    }
    if (dom.vocabSearchInput) {
      dom.vocabSearchInput.addEventListener('input', () => {
        state.vocabSearch = dom.vocabSearchInput.value || '';
        renderVocabBrowser();
      });
    }
    if (dom.vocabLessonFilter) {
      dom.vocabLessonFilter.addEventListener('change', () => {
        state.vocabLessonFilter = dom.vocabLessonFilter.value || '';
        renderVocabBrowser();
      });
    }
    if (dom.vocabBoxFilters) {
      dom.vocabBoxFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        const boxVal = pill.dataset.box || 'all';
        state.vocabBoxFilter = boxVal;
        dom.vocabBoxFilters.querySelectorAll('.filter-pill').forEach((btn) => {
          btn.classList.toggle('is-active', btn === pill);
        });
        renderVocabBrowser();
      });
    }
    if (dom.btnStudyFiltered) {
      dom.btnStudyFiltered.addEventListener('click', startStudyFilteredVocab);
    }

    // Add Custom Card (+ AI Autofill) Modal
    if (dom.btnCloseAddModal) {
      dom.btnCloseAddModal.addEventListener('click', closeAddCardModal);
    }
    if (dom.btnCancelAdd) {
      dom.btnCancelAdd.addEventListener('click', closeAddCardModal);
    }
    if (dom.addModal) {
      dom.addModal.addEventListener('click', (e) => {
        if (e.target === dom.addModal) closeAddCardModal();
      });
    }
    if (dom.btnAiAutofill) {
      dom.btnAiAutofill.addEventListener('click', handleAiAutofill);
    }
    if (dom.addCardForm) {
      dom.addCardForm.addEventListener('submit', handleSaveAddCard);
    }

    // Recap & Quizlet
    dom.btnTrickyDrill.addEventListener('click', startTrickyDrill);
    dom.btnToggleAllCards.addEventListener('click', () => {
      state.showAllCards = !state.showAllCards;
      const allCards = (state.session && Array.isArray(state.session.cards)) ? state.session.cards : [];
      renderAllCardsList(allCards);
    });
    dom.btnCopyQuizlet.addEventListener('click', copyQuizletTsv);

    // Edit Modal
    dom.btnCloseEditModal.addEventListener('click', closeEditModal);
    dom.btnCancelEdit.addEventListener('click', closeEditModal);
    dom.editModal.addEventListener('click', (e) => {
      if (e.target === dom.editModal) closeEditModal();
    });
    dom.editCardForm.addEventListener('submit', handleSaveCardEdit);
    dom.btnDeleteCard.addEventListener('click', handleDeleteCard);
    dom.btnToggleTsv.addEventListener('click', () => {
      dom.quizletFallbackWrap.classList.toggle('is-hidden');
    });

    // Scanned PDF Scope Picker Modal
    if (dom.btnRefreshDriveFiles) {
      dom.btnRefreshDriveFiles.addEventListener('click', () => fetchDriveFiles(false));
    }
    if (dom.btnGenerateMultiFiles) {
      dom.btnGenerateMultiFiles.addEventListener('click', generateFromSelectedDriveFiles);
    }
    if (dom.btnCloseScopeModal) {
      dom.btnCloseScopeModal.addEventListener('click', closeScopeModal);
    }
    if (dom.btnCancelScope) {
      dom.btnCancelScope.addEventListener('click', closeScopeModal);
    }
    if (dom.pdfScopeModal) {
      dom.pdfScopeModal.addEventListener('click', (e) => {
        if (e.target === dom.pdfScopeModal) closeScopeModal();
      });
    }
    if (dom.btnInspectPdf) {
      dom.btnInspectPdf.addEventListener('click', inspectSelectedFile);
    }
    if (dom.btnToggleAllSections) {
      dom.btnToggleAllSections.addEventListener('click', () => {
        const allSelected = state.scopeSections.length > 0 && state.selectedSectionIds.size === state.scopeSections.length;
        if (allSelected) {
          state.selectedSectionIds.clear();
        } else {
          state.scopeSections.forEach((s) => state.selectedSectionIds.add(s.id));
        }
        renderScopeSections(dom.scopeSummaryText.textContent);
      });
    }
    if (dom.inputCustomScope) {
      dom.inputCustomScope.addEventListener('input', updateScopeGenerateButtonLabel);
    }
    if (dom.btnGenerateScope) {
      dom.btnGenerateScope.addEventListener('click', generateFromSelectedScope);
    }

    // Settings
    dom.btnTogglePin.addEventListener('click', () => {
      const isPwd = dom.inputApiPin.type === 'password';
      dom.inputApiPin.type = isPwd ? 'text' : 'password';
      dom.btnTogglePin.textContent = isPwd ? 'Ukryj' : 'Pokaż';
    });

    dom.btnSaveSettings.addEventListener('click', saveApiSettings);
    dom.btnTestConnection.addEventListener('click', testConnection);
    dom.btnTriggerSync.addEventListener('click', triggerSyncNow);
    dom.btnFetchSession.addEventListener('click', () => fetchCurrentSession(false));
    dom.btnFlushQueue.addEventListener('click', () => flushReviewQueue(false));
    dom.inputPhoto.addEventListener('change', handlePhotoSelected);

    dom.btnThemeToggle.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    dom.btnLoadDemo.addEventListener('click', () => {
      loadDemoSession();
      switchTab('flashcards');
    });

    // Auto-flush offline queue when connection returns
    window.addEventListener('online', () => {
      flushReviewQueue(false);
    });
  }

  /* ------------------------------------------------------------------------
     Service Worker Registration & Bootstrap
     ------------------------------------------------------------------------ */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // Ignore SW registration failure on file:// or unsupported contexts
        });
      });
    }
  }

  function init() {
    // Restore preferences
    state.apiUrl = localStorage.getItem(STORAGE_KEYS.API_URL) || '';
    state.apiPin = localStorage.getItem(STORAGE_KEYS.API_PIN) || '';
    dom.inputApiUrl.value = state.apiUrl;
    dom.inputApiPin.value = state.apiPin;

    applyTheme(localStorage.getItem(STORAGE_KEYS.THEME) || 'dark');
    state.direction = localStorage.getItem(STORAGE_KEYS.DIRECTION) || 'DE_PL';
    dom.directionLabel.textContent = state.direction === 'DE_PL' ? 'DE → PL' : 'PL → DE';

    loadReviewQueue();
    bindEvents();
    registerServiceWorker();

    // Load cached real session if API is configured, else auto-load Demo immediately
    if (isApiConfigured()) {
      const cachedSession = safeReadJSON(STORAGE_KEYS.SESSION_CACHE, null);
      const cachedStats = safeReadJSON(STORAGE_KEYS.STATS_CACHE, null);
      const cachedSources = safeReadJSON(STORAGE_KEYS.SOURCES_CACHE, []);
      if (cachedSession && Array.isArray(cachedSession.cards) && cachedSession.cards.length > 0) {
        applySessionData(cachedSession, cachedStats, false, cachedSources);
      } else {
        applySessionData({ date: '', mode: 'empty', lessonTitle: 'Łączenie z serwerem...', sources: [], cards: [] }, cachedStats, false, cachedSources);
      }
      fetchCurrentSession(true);
      fetchDriveFiles(true);
      flushReviewQueue(true);
    } else {
      loadDemoSession();
    }
  }

  init();
})();
