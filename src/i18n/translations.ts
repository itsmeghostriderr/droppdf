import { TOOL_COUNT } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';

export type UiLanguage = 'en' | 'gu' | 'hi';

export interface TranslationPack {
  privacyBadge: string;
  navTools: string;
  navResults: string;
  navSettings: string;
  navGuide: string;
  navDocs: string;
  installApp: string;
  dropHubTitle: string;
  dropHubSubtitle: string;
  dropHubButton: string;
  dropHubShortcut: string;
  ringHint: string;
  ringCancel: string;
  ringAllTools: string;
  recentResults: string;
  emptyResults: string;
  download: string;
  preview: string;
  clearAll: string;
  backHome: string;
  runTool: string;
  cancel: string;
  processing: string;
  addMoreFiles: string;
  originalsUntouched: string;
  settingsTitle: string;
  themeLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  languageLabel: string;
  autoDownloadLabel: string;
  ocrPacksLabel: string;
  ocrPacksHint: string;
  downloadPack: string;
  packCached: string;
  onboardingStep1Title: string;
  onboardingStep1Body: string;
  onboardingStep2Title: string;
  onboardingStep2Body: string;
  onboardingStep3Title: string;
  onboardingStep3Body: string;
  next: string;
  gotIt: string;
  categories: Record<string, string>;
  tools: Partial<Record<ToolId, { name: string; description: string }>>;
  landing: {
    navDemo: string;
    navDownload: string;
    navFaq: string;
    openApp: string;
    heroTitle: string;
    heroSub: string;
    primaryCta: string;
    secondaryCta: string;
    tryBelow: string;
    heroMeta: string;
    ringHeading: string;
    demoHeading: string;
    demoSub: string;
    privacyEyebrow: string;
    offlineProofTitle: string;
    toolsSectionTitle: string;
    safeTitle: string;
    freeTitle: string;
    faqTitle: string;
  };
  fileLimits: {
    strongTitle: string;
    hardTitle: string;
    continueAnyway: string;
    chooseSmaller: string;
    splitFirst: string;
    getWindowsApp: string;
    close: string;
    oomFallback: string;
    closeOtherTabs: string;
  };
  bgRemoval: {
    qualityLabel: string;
    preserveRes: string;
    preserveResHint: string;
    runBtn: string;
    rerunBtn: string;
    downloadPackBtn: string;
    bundledReady: string;
    optionalPack: string;
    fallbackNotice: string;
    maskControlsTitle: string;
    thresholdLabel: string;
    keepMore: string;
    removeMore: string;
    featherLabel: string;
    edgeShiftLabel: string;
    fillHolesLabel: string;
    removeSpecksLabel: string;
    defringeLabel: string;
    touchUpTitle: string;
    restoreBrush: string;
    eraseBrush: string;
    panTool: string;
    brushSize: string;
    brushHardness: string;
    beforeAfter: string;
    zoom: string;
    undo: string;
    redo: string;
    resetMask: string;
    exportTitle: string;
    bgModeLabel: string;
    bgTransparent: string;
    bgWhite: string;
    bgSolid: string;
    bgBlurred: string;
    formatLabel: string;
    qualityExportLabel: string;
    outputSize: string;
    downloadOutput: string;
    exporting: string;
    noMaskYet: string;
    offlinePacksTitle: string;
  };
  base64: {
    tabEncode: string;
    tabDecode: string;
    chooseAnyFile: string;
    outputFormat: string;
    plainB64: string;
    dataUri: string;
    lineWrapping: string;
    singleLine: string;
    wrap76: string;
    urlSafe: string;
    encodeBtn: string;
    decodeBtn: string;
    copyBtn: string;
    copied: string;
    downloadTxt: string;
    loadTxt: string;
    pastePlaceholder: string;
    originalSize: string;
    encodedSize: string;
    detectedMime: string;
    suggestedName: string;
    previewLabel: string;
    downloadFile: string;
    clearBtn: string;
    invalidInput: string;
    emptyHint: string;
    truncatedNotice: string;
  };
  docConvert: {
    pdfToWordMode: string;
    modeAuto: string;
    modeEditable: string;
    modeHybrid: string;
    modeExact: string;
    modePlain: string;
    keepImagesSeparate: string;
    keepScanImage: string;
    perPageOverrides: string;
    perPagePlaceholder: string;
    runVisualCheck: string;
    pdfToWordHonest: string;
    officeMode: string;
    officeSelectable: string;
    officeExact: string;
    officeDpi: string;
    addSearchableOcr: string;
    excelOptions: string;
    fitOnePageWide: string;
    repeatHeaderRow: string;
    showGridlines: string;
    orientation: string;
    orientAuto: string;
    orientPortrait: string;
    orientLandscape: string;
    sheetPicker: string;
    allSheetsSelected: string;
    officeHonest: string;
    fidelityTitle: string;
    fidelitySimilarity: string;
    fidelityPages: string;
    fidelityWords: string;
    fidelityImages: string;
    fidelityTables: string;
    fidelityBackgrounds: string;
    fidelityWatermarksHeader: string;
    fidelityOcrPages: string;
    fidelityFallbackPages: string;
    fidelityFontsSub: string;
    fidelityColPage: string;
    fidelityColMode: string;
    fidelityColScore: string;
  };
  workspace: {
    newFile: string;
    addMore: string;
    startNewList: string;
    recent: string;
    noCompatibleRecents: string;
    remove: string;
    fileNotFound: string;
    pagesLabel: string;
    continueWithResult: string;
    resultLoadedNotice: string;
    autoUseResultLabel: string;
    recentFilesTitle: string;
    clearRecentFiles: string;
    recentsDesktopHint: string;
    recentsWebHint: string;
    dropHint: string;
    acceptedLabel: string;
    currentFilesLabel: string;
  };
  ringExtra: {
    convertImagesTo: string;
    askEachTime: string;
    qualityLabel: string;
    jpgBgLabel: string;
    rememberLastOptions: string;
    rememberNeverPasswords: string;
    inputModeTitle: string;
    modeQuick: string;
    modeOpenInApp: string;
    modeDefaults: string;
    multiFileTitle: string;
    multiPdfs: string;
    multiImages: string;
    multiMixed: string;
    multiOffice: string;
    popoverStateLabel: string;
    focusResultLabel: string;
    lastOptionNamesLabel: string;
    lastOpenInAppLabel: string;
  };
  encode: {
    navLabel: string;
    bannerText: string;
    searchPlaceholder: string;
    historyLabel: string;
    backToApp: string;
    offlineTitle: string;
    offlineBody: string;
    retryBtn: string;
    externalTitle: string;
    externalBody: string;
    copyLink: string;
    openInBrowser: string;
    landingOfflineNote: string;
  };
  notFound: {
    title: string;
    body: string;
    searchPlaceholder: string;
    noMatches: string;
    popularHeading: string;
    backHome: string;
    contactHint: string;
  };
  downloadPage: {
    title: string;
    body: string;
    installersHeading: string;
    webAppHeading: string;
    verifyHeading: string;
    smartScreenHeading: string;
    desktopTitle: string;
    desktopBody: string;
    privacyTitle: string;
    privacyBody: string;
    popularToolsTitle: string;
  };
  toolPage: {
    neverLeaves: string;
    acceptedTypes: string;
    sizeGuidance: string;
    howToTitle: string;
    tipsTitle: string;
    limitsTitle: string;
    faqTitle: string;
    ringPromoTitle: string;
    relatedTitle: string;
  };
  support: {
    buttonLabel: string;
    modalTitle: string;
    honestMessage: string;
    bmacButton: string;
    bmacHint: string;
    bmacOfflineHint: string;
    upiTitle: string;
    upiHint: string;
    upiAmountLabel: string;
    upiHonestLine: string;
    upiQrAlt: string;
    outsideIndiaComingSoon: string;
    copyUpi: string;
    copied: string;
    openUpiApp: string;
    noMethodsYet: string;
    desktopOpenHint: string;
    copyLink: string;
    nudgeText: string;
    nudgeCta: string;
    nudgeDismiss: string;
    nudgeDontShow: string;
  };
  footer: {
    privacy: string;
    terms: string;
    about: string;
    contact: string;
    localLine: string;
    noTrackingLine: string;
  };
  privacyPage: {
    title: string;
    intro: string;
    templateNotice: string;
    lastUpdatedLabel: string;
    advertisingTitle: string;
    donationsTitle: string;
    donationsBody: string;
  };
  termsPage: {
    title: string;
    intro: string;
  };
  aboutPage: {
    title: string;
    intro: string;
  };
  contactPage: {
    title: string;
    intro: string;
    emailHeading: string;
    emailIntro: string;
    emailPlaceholderNote: string;
    copyEmail: string;
    copied: string;
    whatToWriteHeading: string;
    whatToWriteItems: [string, string, string, string];
    replyTimeNote: string;
    supportHeading: string;
  };
  a11y: {
    skipToContent: string;
  };
  pwa: {
    updateReady: string;
    refresh: string;
    installExplain: string;
  };
}

export const TRANSLATIONS: Record<UiLanguage, TranslationPack> = {
  en: {
    privacyBadge: '100% Offline • Local Processing',
    navTools: 'Tools',
    navResults: 'Results',
    navSettings: 'Settings',
    navGuide: 'Quick Tour',
    navDocs: 'Docs',
    installApp: 'Install App',
    dropHubTitle: 'Drop PDFs, images, or Office files anywhere',
    dropHubSubtitle:
      'Drag files onto this window to open the radial tool ring at your cursor, or pick a tool below. Everything runs locally on your device.',
    dropHubButton: 'Choose Files',
    dropHubShortcut: 'Press Ctrl+Shift+D for quick ring',
    ringHint: 'Pick a tool for dropped files',
    ringCancel: 'Close (Esc)',
    ringAllTools: `All ${TOOL_COUNT} Tools`,
    recentResults: 'Recent Results',
    emptyResults: 'Processed files appear here for preview and download.',
    download: 'Download',
    preview: 'Preview',
    clearAll: 'Clear History',
    backHome: 'All Tools',
    runTool: 'Process Files',
    cancel: 'Cancel',
    processing: 'Processing locally...',
    addMoreFiles: 'Add Files',
    originalsUntouched: 'Originals are never overwritten — output saves as a new file.',
    settingsTitle: 'Preferences & Offline Packs',
    themeLabel: 'Appearance',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    languageLabel: 'Interface Language',
    autoDownloadLabel: 'Automatically download single output files',
    ocrPacksLabel: 'Offline OCR Language Packs',
    ocrPacksHint:
      'OCR packs download once on first use and are cached locally so recognition works offline afterwards.',
    downloadPack: 'Cache Pack',
    packCached: 'Cached Offline',
    onboardingStep1Title: '1. Drop anywhere for the Ring',
    onboardingStep1Body:
      'Drag any PDF, image, or Office document onto the window—a radial ring of matching tools opens right at your cursor.',
    onboardingStep2Title: `2. ${TOOL_COUNT} Local PDF & Image Tools`,
    onboardingStep2Body:
      'Merge, split, compress, OCR, sign, convert to Word/Excel, or strip image EXIF & backgrounds with zero cloud uploads.',
    onboardingStep3Title: '3. Originals stay untouched',
    onboardingStep3Body:
      'Every operation creates a cleanly named output file. Install as a desktop PWA or use Ctrl+Shift+D anytime.',
    next: 'Next',
    gotIt: 'Start Using DropPDF',
    categories: {
      'cat.organize': 'Organize',
      'cat.convertToPdf': 'Convert to PDF',
      'cat.convertFromPdf': 'Convert from PDF',
      'cat.editSecure': 'Edit & Secure',
      'cat.images': 'Images',
    },
    tools: {},
    landing: {
      navDemo: 'Demo',
      navDownload: 'Download',
      navFaq: 'FAQ',
      openApp: 'Open App',
      heroTitle: "Drop it. Don't upload it.",
      heroSub: 'Merge, compress, convert and sign PDFs in your browser. Your files never leave your device.',
      primaryCta: 'Use free in browser',
      secondaryCta: 'Get the desktop Ring app',
      tryBelow: 'Try it below',
      heroMeta: 'Free · No account · Works offline after the first load',
      ringHeading: 'Desktop Ring app',
      demoHeading: 'Try it: Pick up the page',
      demoSub: 'Pick up the sample file and drop it onto any tool in the ring around your pointer.',
      privacyEyebrow: 'Verify it yourself',
      offlineProofTitle: 'Your files never leave your device',
      toolsSectionTitle: `All ${TOOL_COUNT} tools`,
      safeTitle: 'Safe by design',
      freeTitle: 'Free and offline',
      faqTitle: 'Frequently asked questions',
    },
    fileLimits: {
      strongTitle: 'Large file warning',
      hardTitle: 'File is too large for the browser',
      continueAnyway: 'Continue anyway',
      chooseSmaller: 'Choose a smaller file',
      splitFirst: 'Split PDF first',
      getWindowsApp: 'Get the Windows app',
      close: 'Close',
      oomFallback:
        'Not enough memory for this file in the browser. Close other tabs, split the PDF first, or use the Windows desktop app.',
      closeOtherTabs: 'Close other tabs first for best stability.',
    },
    bgRemoval: {
      qualityLabel: 'Segmentation Quality',
      preserveRes: 'Preserve original resolution',
      preserveResHint: 'Upscales the alpha mask onto full original pixels (honors EXIF orientation).',
      runBtn: 'Remove Background',
      rerunBtn: 'Re-run Model',
      downloadPackBtn: 'Download Pack',
      bundledReady: 'Bundled offline',
      optionalPack: 'Optional download',
      fallbackNotice: 'Selected model is not cached locally yet. Using bundled Fast (isnet_quint8) so it works offline now.',
      maskControlsTitle: 'Refine Mask (Live)',
      thresholdLabel: 'Keep more / Remove more',
      keepMore: 'Keep more',
      removeMore: 'Remove more',
      featherLabel: 'Edge softness (feather)',
      edgeShiftLabel: 'Edge shift (erode / dilate)',
      fillHolesLabel: 'Fill small holes',
      removeSpecksLabel: 'Remove small specks',
      defringeLabel: 'Defringe (remove halo)',
      touchUpTitle: 'Manual Touch-Up',
      restoreBrush: 'Restore',
      eraseBrush: 'Erase',
      panTool: 'Pan',
      brushSize: 'Brush size',
      brushHardness: 'Hardness',
      beforeAfter: 'Before / After',
      zoom: 'Zoom',
      undo: 'Undo',
      redo: 'Redo',
      resetMask: 'Reset',
      exportTitle: 'Export',
      bgModeLabel: 'Background',
      bgTransparent: 'Transparent',
      bgWhite: 'White',
      bgSolid: 'Solid color',
      bgBlurred: 'Blurred original',
      formatLabel: 'Format',
      qualityExportLabel: 'Quality',
      outputSize: 'Output size',
      downloadOutput: 'Download Result',
      exporting: 'Encoding...',
      noMaskYet: 'Click "Remove Background" to extract the full-resolution mask, then fine-tune edges or paint with Restore/Erase brushes.',
      offlinePacksTitle: 'Background Removal Model Packs',
    },
    base64: {
      tabEncode: 'File to Base64',
      tabDecode: 'Base64 to File',
      chooseAnyFile: 'Choose any file (*/*)',
      outputFormat: 'Output format',
      plainB64: 'Plain Base64',
      dataUri: 'Data URI (data:...;base64,)',
      lineWrapping: 'Line wrapping',
      singleLine: 'Single line',
      wrap76: 'Wrapped (76 chars)',
      urlSafe: 'URL-safe (- and _, no padding)',
      encodeBtn: 'Encode to Base64',
      decodeBtn: 'Decode to File',
      copyBtn: 'Copy Base64',
      copied: 'Copied!',
      downloadTxt: 'Download .txt',
      loadTxt: 'Load .txt file',
      pastePlaceholder: 'Paste plain Base64, URL-safe Base64, or a data:...;base64,... URI here...',
      originalSize: 'Original size',
      encodedSize: 'Base64 size',
      detectedMime: 'Detected MIME type',
      suggestedName: 'Output filename',
      previewLabel: 'Preview',
      downloadFile: 'Download File',
      clearBtn: 'Clear',
      invalidInput: 'Invalid Base64 input.',
      emptyHint: 'Drop or pick any file to encode locally inside a Web Worker.',
      truncatedNotice: 'Showing first 25,000 characters for smooth editing. Copy and Download .txt include the full output.',
    },
    docConvert: {
      pdfToWordMode: 'Conversion Mode',
      modeAuto: 'Auto (Recommended)',
      modeEditable: 'Editable Layout',
      modeHybrid: 'Hybrid (Keep Design)',
      modeExact: 'Exact Layout',
      modePlain: 'Plain Text',
      keepImagesSeparate: 'Keep images as separate editable pictures',
      keepScanImage: 'Keep original scan image behind OCR text',
      perPageOverrides: 'Per-page overrides (optional)',
      perPagePlaceholder: 'e.g. 1:hybrid, 2:editable, 3:exact',
      runVisualCheck: 'Run visual similarity check after conversion',
      pdfToWordHonest: 'Word cannot be pixel-perfect for every PDF inside a browser. Hybrid keeps backgrounds & logos behind editable text; Editable creates flowing paragraphs & tables; Exact pins text coordinates. A future native Windows engine improves fidelity further.',
      officeMode: 'PDF Mode',
      officeSelectable: 'Selectable Text',
      officeExact: 'Exact Look (Image)',
      officeDpi: 'Render DPI',
      addSearchableOcr: 'Add searchable OCR text layer (for Exact pages)',
      excelOptions: 'Spreadsheet Page Setup',
      fitOnePageWide: 'Fit sheet to one page wide',
      repeatHeaderRow: 'Repeat header row on print pages',
      showGridlines: 'Show gridlines',
      orientation: 'Orientation',
      orientAuto: 'Auto',
      orientPortrait: 'Portrait',
      orientLandscape: 'Landscape',
      sheetPicker: 'Sheets to export',
      allSheetsSelected: 'All sheets selected by default',
      officeHonest: 'Rendered locally with docx-preview and bundled Noto/Liberation fonts (no CDN). Pages with Gujarati/Hindi shaping or complex CSS effects auto-switch to Exact look. A future native Windows LibreOffice engine gives closer Office parity.',
      fidelityTitle: 'Conversion Fidelity Report',
      fidelitySimilarity: 'Visual similarity',
      fidelityPages: 'Pages',
      fidelityWords: 'Words (out / src)',
      fidelityImages: 'Images',
      fidelityTables: 'Tables',
      fidelityBackgrounds: 'Background layers',
      fidelityWatermarksHeader: 'Watermarks moved to header',
      fidelityOcrPages: 'OCR pages',
      fidelityFallbackPages: 'Auto-switched to Exact',
      fidelityFontsSub: 'Fonts substituted',
      fidelityColPage: 'Page',
      fidelityColMode: 'Mode',
      fidelityColScore: 'Similarity',
    },
    workspace: {
      newFile: 'New file',
      addMore: 'Add more',
      startNewList: 'Start new list',
      recent: 'Recent',
      noCompatibleRecents: 'No compatible recent files',
      remove: 'Remove',
      fileNotFound: 'File not found',
      pagesLabel: 'pages',
      continueWithResult: 'Continue with this result',
      resultLoadedNotice: 'Loaded as current working file',
      autoUseResultLabel: 'Use the result as the current file automatically',
      recentFilesTitle: 'Recent files',
      clearRecentFiles: 'Clear recent files',
      recentsDesktopHint: 'Saved locally as file paths and names only (never copies your files).',
      recentsWebHint: 'Kept in memory only in the browser and cleared when you reload the page.',
      dropHint: 'Click to choose or drop files anywhere',
      acceptedLabel: 'Accepted',
      currentFilesLabel: 'Input Files',
    },
    ringExtra: {
      convertImagesTo: 'Convert images to',
      askEachTime: 'Ask each time',
      qualityLabel: 'JPG / WebP quality',
      jpgBgLabel: 'Background color for transparent → JPG',
      rememberLastOptions: 'Remember last used options',
      rememberNeverPasswords: 'Passwords are never remembered or logged.',
      inputModeTitle: 'Per-tool Input Mode',
      modeQuick: 'Quick (in ring)',
      modeOpenInApp: 'Open in app',
      modeDefaults: 'Run with defaults',
      multiFileTitle: 'When several files are selected, show only these tools',
      multiPdfs: '2 or more PDFs',
      multiImages: '2 or more images',
      multiMixed: 'PDFs and images mixed',
      multiOffice: 'Several Word / Excel files',
      popoverStateLabel: 'Popover state',
      focusResultLabel: 'Focus result',
      lastOptionNamesLabel: 'Last tool option names',
      lastOpenInAppLabel: 'Last open-in-app event',
    },
    encode: {
      navLabel: 'Encode',
      bannerText:
        'Encode tools run on the website, so you need an internet connection to open this page. We do not store or upload what you type or drop. Everything is processed in your browser on your device.',
      searchPlaceholder: 'Filter Base64 tools, learn & guides...',
      historyLabel: 'History',
      backToApp: 'Back to App',
      offlineTitle: 'Internet connection needed',
      offlineBody:
        'The Encode tools need an internet connection to open. Everything else in DropPDF works offline.',
      retryBtn: 'Retry',
      externalTitle: 'Open Encode Toolkit on the website',
      externalBody:
        'The Base64 Encode toolkit lives on the DropPDF website and needs an internet connection to open. Your inputs stay on your device.',
      copyLink: 'Copy link',
      openInBrowser: 'Open in browser',
      landingOfflineNote: `Every one of the ${TOOL_COUNT} tools works offline. The Encode toolkit is a website page and needs an internet connection to open.`,
    },
    notFound: {
      title: 'Page not found',
      body: 'That address does not match a DropPDF page or tool. Search below or jump to a popular tool.',
      searchPlaceholder: 'Search tools, docs, or Encode utilities...',
      noMatches: 'No matching pages found. Try searching for merge, compress, OCR, or Base64.',
      popularHeading: 'Popular tools',
      backHome: 'Back to Home',
      contactHint: 'Still stuck? Email',
    },
    downloadPage: {
      title: 'Download DropPDF',
      body: 'Install the free DropPDF desktop app for Windows or Linux, or install the offline web app in your browser. Every file stays on your device.',
      installersHeading: 'Desktop installers',
      webAppHeading: 'Install as web app',
      verifyHeading: 'How to verify your download',
      smartScreenHeading: 'Windows SmartScreen prompt',
      desktopTitle: 'Windows requirements',
      desktopBody: 'Drag any PDF, image, or Office document straight into the radial tool ring or press Ctrl+Shift+D from any folder window.',
      privacyTitle: '100% local & private',
      privacyBody: 'No account, no cloud upload, no tracking, and no cookies. All 22 core tools work completely offline after install.',
      popularToolsTitle: 'Or use online right now',
    },
    toolPage: {
      neverLeaves: 'Your files never leave your device',
      acceptedTypes: 'Accepted',
      sizeGuidance: 'Size guidance',
      howToTitle: 'How to use',
      tipsTitle: 'Tips',
      limitsTitle: 'Limits',
      faqTitle: 'Common questions',
      ringPromoTitle: 'Do this often? Get the desktop Ring app: right-click any file, pick a tool, done.',
      relatedTitle: 'More tools in this category',
    },
    support: {
      buttonLabel: 'Support DropPDF',
      modalTitle: 'Support DropPDF',
      honestMessage: 'DropPDF is free. If it saved you time, a coffee keeps it going. No account, no pressure.',
      bmacButton: 'Buy Me a Coffee',
      bmacHint: 'Support from anywhere in the world (card or PayPal)',
      bmacOfflineHint: 'This option needs an internet connection.',
      upiTitle: 'Pay with UPI',
      upiHint: 'Scan with any UPI app (GPay, PhonePe, Paytm, BHIM) and enter any amount',
      upiAmountLabel: 'Optional amount (opens in your UPI app)',
      upiHonestLine: "Payments go directly to the developer's bank through UPI. DropPDF does not see or store any payment data.",
      upiQrAlt: 'UPI QR code for',
      outsideIndiaComingSoon: 'Outside India? An international option is coming soon.',
      copyUpi: 'Copy UPI ID',
      copied: 'Copied',
      openUpiApp: 'Pay with UPI app',
      noMethodsYet: 'Direct support links are being finalized and will appear here once active. Thank you for using DropPDF.',
      desktopOpenHint: 'Copy the link below and open it in your browser to support DropPDF.',
      copyLink: 'Copy link',
      nudgeText: 'Was this useful?',
      nudgeCta: 'Support DropPDF',
      nudgeDismiss: 'Dismiss',
      nudgeDontShow: "Don't show again",
    },
    footer: {
      privacy: 'Privacy',
      terms: 'Terms',
      about: 'About',
      contact: 'Contact',
      localLine: 'Privacy: 100% local processing',
      noTrackingLine: 'No cookies. No tracking.',
    },
    privacyPage: {
      title: 'Privacy Policy',
      intro: 'DropPDF is built so your documents stay on your own computer or phone. Every PDF, OCR, Office, and image tool runs locally in your browser or desktop app without uploading your files.',
      templateNotice: 'Note: This privacy policy is a draft template prepared for review before public launch. Review every section against your final setup.',
      lastUpdatedLabel: 'Last updated',
      advertisingTitle: 'Advertising',
      donationsTitle: 'Optional donations & public UPI ID',
      donationsBody: 'Donations are completely optional. Buy Me a Coffee is a third-party service with its own privacy policy; DropPDF loads no scripts, widgets, images, or iframes from it and receives no payment data. UPI payments go directly through your UPI app to the developer’s bank—DropPDF does not process, see, or collect any payment data. The UPI ID shown on the site is intentionally public.',
    },
    termsPage: {
      title: 'Terms of Use',
      intro: 'By using DropPDF on the web or as a desktop app, you agree to these plain-language terms. DropPDF is provided free of charge to help you work on documents locally.',
    },
    aboutPage: {
      title: 'About DropPDF',
      intro: 'DropPDF exists because everyday document chores—merging a few pages, shrinking a scan, signing a form—should never require uploading private files to a stranger’s server.',
    },
    contactPage: {
      title: 'Contact & Feedback',
      intro: 'Have a question, found a bug, or want to suggest an improvement? Reach out directly by email. There are no accounts, forms, or tracking tickets here.',
      emailHeading: 'Email',
      emailIntro: 'Send questions, suggestions, or bug reports directly to:',
      emailPlaceholderNote: 'The public contact email address is being finalized and will be listed here once active.',
      copyEmail: 'Copy email',
      copied: 'Copied',
      whatToWriteHeading: 'Helpful details to include',
      whatToWriteItems: [
        'The tool name you were using',
        'What happened (and any error message shown)',
        'Your browser or Windows version',
        'Do not attach personal or sensitive files',
      ],
      replyTimeNote: 'Every message is read personally as time allows, though reply times vary and no fixed response window is promised.',
      supportHeading: 'Support DropPDF',
    },
    a11y: {
      skipToContent: 'Skip to content',
    },
    pwa: {
      updateReady: 'A new version is ready, refresh',
      refresh: 'Refresh',
      installExplain: 'Adds DropPDF to your desktop or Home Screen so it opens in its own window without browser bars and works offline.',
    },
  },
  gu: {
    privacyBadge: '100% ઑફલાઇન • લોકલ પ્રોસેસિંગ',
    navTools: 'ટૂલ્સ',
    navResults: 'પરિણામો',
    navSettings: 'સેટિંગ્સ',
    navGuide: 'માર્ગદર્શિકા',
    navDocs: 'ડોક્સ',
    installApp: 'એપ ઇન્સ્ટોલ કરો',
    dropHubTitle: 'PDF, ઇમેજ અથવા Office ફાઇલો ગમે ત્યાં ડ્રોપ કરો',
    dropHubSubtitle:
      'તમારા કર્સર પર રેડિયલ ટૂલ રિંગ ખોલવા માટે ફાઇલો ખેંચો અથવા નીચેથી ટૂલ પસંદ કરો. બધું તમારા ઉપકરણ પર જ ચાલે છે.',
    dropHubButton: 'ફાઇલો પસંદ કરો',
    dropHubShortcut: 'ઝડપી રિંગ માટે Ctrl+Shift+D દબાવો',
    ringHint: 'ફાઇલો માટે ટૂલ પસંદ કરો',
    ringCancel: 'બંધ કરો (Esc)',
    ringAllTools: `બધા ${TOOL_COUNT} ટૂલ્સ`,
    recentResults: 'તાજેતરના પરિણામો',
    emptyResults: 'પ્રક્રિયા કરેલી ફાઇલો પૂર્વાવલોકન અને ડાઉનલોડ માટે અહીં દેખાશે.',
    download: 'ડાઉનલોડ',
    preview: 'પૂર્વાવલોકન',
    clearAll: 'ઇતિહાસ સાફ કરો',
    backHome: 'બધા ટૂલ્સ',
    runTool: 'ફાઇલ પ્રોસેસ કરો',
    cancel: 'રદ કરો',
    processing: 'લોકલ પ્રોસેસિંગ ચાલુ છે...',
    addMoreFiles: 'ફાઇલો ઉમેરો',
    originalsUntouched: 'મૂળ ફાઇલો ક્યારેય બદલાતી નથી — આઉટપુટ નવી ફાઇલ તરીકે બને છે.',
    settingsTitle: 'પસંદગીઓ અને ઑફલાઇન પેક',
    themeLabel: 'થીમ',
    themeSystem: 'સિસ્ટમ',
    themeLight: 'લાઇટ',
    themeDark: 'ડાર્ક',
    languageLabel: 'ભાષા',
    autoDownloadLabel: 'સિંગલ આઉટપુટ ફાઇલ આપમેળે ડાઉનલોડ કરો',
    ocrPacksLabel: 'ઑફલાઇન OCR ભાષા પેક',
    ocrPacksHint:
      'OCR પેક પ્રથમ ઉપયોગ પર ડાઉનલોડ થાય છે અને પછી ઑફલાઇન ઉપયોગ માટે કેશ થાય છે.',
    downloadPack: 'પેક સેવ કરો',
    packCached: 'ઑફલાઇન તૈયાર',
    onboardingStep1Title: '1. રિંગ માટે ગમે ત્યાં ડ્રોપ કરો',
    onboardingStep1Body:
      'વિન્ડો પર કોઈપણ PDF, ઇમેજ અથવા Office ફાઇલ ડ્રોપ કરો — કર્સર પાસે ટૂલ રિંગ ખુલશે.',
    onboardingStep2Title: `2. ${TOOL_COUNT} લોકલ PDF અને ઇમેજ ટૂલ્સ`,
    onboardingStep2Body:
      'મર્જ, સ્પ્લિટ, કોમ્પ્રેસ, OCR, સાઇન અથવા Word/Excel રૂપાંતરણ ક્લાઉડ વગર કરો.',
    onboardingStep3Title: '3. મૂળ ફાઇલો સુરક્ષિત રહે છે',
    onboardingStep3Body:
      'દરેક ટૂલ નવી ફાઇલ બનાવે છે. ગમે ત્યારે Ctrl+Shift+D વાપરી શકાય છે.',
    next: 'આગળ',
    gotIt: 'શરૂ કરો',
    categories: {
      'cat.organize': 'વ્યવસ્થિત કરો',
      'cat.convertToPdf': 'PDF માં ફેરવો',
      'cat.convertFromPdf': 'PDF માંથી ફેરવો',
      'cat.editSecure': 'એડિટ અને સુરક્ષા',
      'cat.images': 'ઇમેજ ટૂલ્સ',
    },
    tools: {
      merge: { name: 'PDF મર્જ કરો', description: 'બહુવિધ PDF ફાઇલોને ક્રમમાં જોડો.' },
      split: { name: 'PDF સ્પ્લિટ કરો', description: 'પેજ રેન્જ અથવા દરેક પેજ અલગ કરો.' },
      rotate: { name: 'પેજ ફેરવો', description: 'પેજને 90, 180 અથવા 270 ડિગ્રી ફેરવો.' },
      compress: { name: 'PDF કોમ્પ્રેસ', description: 'ફાઇલનું કદ ઓછું કરો.' },
      ocr: { name: 'OCR (સર્ચેબલ PDF)', description: 'અંગ્રેજી, હિન્દી અને ગુજરાતી લખાણ ઓળખો.' },
    },
    landing: {
      navDemo: 'ડેમો',
      navDownload: 'ડાઉનલોડ',
      navFaq: 'પ્રશ્નો',
      openApp: 'એપ ખોલો',
      heroTitle: 'ડ્રોપ કરો. અપલોડ નહીં.',
      heroSub: 'તમારા બ્રાઉઝરમાં PDF મર્જ, કોમ્પ્રેસ, કન્વર્ટ અને સાઇન કરો. તમારી ફાઇલો ક્યારેય તમારા ડિવાઇસ બહાર જતી નથી.',
      primaryCta: 'બ્રાઉઝરમાં મફત વાપરો',
      secondaryCta: 'ડેસ્કટોપ Ring એપ મેળવો',
      tryBelow: 'નીચે અજમાવો',
      heroMeta: 'મફત · એકાઉન્ટ વગર · પ્રથમ લોડ પછી ઑફલાઇન ચાલે છે',
      ringHeading: 'ડેસ્કટોપ Ring એપ',
      demoHeading: 'અજમાવો: પેજ ઉપાડો',
      demoSub: 'નમૂના ફાઇલને ઉપાડીને કર્સરની આસપાસની રિંગમાં કોઈપણ ટૂલ પર મૂકો.',
      privacyEyebrow: 'જાતે ચકાસો',
      offlineProofTitle: 'તમારી ફાઇલો ક્યારેય ડિવાઇસ બહાર જતી નથી',
      toolsSectionTitle: `બધા ${TOOL_COUNT} ટૂલ્સ`,
      safeTitle: 'ડિઝાઇનથી સુરક્ષિત',
      freeTitle: 'મફત અને ઑફલાઇન',
      faqTitle: 'વારંવાર પૂછાતા પ્રશ્નો',
    },
    fileLimits: {
      strongTitle: 'મોટી ફાઇલની ચેતવણી',
      hardTitle: 'ફાઇલ બ્રાઉઝર માટે બહુ મોટી છે',
      continueAnyway: 'તો પણ આગળ વધો',
      chooseSmaller: 'નાની ફાઇલ પસંદ કરો',
      splitFirst: 'પહેલા PDF સ્પ્લિટ કરો',
      getWindowsApp: 'Windows એપ મેળવો',
      close: 'બંધ કરો',
      oomFallback:
        'બ્રાઉઝરમાં આ ફાઇલ માટે પૂરતી મેમરી નથી. બીજા ટેબ બંધ કરો, પહેલા PDF સ્પ્લિટ કરો અથવા Windows એપ વાપરો.',
      closeOtherTabs: 'સારી સ્થિરતા માટે પહેલા બીજા ટેબ બંધ કરો.',
    },
    bgRemoval: {
      qualityLabel: 'સેગ્મેન્ટેશન ગુણવત્તા',
      preserveRes: 'મૂળ રિઝોલ્યુશન જાળવો',
      preserveResHint: 'માસ્કને મૂળ પિક્સેલ્સ પર અપસ્કેલ કરે છે (EXIF દિશા સાથે).',
      runBtn: 'બેકગ્રાઉન્ડ હટાવો',
      rerunBtn: 'ફરી ચલાવો',
      downloadPackBtn: 'પેક ડાઉનલોડ કરો',
      bundledReady: 'ઑફલાઇન તૈયાર',
      optionalPack: 'વૈકલ્પિક ડાઉનલોડ',
      fallbackNotice: 'પસંદ કરેલ મોડલ હાલમાં કેશ નથી. ઑફલાઇન Fast (isnet_quint8) વપરાશે.',
      maskControlsTitle: 'માસ્ક સુધારો (લાઇવ)',
      thresholdLabel: 'વધુ રાખો / વધુ હટાવો',
      keepMore: 'વધુ રાખો',
      removeMore: 'વધુ હટાવો',
      featherLabel: 'કિનારીની નરમાઈ',
      edgeShiftLabel: 'કિનારી શિફ્ટ (erode / dilate)',
      fillHolesLabel: 'નાના કાણા ભરો',
      removeSpecksLabel: 'નાના ડાઘ હટાવો',
      defringeLabel: 'કિનારીનો રંગ સાફ કરો (Defringe)',
      touchUpTitle: 'મેન્યુઅલ ટચ-અપ',
      restoreBrush: 'પાછું લાવો',
      eraseBrush: 'ભૂંસો',
      panTool: 'ખસેડો',
      brushSize: 'બ્રશ કદ',
      brushHardness: 'કઠિનતા',
      beforeAfter: 'પહેલાં / પછી',
      zoom: 'ઝૂમ',
      undo: 'પૂર્વવત્',
      redo: 'ફરી કરો',
      resetMask: 'રીસેટ',
      exportTitle: 'એક્સપોર્ટ',
      bgModeLabel: 'બેકગ્રાઉન્ડ',
      bgTransparent: 'પારદર્શક',
      bgWhite: 'સફેદ',
      bgSolid: 'સોલિડ રંગ',
      bgBlurred: 'બ્લર મૂળ',
      formatLabel: 'ફોર્મેટ',
      qualityExportLabel: 'ગુણવત્તા',
      outputSize: 'આઉટપુટ કદ',
      downloadOutput: 'પરિણામ ડાઉનલોડ કરો',
      exporting: 'એન્કોડ થઈ રહ્યું છે...',
      noMaskYet: 'માસ્ક બનાવવા માટે "બેકગ્રાઉન્ડ હટાવો" દબાવો.',
      offlinePacksTitle: 'બેકગ્રાઉન્ડ રિમૂવલ મોડલ પેક',
    },
    base64: {
      tabEncode: 'ફાઇલ થી Base64',
      tabDecode: 'Base64 થી ફાઇલ',
      chooseAnyFile: 'કોઈપણ ફાઇલ પસંદ કરો (*/*)',
      outputFormat: 'આઉટપુટ ફોર્મેટ',
      plainB64: 'સાદું Base64',
      dataUri: 'Data URI (data:...;base64,)',
      lineWrapping: 'લાઇન રેપિંગ',
      singleLine: 'એક લાઇન',
      wrap76: 'રેપ કરેલ (76 અક્ષર)',
      urlSafe: 'URL-safe (- અને _, પેડિંગ વગર)',
      encodeBtn: 'Base64 માં ફેરવો',
      decodeBtn: 'ફાઇલ બનાવો',
      copyBtn: 'કોપી કરો',
      copied: 'કોપી થઈ ગયું!',
      downloadTxt: '.txt ડાઉનલોડ કરો',
      loadTxt: '.txt ફાઇલ લોડ કરો',
      pastePlaceholder: 'Base64 અથવા data:...;base64,... અહીં પેસ્ટ કરો...',
      originalSize: 'મૂળ કદ',
      encodedSize: 'Base64 કદ',
      detectedMime: 'ઓળખાયેલ MIME પ્રકાર',
      suggestedName: 'આઉટપુટ ફાઇલનામ',
      previewLabel: 'પૂર્વાવલોકન',
      downloadFile: 'ફાઇલ ડાઉનલોડ કરો',
      clearBtn: 'સાફ કરો',
      invalidInput: 'અમાન્ય Base64 ઇનપુટ.',
      emptyHint: 'વેબ વર્કરમાં લોકલ એન્કોડિંગ માટે કોઈપણ ફાઇલ પસંદ કરો.',
      truncatedNotice: 'ઝડપી એડિટિંગ માટે પ્રથમ 25,000 અક્ષરો બતાવેલ છે. કોપી અને ડાઉનલોડમાં સંપૂર્ણ આઉટપુટ મળશે.',
    },
    docConvert: {
      pdfToWordMode: 'કન્વર્ઝન મોડ',
      modeAuto: 'ઓટો (ભલામણ કરેલ)',
      modeEditable: 'એડિટેબલ લેઆઉટ',
      modeHybrid: 'હાઇબ્રિડ (ડિઝાઇન સાચવો)',
      modeExact: 'એક્ઝેક્ટ લેઆઉટ',
      modePlain: 'પ્લેન ટેક્સ્ટ',
      keepImagesSeparate: 'ઇમેજને અલગ એડિટેબલ ચિત્ર તરીકે રાખો',
      keepScanImage: 'OCR ટેક્સ્ટ પાછળ મૂળ સ્કેન ઇમેજ રાખો',
      perPageOverrides: 'પેજ દીઠ મોડ (વૈકલ્પિક)',
      perPagePlaceholder: 'દા.ત. 1:hybrid, 2:editable, 3:exact',
      runVisualCheck: 'કન્વર્ઝન પછી વિઝ્યુઅલ સમાનતા તપાસો',
      pdfToWordHonest: 'બ્રાઉઝરમાં દરેક PDF માટે Word પિક્સેલ-પરફેક્ટ ન હોઈ શકે. Hybrid બેકગ્રાઉન્ડ અને લોગો સાચવે છે; Editable પેરેગ્રાફ અને ટેબલ બનાવે છે; Exact ટેક્સ્ટનું સ્થાન જાળવે છે.',
      officeMode: 'PDF મોડ',
      officeSelectable: 'સિલેક્ટેબલ ટેક્સ્ટ',
      officeExact: 'એક્ઝેક્ટ લુક (ઇમેજ)',
      officeDpi: 'રેન્ડર DPI',
      addSearchableOcr: 'સર્ચેબલ OCR ટેક્સ્ટ લેયર ઉમેરો',
      excelOptions: 'સ્પ્રેડશીટ પેજ સેટઅપ',
      fitOnePageWide: 'શીટને એક પેજ પહોળાઈમાં ફિટ કરો',
      repeatHeaderRow: 'હેડર રો દરેક પેજ પર દોહરાવો',
      showGridlines: 'ગ્રીડલાઇન્સ બતાવો',
      orientation: 'ઓરિએન્ટેશન',
      orientAuto: 'ઓટો',
      orientPortrait: 'પોર્ટ્રેટ',
      orientLandscape: 'લેન્ડસ્કેપ',
      sheetPicker: 'એક્સપોર્ટ કરવાની શીટ્સ',
      allSheetsSelected: 'ડિફોલ્ટ રૂપે બધી શીટ પસંદ છે',
      officeHonest: 'docx-preview અને સ્થાનિક Noto/Liberation ફોન્ટ્સ સાથે ઓફલાઇન રેન્ડર થાય છે. ગુજરાતી/હિન્દી શેપિંગ ધરાવતા પેજ આપમેળે Exact મોડમાં જશે.',
      fidelityTitle: 'કન્વર્ઝન ફિડેલિટી રિપોર્ટ',
      fidelitySimilarity: 'વિઝ્યુઅલ સમાનતા',
      fidelityPages: 'પેજ',
      fidelityWords: 'શબ્દો (આઉટ / મૂળ)',
      fidelityImages: 'ઇમેજ',
      fidelityTables: 'ટેબલ',
      fidelityBackgrounds: 'બેકગ્રાઉન્ડ લેયર',
      fidelityWatermarksHeader: 'હેડરમાં ખસેડેલા વોટરમાર્ક',
      fidelityOcrPages: 'OCR પેજ',
      fidelityFallbackPages: 'Exact માં બદલેલા પેજ',
      fidelityFontsSub: 'બદલાયેલા ફોન્ટ્સ',
      fidelityColPage: 'પેજ',
      fidelityColMode: 'મોડ',
      fidelityColScore: 'સમાનતા',
    },
    workspace: {
      newFile: 'નવી ફાઇલ',
      addMore: 'વધુ ઉમેરો',
      startNewList: 'નવી યાદી શરૂ કરો',
      recent: 'તાજેતરની',
      noCompatibleRecents: 'સુસંગત તાજેતરની ફાઇલ નથી',
      remove: 'દૂર કરો',
      fileNotFound: 'ફાઇલ મળી નથી',
      pagesLabel: 'પેજ',
      continueWithResult: 'આ પરિણામ સાથે આગળ વધો',
      resultLoadedNotice: 'હાલની વર્કિંગ ફાઇલ તરીકે લોડ થયું',
      autoUseResultLabel: 'પરિણામને આપમેળે હાલની ફાઇલ તરીકે વાપરો',
      recentFilesTitle: 'તાજેતરની ફાઇલો',
      clearRecentFiles: 'તાજેતરની ફાઇલો સાફ કરો',
      recentsDesktopHint: 'ફક્ત ફાઇલ પાથ અને નામ સ્થાનિક રીતે સાચવવામાં આવે છે.',
      recentsWebHint: 'બ્રાઉઝરમાં ફક્ત મેમરીમાં રહે છે અને પેજ રીલોડ કરવા પર સાફ થાય છે.',
      dropHint: 'ફાઇલ પસંદ કરવા ક્લિક કરો અથવા ગમે ત્યાં ડ્રોપ કરો',
      acceptedLabel: 'સ્વીકાર્ય',
      currentFilesLabel: 'ઇનપુટ ફાઇલો',
    },
    ringExtra: {
      convertImagesTo: 'ઇમેજ શેમાં કન્વર્ટ કરવી',
      askEachTime: 'દર વખતે પૂછો',
      qualityLabel: 'JPG / WebP ક્વોલિટી',
      jpgBgLabel: 'પારદર્શક → JPG બેકગ્રાઉન્ડ રંગ',
      rememberLastOptions: 'છેલ્લે વપરાયેલ વિકલ્પો યાદ રાખો',
      rememberNeverPasswords: 'પાસવર્ડ ક્યારેય સાચવવામાં કે લૉગ થતા નથી.',
      inputModeTitle: 'દરેક ટૂલ માટે ઇનપુટ મોડ',
      modeQuick: 'ઝડપી (રિંગમાં)',
      modeOpenInApp: 'એપમાં ખોલો',
      modeDefaults: 'ડિફોલ્ટ સાથે ચલાવો',
      multiFileTitle: 'એકથી વધુ ફાઇલો પસંદ થાય ત્યારે ફક્ત આ ટૂલ્સ બતાવો',
      multiPdfs: '2 કે વધુ PDF',
      multiImages: '2 કે વધુ ઇમેજ',
      multiMixed: 'PDF અને ઇમેજ મિશ્રિત',
      multiOffice: 'એકથી વધુ Word / Excel ફાઇલો',
      popoverStateLabel: 'પોપઓવર સ્થિતિ',
      focusResultLabel: 'ફોકસ પરિણામ',
      lastOptionNamesLabel: 'છેલ્લા ટૂલ વિકલ્પ નામો',
      lastOpenInAppLabel: 'છેલ્લું એપમાં ખોલવાનું ઇવેન્ટ',
    },
    encode: {
      navLabel: 'Encode',
      bannerText:
        'Encode ટૂલ્સ વેબસાઇટ પર ચાલે છે, તેથી આ પેજ ખોલવા માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે. તમે જે લખો કે ડ્રોપ કરો છો તે અમે સાચવતા કે અપલોડ કરતા નથી. બધું તમારા ડિવાઇસ પર બ્રાઉઝરમાં પ્રોસેસ થાય છે.',
      searchPlaceholder: 'Base64 ટૂલ્સ અને ગાઇડ શોધો...',
      historyLabel: 'ઇતિહાસ',
      backToApp: 'એપ પર પાછા જાઓ',
      offlineTitle: 'ઇન્ટરનેટ કનેક્શન જરૂરી છે',
      offlineBody:
        'Encode ટૂલ્સ ખોલવા માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે. DropPDF માં બાકી બધું ઑફલાઇન ચાલે છે.',
      retryBtn: 'ફરી પ્રયાસ કરો',
      externalTitle: 'વેબસાઇટ પર Encode ટૂલકિટ ખોલો',
      externalBody:
        'Base64 Encode ટૂલકિટ DropPDF વેબસાઇટ પર છે અને તેને ખોલવા માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે. તમારો ડેટા તમારા ડિવાઇસ પર જ રહે છે.',
      copyLink: 'લિંક કૉપિ કરો',
      openInBrowser: 'બ્રાઉઝરમાં ખોલો',
      landingOfflineNote: `આ બધા ${TOOL_COUNT} ટૂલ્સ ઑફલાઇન ચાલે છે. Encode ટૂલકિટ વેબસાઇટ પેજ છે અને તેને ખોલવા માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે.`,
    },
    notFound: {
      title: 'પેજ મળ્યું નથી',
      body: 'આ સરનામું DropPDF ના કોઈ પેજ કે ટૂલ સાથે મેળ ખાતું નથી. નીચે શોધો અથવા લોકપ્રિય ટૂલ પર જાઓ.',
      searchPlaceholder: 'ટૂલ્સ, ડોક્સ અથવા Encode શોધો...',
      noMatches: 'કોઈ મેળ ખાતું પેજ મળ્યું નથી. merge, compress, OCR અથવા Base64 શોધી જુઓ.',
      popularHeading: 'લોકપ્રિય ટૂલ્સ',
      backHome: 'હોમ પર પાછા જાઓ',
      contactHint: 'હજુ પણ મદદ જોઈએ છે? ઇમેઇલ કરો:',
    },
    downloadPage: {
      title: 'DropPDF ડાઉનલોડ કરો',
      body: 'Windows અથવા Linux માટે મફત DropPDF ડેસ્કટોપ એપ ઇન્સ્ટોલ કરો અથવા તમારા બ્રાઉઝરમાં ઑફલાઇન વેબ એપ ઇન્સ્ટોલ કરો. બધી ફાઇલો તમારા ડિવાઇસ પર રહે છે.',
      installersHeading: 'ડેસ્કટોપ ઇન્સ્ટોલર્સ',
      webAppHeading: 'વેબ એપ તરીકે ઇન્સ્ટોલ કરો',
      verifyHeading: 'ડાઉનલોડ કેવી રીતે ચકાસવું',
      smartScreenHeading: 'Windows SmartScreen ચેતવણી',
      desktopTitle: 'Windows જરૂરિયાતો',
      desktopBody: 'કોઈપણ PDF, ઇમેજ કે Office ફાઇલને સીધી રેડિયલ રિંગ પર ડ્રોપ કરો અથવા Ctrl+Shift+D દબાવો.',
      privacyTitle: '100% લોકલ અને ખાનગી',
      privacyBody: 'કોઈ એકાઉન્ટ નહીં, કોઈ અપલોડ નહીં, કોઈ ટ્રેકિંગ નહીં. બધા 22 મુખ્ય ટૂલ્સ ઑફલાઇન ચાલે છે.',
      popularToolsTitle: 'અથવા અહીં જ ઑનલાઇન વાપરો',
    },
    toolPage: {
      neverLeaves: 'તમારી ફાઇલો ક્યારેય તમારા ડિવાઇસ બહાર જતી નથી',
      acceptedTypes: 'સ્વીકાર્ય ફાઇલો',
      sizeGuidance: 'કદ માર્ગદર્શિકા',
      howToTitle: 'કેવી રીતે વાપરવું',
      tipsTitle: 'ટિપ્સ',
      limitsTitle: 'મર્યાદાઓ',
      faqTitle: 'સામાન્ય પ્રશ્નો',
      ringPromoTitle: 'આ વારંવાર કરો છો? ડેસ્કટોપ Ring એપ મેળવો: કોઈપણ ફાઇલ પર રાઇટ-ક્લિક કરો, ટૂલ પસંદ કરો, થઈ ગયું.',
      relatedTitle: 'આ કેટેગરીના વધુ ટૂલ્સ',
    },
    support: {
      buttonLabel: 'DropPDF ને સપોર્ટ કરો',
      modalTitle: 'DropPDF ને સપોર્ટ કરો',
      honestMessage: 'DropPDF મફત છે. જો તેનાથી તમારો સમય બચ્યો હોય, તો એક કોફી તેને ચાલુ રાખવામાં મદદ કરે છે. કોઈ એકાઉન્ટ નહીં, કોઈ દબાણ નહીં.',
      bmacButton: 'Buy Me a Coffee',
      bmacHint: 'વિશ્વમાં ક્યાંયથી પણ સપોર્ટ કરો (કાર્ડ અથવા PayPal)',
      bmacOfflineHint: 'આ વિકલ્પ માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે.',
      upiTitle: 'UPI થી ચુકવણી કરો',
      upiHint: 'કોઈપણ UPI એપ (GPay, PhonePe, Paytm, BHIM) થી સ્કેન કરો અને કોઈપણ રકમ દાખલ કરો',
      upiAmountLabel: 'વૈકલ્પિક રકમ (તમારી UPI એપમાં ખુલશે)',
      upiHonestLine: 'ચુકવણી UPI દ્વારા સીધી ડેવલપરના બેંક ખાતામાં જાય છે. DropPDF કોઈપણ ચુકવણી ડેટા જોતું કે સંગ્રહતું નથી.',
      upiQrAlt: 'UPI QR કોડ:',
      outsideIndiaComingSoon: 'ભારતની બહાર છો? આંતરરાષ્ટ્રીય વિકલ્પ ટૂંક સમયમાં આવી રહ્યો છે.',
      copyUpi: 'UPI ID કૉપિ કરો',
      copied: 'કૉપિ થયું',
      openUpiApp: 'UPI એપથી ચૂકવો',
      noMethodsYet: 'સપોર્ટ લિંક્સ હાલમાં સેટ કરવામાં આવી રહી છે અને સક્રિય થતાં જ અહીં દેખાશે. DropPDF વાપરવા બદલ આભાર.',
      desktopOpenHint: 'DropPDF ને સપોર્ટ કરવા નીચેની લિંક કૉપિ કરી તમારા બ્રાઉઝરમાં ખોલો.',
      copyLink: 'લિંક કૉપિ કરો',
      nudgeText: 'શું આ ઉપયોગી લાગ્યું?',
      nudgeCta: 'DropPDF ને સપોર્ટ કરો',
      nudgeDismiss: 'બંધ કરો',
      nudgeDontShow: 'ફરીથી બતાવશો નહીં',
    },
    footer: {
      privacy: 'ગોપનીયતા',
      terms: 'શરતો',
      about: 'અમારા વિશે',
      contact: 'સંપર્ક',
      localLine: 'ગોપનીયતા: 100% લોકલ પ્રોસેસિંગ',
      noTrackingLine: 'કોઈ કૂકીઝ નહીં. કોઈ ટ્રેકિંગ નહીં.',
    },
    privacyPage: {
      title: 'ગોપનીયતા નીતિ (Privacy Policy)',
      intro: 'DropPDF એવી રીતે બનાવવામાં આવ્યું છે કે તમારા દસ્તાવેજો તમારા પોતાના કમ્પ્યુટર અથવા ફોન પર જ રહે છે. દરેક PDF, OCR, Office અને ઇમેજ ટૂલ ફાઇલો અપલોડ કર્યા વિના સ્થાનિક રીતે ચાલે છે.',
      templateNotice: 'નોંધ: આ ગોપનીયતા નીતિ એક ટેમ્પ્લેટ ડ્રાફ્ટ છે જેની પ્રકાશિત કરતા પહેલા સમીક્ષા કરવી જરૂરી છે.',
      lastUpdatedLabel: 'છેલ્લું અપડેટ',
      advertisingTitle: 'જાહેરાત',
      donationsTitle: 'વૈકલ્પિક દાન અને જાહેર UPI ID',
      donationsBody: 'દાન સંપૂર્ણપણે વૈકલ્પિક છે. Buy Me a Coffee એ પોતાની ગોપનીયતા નીતિ ધરાવતી તૃતીય-પક્ષ સેવા છે; DropPDF તેમાંથી કોઈ સ્ક્રિપ્ટ, વિજેટ, ઇમેજ કે iframe લોડ કરતું નથી અને કોઈ ચુકવણી ડેટા મેળવતું નથી. સાઇટ પર બતાવેલ UPI ID જાહેર છે અને DropPDF કોઈપણ ચુકવણી ડેટા જોતું કે એકત્રિત કરતું નથી.',
    },
    termsPage: {
      title: 'ઉપયોગની શરતો (Terms of Use)',
      intro: 'વેબ પર અથવા ડેસ્કટોપ એપ તરીકે DropPDF નો ઉપયોગ કરીને, તમે આ સરળ શરતો સાથે સંમત થાઓ છો. DropPDF દસ્તાવેજો પર સ્થાનિક રીતે કામ કરવા માટે મફત આપવામાં આવે છે.',
    },
    aboutPage: {
      title: 'DropPDF વિશે',
      intro: 'DropPDF એટલા માટે અસ્તિત્વમાં છે કારણ કે રોજિંદા દસ્તાવેજ કાર્યો માટે ખાનગી ફાઇલોને કોઈ અજાણ્યા સર્વર પર અપલોડ કરવાની જરૂર ન હોવી જોઈએ.',
    },
    contactPage: {
      title: 'સંપર્ક અને પ્રતિસાદ',
      intro: 'કોઈ પ્રશ્ન હોય, બગ મળ્યો હોય અથવા સુધારાનું સૂચન આપવું હોય? સીધા ઇમેઇલ દ્વારા સંપર્ક કરો. અહીં કોઈ એકાઉન્ટ કે ફોર્મ નથી.',
      emailHeading: 'ઇમેઇલ',
      emailIntro: 'પ્રશ્નો, સૂચનો અથવા બગ રિપોર્ટ સીધા અહીં મોકલો:',
      emailPlaceholderNote: 'જાહેર સંપર્ક ઇમેઇલ સરનામું હાલમાં સેટ કરવામાં આવી રહ્યું છે.',
      copyEmail: 'ઇમેઇલ કૉપિ કરો',
      copied: 'કૉપિ થયું',
      whatToWriteHeading: 'ઇમેઇલમાં શું લખવું',
      whatToWriteItems: [
        'તમે વાપરતા હતા તે ટૂલનું નામ',
        'શું થયું (અને કોઈ એરર મેસેજ દેખાયો હોય તો તે)',
        'તમારું બ્રાઉઝર અથવા Windows સંસ્કરણ',
        'કોઈ વ્યક્તિગત કે ખાનગી ફાઇલ જોડશો નહીં',
      ],
      replyTimeNote: 'સમય મળે તેમ દરેક સંદેશ વાંચવામાં આવે છે, પરંતુ જવાબનો કોઈ નિશ્ચિત સમય આપવામાં આવતો નથી.',
      supportHeading: 'DropPDF ને સપોર્ટ કરો',
    },
    a11y: {
      skipToContent: 'મુખ્ય સામગ્રી પર જાઓ',
    },
    pwa: {
      updateReady: 'નવું સંસ્કરણ તૈયાર છે, રિફ્રેશ કરો',
      refresh: 'રિફ્રેશ',
      installExplain: 'DropPDF ને તમારા ડેસ્કટોપ અથવા હોમ સ્ક્રીન પર ઉમેરે છે જેથી તે પોતાની વિન્ડોમાં ખુલે અને ઑફલાઇન ચાલે.',
    },
  },
  hi: {
    privacyBadge: '100% ऑफ़लाइन • लोकल प्रोसेसिंग',
    navTools: 'टूल्स',
    navResults: 'परिणाम',
    navSettings: 'सेटिंग्स',
    navGuide: 'त्वरित गाइड',
    navDocs: 'डॉक्स',
    installApp: 'ऐप इंस्टॉल करें',
    dropHubTitle: 'PDF, इमेज या Office फ़ाइलें कहीं भी ड्रॉप करें',
    dropHubSubtitle:
      'कर्सर पर रेडियल टूल रिंग खोलने के लिए फ़ाइलें खींचें या नीचे से कोई टूल चुनें। सब कुछ आपके डिवाइस पर चलता है।',
    dropHubButton: 'फ़ाइलें चुनें',
    dropHubShortcut: 'त्वरित रिंग के लिए Ctrl+Shift+D दबाएं',
    ringHint: 'फ़ाइलों के लिए टूल चुनें',
    ringCancel: 'बंद करें (Esc)',
    ringAllTools: `सभी ${TOOL_COUNT} टूल्स`,
    recentResults: 'हाल के परिणाम',
    emptyResults: 'प्रोसेस की गई फ़ाइलें पूर्वावलोकन और डाउनलोड के लिए यहाँ दिखेंगी।',
    download: 'डाउनलोड',
    preview: 'प्रीव्यू',
    clearAll: 'इतिहास साफ़ करें',
    backHome: 'सभी टूल्स',
    runTool: 'फ़ाइल प्रोसेस करें',
    cancel: 'रद्द करें',
    processing: 'लोकल प्रोसेसिंग जारी है...',
    addMoreFiles: 'फ़ाइलें जोड़ें',
    originalsUntouched: 'मूल फ़ाइलें कभी नहीं बदलतीं — आउटपुट नई फ़ाइल के रूप में सेव होता है।',
    settingsTitle: 'प्राथमिकताएं और ऑफ़लाइन पैक',
    themeLabel: 'थीम',
    themeSystem: 'सिस्टम',
    themeLight: 'लाइट',
    themeDark: 'डार्क',
    languageLabel: 'भाषा',
    autoDownloadLabel: 'सिंगल आउटपुट फ़ाइल स्वचालित डाउनलोड करें',
    ocrPacksLabel: 'ऑफ़लाइन OCR भाषा पैक',
    ocrPacksHint:
      'OCR पैक पहली बार उपयोग पर डाउनलोड होते हैं और बाद में ऑफ़लाइन उपयोग के लिए कैश हो जाते हैं।',
    downloadPack: 'पैक सेव करें',
    packCached: 'ऑफ़लाइन तैयार',
    onboardingStep1Title: '1. रिंग के लिए कहीं भी ड्रॉप करें',
    onboardingStep1Body:
      'विंडो पर कोई भी PDF, इमेज या Office फ़ाइल ड्रॉप करें — कर्सर पर टूल रिंग खुल जाएगी।',
    onboardingStep2Title: `2. ${TOOL_COUNT} लोकल PDF और इमेज टूल्स`,
    onboardingStep2Body:
      'मर्ज, स्प्लिट, कॉम्प्रेस, OCR, साइन या Word/Excel रूपांतरण बिना क्लाउड के करें।',
    onboardingStep3Title: '3. मूल फ़ाइलें सुरक्षित रहती हैं',
    onboardingStep3Body:
      'हर टूल एक नई आउटपुट फ़ाइल बनाता है। कभी भी Ctrl+Shift+D दबाएं।',
    next: 'अगला',
    gotIt: 'शुरू करें',
    categories: {
      'cat.organize': 'व्यवस्थित करें',
      'cat.convertToPdf': 'PDF में बदलें',
      'cat.convertFromPdf': 'PDF से बदलें',
      'cat.editSecure': 'संपादन और सुरक्षा',
      'cat.images': 'इमेज टूल्स',
    },
    tools: {
      merge: { name: 'PDF मर्ज करें', description: 'कई PDF फ़ाइलों को क्रम में जोड़ें।' },
      split: { name: 'PDF स्प्लिट करें', description: 'पेज रेंज या अलग-अलग पेज निकालें।' },
      rotate: { name: 'पेज घुमाएं', description: 'पेज को 90, 180 या 270 डिग्री घुमाएं।' },
      compress: { name: 'PDF कॉम्प्रेस', description: 'PDF फ़ाइल का आकार कम करें।' },
      ocr: { name: 'OCR (सर्च करने योग्य PDF)', description: 'अंग्रेज़ी, हिंदी और गुजराती टेक्स्ट पहचानें।' },
    },
    landing: {
      navDemo: 'डेमो',
      navDownload: 'डाउनलोड',
      navFaq: 'सवाल-जवाब',
      openApp: 'ऐप खोलें',
      heroTitle: 'ड्रॉप करें। अपलोड नहीं।',
      heroSub: 'अपने ब्राउज़र में PDF मर्ज, कॉम्प्रेस, कन्वर्ट और साइन करें। आपकी फ़ाइलें कभी डिवाइस से बाहर नहीं जातीं।',
      primaryCta: 'ब्राउज़र में मुफ़्त उपयोग करें',
      secondaryCta: 'डेस्कटॉप Ring ऐप प्राप्त करें',
      tryBelow: 'नीचे आज़माएं',
      heroMeta: 'मुफ़्त · बिना अकाउंट · पहले लोड के बाद ऑफ़लाइन काम करता है',
      ringHeading: 'डेस्कटॉप Ring ऐप',
      demoHeading: 'आज़माएं: पेज उठाएं',
      demoSub: 'सैंपल फ़ाइल उठाकर पॉइंटर के चारों ओर खुली रिंग के किसी टूल पर छोड़ें।',
      privacyEyebrow: 'खुद जाँचें',
      offlineProofTitle: 'आपकी फ़ाइलें कभी डिवाइस से बाहर नहीं जातीं',
      toolsSectionTitle: `सभी ${TOOL_COUNT} टूल्स`,
      safeTitle: 'डिज़ाइन से सुरक्षित',
      freeTitle: 'मुफ़्त और ऑफ़लाइन',
      faqTitle: 'अक्सर पूछे जाने वाले सवाल',
    },
    fileLimits: {
      strongTitle: 'बड़ी फ़ाइल चेतावनी',
      hardTitle: 'फ़ाइल ब्राउज़र के लिए बहुत बड़ी है',
      continueAnyway: 'फिर भी जारी रखें',
      chooseSmaller: 'छोटी फ़ाइल चुनें',
      splitFirst: 'पहले PDF स्प्लिट करें',
      getWindowsApp: 'Windows ऐप डाउनलोड करें',
      close: 'बंद करें',
      oomFallback:
        'ब्राउज़र में इस फ़ाइल के लिए पर्याप्त मेमोरी नहीं है। अन्य टैब बंद करें, पहले PDF स्प्लिट करें या Windows ऐप का उपयोग करें।',
      closeOtherTabs: 'बेहतर स्थिरता के लिए पहले अन्य टैब बंद करें।',
    },
    bgRemoval: {
      qualityLabel: 'सेगमेंटेशन गुणवत्ता',
      preserveRes: 'मूल रिज़ॉल्यूशन बनाए रखें',
      preserveResHint: 'मास्क को मूल पिक्सेल पर अपस्केल करता है (EXIF दिशा सहित)।',
      runBtn: 'बैकग्राउंड हटाएं',
      rerunBtn: 'पुनः चलाएं',
      downloadPackBtn: 'पैक डाउनलोड करें',
      bundledReady: 'ऑफ़लाइन उपलब्ध',
      optionalPack: 'वैकल्पिक डाउनलोड',
      fallbackNotice: 'चयनित मॉडल कैश नहीं है। ऑफ़लाइन Fast (isnet_quint8) का उपयोग किया जा रहा है।',
      maskControlsTitle: 'मास्क सुधारें (लाइव)',
      thresholdLabel: 'ज़्यादा रखें / ज़्यादा हटाएं',
      keepMore: 'ज़्यादा रखें',
      removeMore: 'ज़्यादा हटाएं',
      featherLabel: 'किनारे की कोमलता',
      edgeShiftLabel: 'किनारा शिफ्ट (erode / dilate)',
      fillHolesLabel: 'छोटे छेद भरें',
      removeSpecksLabel: 'छोटे धब्बे हटाएं',
      defringeLabel: 'रंग हेलो हटाएं (Defringe)',
      touchUpTitle: 'मैनुअल टच-अप',
      restoreBrush: 'वापस लाएं',
      eraseBrush: 'मिटाएं',
      panTool: 'पैन',
      brushSize: 'ब्रश आकार',
      brushHardness: 'कठोरता',
      beforeAfter: 'पहले / बाद',
      zoom: 'ज़ूम',
      undo: 'पूर्ववत',
      redo: 'दोहराएं',
      resetMask: 'रीसेट',
      exportTitle: 'एक्सपोर्ट',
      bgModeLabel: 'बैकग्राउंड',
      bgTransparent: 'पारदर्शी',
      bgWhite: 'सफ़ेद',
      bgSolid: 'सॉलिड रंग',
      bgBlurred: 'धुंधला मूल',
      formatLabel: 'फ़ॉर्मेट',
      qualityExportLabel: 'गुणवत्ता',
      outputSize: 'आउटपुट आकार',
      downloadOutput: 'परिणाम डाउनलोड करें',
      exporting: 'एन्कोड हो रहा है...',
      noMaskYet: 'मास्क निकालने के लिए "बैकग्राउंड हटाएं" दबाएं।',
      offlinePacksTitle: 'बैकग्राउंड रिमूवल मॉडल पैक',
    },
    base64: {
      tabEncode: 'फ़ाइल से Base64',
      tabDecode: 'Base64 से फ़ाइल',
      chooseAnyFile: 'कोई भी फ़ाइल चुनें (*/*)',
      outputFormat: 'आउटपुट फ़ॉर्मेट',
      plainB64: 'सादा Base64',
      dataUri: 'Data URI (data:...;base64,)',
      lineWrapping: 'लाइन रैपिंग',
      singleLine: 'एक लाइन',
      wrap76: 'रैप (76 अक्षर)',
      urlSafe: 'URL-safe (- और _, बिना पैडिंग)',
      encodeBtn: 'Base64 में बदलें',
      decodeBtn: 'फ़ाइल बनाएं',
      copyBtn: 'कॉपी करें',
      copied: 'कॉपी हो गया!',
      downloadTxt: '.txt डाउनलोड करें',
      loadTxt: '.txt फ़ाइल लोड करें',
      pastePlaceholder: 'Base64 या data:...;base64,... यहाँ पेस्ट करें...',
      originalSize: 'मूल आकार',
      encodedSize: 'Base64 आकार',
      detectedMime: 'पहचाना गया MIME प्रकार',
      suggestedName: 'आउटपुट फ़ाइलनाम',
      previewLabel: 'प्रीव्यू',
      downloadFile: 'फ़ाइल डाउनलोड करें',
      clearBtn: 'साफ़ करें',
      invalidInput: 'अमान्य Base64 इनपुट।',
      emptyHint: 'वेब वर्कर में लोकल एन्कोडिंग के लिए कोई भी फ़ाइल चुनें।',
      truncatedNotice: 'सुगम संपादन के लिए पहले 25,000 अक्षर दिखाए गए हैं। कॉपी और डाउनलोड में पूरा आउटपुट मिलेगा।',
    },
    docConvert: {
      pdfToWordMode: 'कन्वर्ज़न मोड',
      modeAuto: 'ऑटो (अनुशंसित)',
      modeEditable: 'एडिटेबल लेआउट',
      modeHybrid: 'हाइब्रिड (डिज़ाइन रखें)',
      modeExact: 'एग्ज़ैक्ट लेआउट',
      modePlain: 'सादा टेक्स्ट',
      keepImagesSeparate: 'इमेज को अलग एडिटेबल चित्र के रूप में रखें',
      keepScanImage: 'OCR टेक्स्ट के पीछे मूल स्कैन इमेज रखें',
      perPageOverrides: 'पेज के अनुसार मोड (वैकल्पिक)',
      perPagePlaceholder: 'उदा. 1:hybrid, 2:editable, 3:exact',
      runVisualCheck: 'कन्वर्ज़न के बाद विज़ुअल समानता जाँचें',
      pdfToWordHonest: 'ब्राउज़र में हर PDF के लिए Word पिक्सेल-परफेक्ट नहीं हो सकता। Hybrid बैकग्राउंड व लोगो रखता है; Editable पैराग्राफ व टेबल बनाता है; Exact स्थिति सुरक्षित रखता है।',
      officeMode: 'PDF मोड',
      officeSelectable: 'सिलेक्टेबल टेक्स्ट',
      officeExact: 'एग्ज़ैक्ट लुक (इमेज)',
      officeDpi: 'रेंडर DPI',
      addSearchableOcr: 'खोजने योग्य OCR टेक्स्ट लेयर जोड़ें',
      excelOptions: 'स्प्रेडशीट पेज सेटअप',
      fitOnePageWide: 'शीट को एक पेज चौड़ाई में फिट करें',
      repeatHeaderRow: 'हेडर रो दोहराएँ',
      showGridlines: 'ग्रिडलाइन दिखाएँ',
      orientation: 'ओरिएंटेशन',
      orientAuto: 'ऑटो',
      orientPortrait: 'पोर्ट्रेट',
      orientLandscape: 'लैंडस्केप',
      sheetPicker: 'एक्सपोर्ट करने वाली शीट्स',
      allSheetsSelected: 'डिफ़ॉल्ट रूप से सभी शीट्स चुनी गई हैं',
      officeHonest: 'docx-preview और स्थानीय Noto/Liberation फ़ॉन्ट्स के साथ ऑफ़लाइन रेंडर किया जाता है। गुजराती/हिंदी शेपिंग वाले पेज स्वतः Exact मोड में जाएँगे।',
      fidelityTitle: 'कन्वर्ज़न फ़िडेलिटी रिपोर्ट',
      fidelitySimilarity: 'विज़ुअल समानता',
      fidelityPages: 'पेज',
      fidelityWords: 'शब्द (आउट / मूल)',
      fidelityImages: 'इमेज',
      fidelityTables: 'टेबल',
      fidelityBackgrounds: 'बैकग्राउंड लेयर',
      fidelityWatermarksHeader: 'हेडर में भेजे गए वॉटरमार्क',
      fidelityOcrPages: 'OCR पेज',
      fidelityFallbackPages: 'Exact में बदले गए पेज',
      fidelityFontsSub: 'बदले गए फ़ॉन्ट्स',
      fidelityColPage: 'पेज',
      fidelityColMode: 'मोड',
      fidelityColScore: 'समानता',
    },
    workspace: {
      newFile: 'नई फ़ाइल',
      addMore: 'और जोड़ें',
      startNewList: 'नई सूची शुरू करें',
      recent: 'हाल ही की',
      noCompatibleRecents: 'कोई संगत हालिया फ़ाइल नहीं',
      remove: 'हटाएँ',
      fileNotFound: 'फ़ाइल नहीं मिली',
      pagesLabel: 'पेज',
      continueWithResult: 'इस परिणाम के साथ जारी रखें',
      resultLoadedNotice: 'वर्तमान वर्किंग फ़ाइल के रूप में लोड किया गया',
      autoUseResultLabel: 'परिणाम को स्वतः वर्तमान फ़ाइल के रूप में उपयोग करें',
      recentFilesTitle: 'हालिया फ़ाइलें',
      clearRecentFiles: 'हालिया फ़ाइलें साफ़ करें',
      recentsDesktopHint: 'केवल फ़ाइल पथ और नाम स्थानीय रूप से सहेजे जाते हैं।',
      recentsWebHint: 'ब्राउज़र में केवल मेमोरी में रहती हैं और पेज रीलोड करने पर साफ़ हो जाती हैं।',
      dropHint: 'फ़ाइल चुनने के लिए क्लिक करें या कहीं भी ड्रॉप करें',
      acceptedLabel: 'स्वीकार्य',
      currentFilesLabel: 'इनपुट फ़ाइलें',
    },
    ringExtra: {
      convertImagesTo: 'इमेज किसमें बदलें',
      askEachTime: 'हर बार पूछें',
      qualityLabel: 'JPG / WebP गुणवत्ता',
      jpgBgLabel: 'पारदर्शी → JPG पृष्ठभूमि रंग',
      rememberLastOptions: 'अंतिम उपयोग किए गए विकल्प याद रखें',
      rememberNeverPasswords: 'पासवर्ड कभी सहेजे या लॉग नहीं किए जाते।',
      inputModeTitle: 'प्रति-टूल इनपुट मोड',
      modeQuick: 'त्वरित (रिंग में)',
      modeOpenInApp: 'ऐप में खोलें',
      modeDefaults: 'डिफ़ॉल्ट के साथ चलाएँ',
      multiFileTitle: 'जब कई फ़ाइलें चुनी हों, केवल ये टूल दिखाएँ',
      multiPdfs: '2 या अधिक PDF',
      multiImages: '2 या अधिक इमेज',
      multiMixed: 'PDF और इमेज मिश्रित',
      multiOffice: 'कई Word / Excel फ़ाइलें',
      popoverStateLabel: 'पॉपओवर स्थिति',
      focusResultLabel: 'फ़ोकस परिणाम',
      lastOptionNamesLabel: 'अंतिम टूल विकल्प नाम',
      lastOpenInAppLabel: 'अंतिम ऐप-ओपन इवेंट',
    },
    encode: {
      navLabel: 'Encode',
      bannerText:
        'Encode टूल्स वेबसाइट पर चलते हैं, इसलिए इस पेज को खोलने के लिए इंटरनेट कनेक्शन आवश्यक है। आप जो टाइप या ड्रॉप करते हैं उसे हम स्टोर या अपलोड नहीं करते। सब कुछ आपके डिवाइस के ब्राउज़र में प्रोसेस होता है।',
      searchPlaceholder: 'Base64 टूल्स और गाइड खोजें...',
      historyLabel: 'इतिहास',
      backToApp: 'ऐप पर वापस जाएं',
      offlineTitle: 'इंटरनेट कनेक्शन आवश्यक है',
      offlineBody:
        'Encode टूल्स खोलने के लिए इंटरनेट कनेक्शन चाहिए। DropPDF में बाकी सब कुछ ऑफ़लाइन चलता है।',
      retryBtn: 'पुनः प्रयास करें',
      externalTitle: 'वेबसाइट पर Encode टूलकिट खोलें',
      externalBody:
        'Base64 Encode टूलकिट DropPDF वेबसाइट पर है और इसे खोलने के लिए इंटरनेट कनेक्शन चाहिए। आपका डेटा आपके डिवाइस पर ही रहता है।',
      copyLink: 'लिंक कॉपी करें',
      openInBrowser: 'ब्राउज़र में खोलें',
      landingOfflineNote: `ये सभी ${TOOL_COUNT} टूल्स ऑफ़लाइन चलते हैं। Encode टूलकिट वेबसाइट पेज है और इसे खोलने के लिए इंटरनेट कनेक्शन चाहिए।`,
    },
    notFound: {
      title: 'पेज नहीं मिला',
      body: 'यह पता DropPDF के किसी पेज या टूल से मेल नहीं खाता। नीचे खोजें या किसी लोकप्रिय टूल पर जाएं।',
      searchPlaceholder: 'टूल्स, डॉक्स या Encode खोजें...',
      noMatches: 'कोई मिलता-जुलता पेज नहीं मिला। merge, compress, OCR या Base64 खोजकर देखें।',
      popularHeading: 'लोकप्रिय टूल्स',
      backHome: 'होम पर वापस जाएं',
      contactHint: 'फिर भी मदद चाहिए? ईमेल करें:',
    },
    downloadPage: {
      title: 'DropPDF डाउनलोड करें',
      body: 'Windows या Linux के लिए मुफ़्त DropPDF डेस्कटॉप ऐप इंस्टॉल करें या ब्राउज़र में ऑफ़लाइन वेब ऐप इंस्टॉल करें। हर फ़ाइल आपके डिवाइस पर रहती है।',
      installersHeading: 'डेस्कटॉप इंस्टॉलर',
      webAppHeading: 'वेब ऐप के रूप में इंस्टॉल करें',
      verifyHeading: 'डाउनलोड की जाँच कैसे करें',
      smartScreenHeading: 'Windows SmartScreen सूचना',
      desktopTitle: 'Windows आवश्यकताएं',
      desktopBody: 'किसी भी PDF, इमेज या Office फ़ाइल को सीधे रेडियल रिंग पर ड्रॉप करें या कहीं से भी Ctrl+Shift+D दबाएं।',
      privacyTitle: '100% लोकल और निजी',
      privacyBody: 'बिना अकाउंट, बिना अपलोड, बिना ट्रैकिंग। सभी 22 मुख्य टूल्स पूरी तरह ऑफ़लाइन चलते हैं।',
      popularToolsTitle: 'या अभी ऑनलाइन उपयोग करें',
    },
    toolPage: {
      neverLeaves: 'आपकी फ़ाइलें कभी डिवाइस से बाहर नहीं जातीं',
      acceptedTypes: 'स्वीकार्य फ़ाइलें',
      sizeGuidance: 'आकार मार्गदर्शन',
      howToTitle: 'उपयोग कैसे करें',
      tipsTitle: 'सुझाव',
      limitsTitle: 'सीमाएं',
      faqTitle: 'सामान्य प्रश्न',
      ringPromoTitle: 'यह अक्सर करते हैं? डेस्कटॉप Ring ऐप लें: किसी भी फ़ाइल पर राइट-क्लिक करें, टूल चुनें, हो गया।',
      relatedTitle: 'इस श्रेणी के और टूल्स',
    },
    support: {
      buttonLabel: 'DropPDF को सपोर्ट करें',
      modalTitle: 'DropPDF को सपोर्ट करें',
      honestMessage: 'DropPDF मुफ़्त है। अगर इसने आपका समय बचाया है, तो एक कॉफ़ी इसे जारी रखने में मदद करती है। बिना अकाउंट, बिना दबाव।',
      bmacButton: 'Buy Me a Coffee',
      bmacHint: 'दुनिया में कहीं से भी सपोर्ट करें (कार्ड या PayPal)',
      bmacOfflineHint: 'इस विकल्प के लिए इंटरनेट कनेक्शन आवश्यक है।',
      upiTitle: 'UPI से भुगतान करें',
      upiHint: 'किसी भी UPI ऐप (GPay, PhonePe, Paytm, BHIM) से स्कैन करें और कोई भी राशि दर्ज करें',
      upiAmountLabel: 'वैकल्पिक राशि (आपके UPI ऐप में खुलेगी)',
      upiHonestLine: 'भुगतान UPI के माध्यम से सीधे डेवलपर के बैंक खाते में जाता है। DropPDF कोई भी भुगतान डेटा नहीं देखता या संग्रहीत नहीं करता।',
      upiQrAlt: 'UPI QR कोड:',
      outsideIndiaComingSoon: 'भारत से बाहर हैं? अंतरराष्ट्रीय विकल्प जल्द आ रहा है।',
      copyUpi: 'UPI ID कॉपी करें',
      copied: 'कॉपी हो गया',
      openUpiApp: 'UPI ऐप से भुगतान करें',
      noMethodsYet: 'सपोर्ट लिंक अभी तैयार किए जा रहे हैं और सक्रिय होते ही यहाँ दिखाई देंगे। DropPDF उपयोग करने के लिए धन्यवाद।',
      desktopOpenHint: 'DropPDF को सपोर्ट करने के लिए नीचे दिया गया लिंक कॉपी करके अपने ब्राउज़र में खोलें।',
      copyLink: 'लिंक कॉपी करें',
      nudgeText: 'क्या यह उपयोगी रहा?',
      nudgeCta: 'DropPDF को सपोर्ट करें',
      nudgeDismiss: 'बंद करें',
      nudgeDontShow: 'फिर न दिखाएं',
    },
    footer: {
      privacy: 'गोपनीयता',
      terms: 'शर्तें',
      about: 'हमारे बारे में',
      contact: 'संपर्क',
      localLine: 'गोपनीयता: 100% लोकल प्रोसेसिंग',
      noTrackingLine: 'कोई कुकीज़ नहीं। कोई ट्रैकिंग नहीं।',
    },
    privacyPage: {
      title: 'गोपनीयता नीति (Privacy Policy)',
      intro: 'DropPDF इस तरह बनाया गया है कि आपके दस्तावेज़ आपके अपने कंप्यूटर या फ़ोन पर ही रहें। हर PDF, OCR, Office और इमेज टूल फ़ाइलें अपलोड किए बिना लोकल चलता है।',
      templateNotice: 'नोट: यह गोपनीयता नीति एक ड्राफ़्ट टेम्पलेट है जिसकी सार्वजनिक लॉन्च से पहले समीक्षा की जानी चाहिए।',
      lastUpdatedLabel: 'अंतिम अपडेट',
      advertisingTitle: 'विज्ञापन',
      donationsTitle: 'वैकल्पिक दान और सार्वजनिक UPI ID',
      donationsBody: 'दान पूरी तरह वैकल्पिक है। Buy Me a Coffee एक तृतीय-पक्ष सेवा है जिसकी अपनी गोपनीयता नीति है; DropPDF इससे कोई स्क्रिप्ट, विजेट, इमेज या iframe लोड नहीं करता और न ही कोई भुगतान डेटा प्राप्त करता है। साइट पर दिखाई गई UPI ID जानबूझकर सार्वजनिक है और DropPDF कोई भी भुगतान डेटा नहीं देखता या एकत्र नहीं करता।',
    },
    termsPage: {
      title: 'उपयोग की शर्तें (Terms of Use)',
      intro: 'वेब पर या डेस्कटॉप ऐप के रूप में DropPDF का उपयोग करके, आप इन सरल शर्तों से सहमत होते हैं। DropPDF दस्तावेज़ों पर लोकल काम करने के लिए मुफ़्त उपलब्ध है।',
    },
    aboutPage: {
      title: 'DropPDF के बारे में',
      intro: 'DropPDF इसलिए बना है क्योंकि रोज़मर्रा के दस्तावेज़ कार्यों के लिए निजी फ़ाइलों को किसी बाहरी सर्वर पर अपलोड करने की ज़रूरत नहीं होनी चाहिए।',
    },
    contactPage: {
      title: 'संपर्क और सुझाव',
      intro: 'कोई सवाल है, कोई बग मिला या कोई सुझाव देना चाहते हैं? सीधे ईमेल से संपर्क करें। यहाँ कोई अकाउंट, फ़ॉर्म या ट्रैकर नहीं है।',
      emailHeading: 'ईमेल',
      emailIntro: 'सवाल, सुझाव या बग रिपोर्ट सीधे यहाँ भेजें:',
      emailPlaceholderNote: 'सार्वजनिक संपर्क ईमेल पता अभी सेट किया जा रहा है।',
      copyEmail: 'ईमेल कॉपी करें',
      copied: 'कॉपी हो गया',
      whatToWriteHeading: 'ईमेल में ये जानकारी लिखें',
      whatToWriteItems: [
        'आप जिस टूल का उपयोग कर रहे थे उसका नाम',
        'क्या हुआ (और कोई एरर संदेश हो तो वह)',
        'आपका ब्राउज़र या Windows संस्करण',
        'कोई निजी या संवेदनशील फ़ाइल संलग्न न करें',
      ],
      replyTimeNote: 'समय मिलने पर हर संदेश पढ़ा जाता है, लेकिन जवाब का कोई निश्चित समय तय नहीं है।',
      supportHeading: 'DropPDF को सपोर्ट करें',
    },
    a11y: {
      skipToContent: 'मुख्य सामग्री पर जाएं',
    },
    pwa: {
      updateReady: 'नया संस्करण तैयार है, रीफ़्रेश करें',
      refresh: 'रीफ़्रेश',
      installExplain: 'DropPDF को आपके डेस्कटॉप या होम स्क्रीन पर जोड़ता है ताकि यह अपनी विंडो में खुले और ऑफ़लाइन चले।',
    },
  },
};
