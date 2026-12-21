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
    tryBelow: string;
    heroMeta: string;
    demoHeading: string;
    demoSub: string;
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
    ringAllTools: 'All 22 Tools',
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
    onboardingStep2Title: '2. 22 Local PDF & Image Tools',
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
      heroSub: 'Merge, shrink, convert and sign PDFs without sending them anywhere.',
      tryBelow: 'Try it below',
      heroMeta: 'Free · No account · Works offline',
      demoHeading: 'Try it: Pick up the page',
      demoSub: 'Pick up the sample file and drop it onto any tool in the ring around your pointer.',
      offlineProofTitle: 'Your files never leave your device',
      toolsSectionTitle: 'All 22 tools',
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
    ringAllTools: 'બધા 22 ટૂલ્સ',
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
    onboardingStep2Title: '2. 22 લોકલ PDF અને ઇમેજ ટૂલ્સ',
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
      heroSub: 'તમારી PDF ફાઇલોને ક્યાંય મોકલ્યા વગર મર્જ, કોમ્પ્રેસ, કન્વર્ટ અને સાઇન કરો.',
      tryBelow: 'નીચે અજમાવો',
      heroMeta: 'મફત · એકાઉન્ટ વગર · ઑફલાઇન ચાલે છે',
      demoHeading: 'અજમાવો: પેજ ઉપાડો',
      demoSub: 'નમૂના ફાઇલને ઉપાડીને કર્સરની આસપાસની રિંગમાં કોઈપણ ટૂલ પર મૂકો.',
      offlineProofTitle: 'તમારી ફાઇલો ક્યારેય ડિવાઇસ બહાર જતી નથી',
      toolsSectionTitle: 'બધા 22 ટૂલ્સ',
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
    ringAllTools: 'सभी 22 टूल्स',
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
    onboardingStep2Title: '2. 22 लोकल PDF और इमेज टूल्स',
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
      heroSub: 'PDF को कहीं भेजे बिना मर्ज, कॉम्प्रेस, कन्वर्ट और साइन करें।',
      tryBelow: 'नीचे आज़माएं',
      heroMeta: 'मुफ़्त · बिना अकाउंट · ऑफ़लाइन काम करता है',
      demoHeading: 'आज़माएं: पेज उठाएं',
      demoSub: 'सैंपल फ़ाइल उठाकर पॉइंटर के चारों ओर खुली रिंग के किसी टूल पर छोड़ें।',
      offlineProofTitle: 'आपकी फ़ाइलें कभी डिवाइस से बाहर नहीं जातीं',
      toolsSectionTitle: 'सभी 22 टूल्स',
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
  },
};
