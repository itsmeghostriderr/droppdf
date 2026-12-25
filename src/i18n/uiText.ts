import type { UiLanguage } from './languages';

export type LocalizedText = {
  hi: string;
  zh: string;
  es: string;
  fr: string;
  ar: string;
};

/**
 * Shared 6-language UI text dictionary used by components whose fine-grained
 * labels, options, diagnostics, and guide bodies were not yet in locale packs.
 * English is the key itself; all 5 other languages provide genuine translations.
 */
export const UI_TEXT: Record<string, LocalizedText> = {
  // Common / shared actions & units
  'Close': { hi: 'बंद करें', zh: '关闭', es: 'Cerrar', fr: 'Fermer', ar: 'إغلاق' },
  'Clear': { hi: 'साफ़ करें', zh: '清除', es: 'Limpiar', fr: 'Effacer', ar: 'مسح' },
  'Remove': { hi: 'हटाएँ', zh: '移除', es: 'Quitar', fr: 'Supprimer', ar: 'إزالة' },
  'Delete': { hi: 'हटाएँ', zh: '删除', es: 'Eliminar', fr: 'Supprimer', ar: 'حذف' },
  'Duplicate': { hi: 'डुप्लिकेट बनाएँ', zh: '复制一份', es: 'Duplicar', fr: 'Dupliquer', ar: 'تكرار' },
  'Dismiss': { hi: 'खारिज करें', zh: '忽略', es: 'Descartar', fr: 'Ignorer', ar: 'إغلاق' },
  'Undo': { hi: 'पूर्ववत करें', zh: '撤销', es: 'Deshacer', fr: 'Annuler', ar: 'تراجع' },
  'Abort': { hi: 'रोकें', zh: '中止', es: 'Abortar', fr: 'Interrompre', ar: 'إيقاف' },
  'Preview': { hi: 'पूर्वावलोकन', zh: '预览', es: 'Vista previa', fr: 'Aperçu', ar: 'معاينة' },
  'Type': { hi: 'प्रकार', zh: '类型', es: 'Tipo', fr: 'Type', ar: 'النوع' },
  'Size': { hi: 'आकार', zh: '大小', es: 'Tamaño', fr: 'Taille', ar: 'الحجم' },
  'Font': { hi: 'फ़ॉन्ट', zh: '字体', es: 'Fuente', fr: 'Police', ar: 'الخط' },
  'Bold': { hi: 'बोल्ड', zh: '加粗', es: 'Negrita', fr: 'Gras', ar: 'عريض' },
  'Scale': { hi: 'स्केल', zh: '缩放比例', es: 'Escala', fr: 'Échelle', ar: 'المقياس' },
  'Quality': { hi: 'गुणवत्ता', zh: '质量', es: 'Calidad', fr: 'Qualité', ar: 'الجودة' },
  'Opacity': { hi: 'अपारदर्शिता', zh: '不透明度', es: 'Opacidad', fr: 'Opacité', ar: 'الشفافية' },
  'Angle': { hi: 'कोण', zh: '角度', es: 'Ángulo', fr: 'Angle', ar: 'الزاوية' },
  'Position': { hi: 'स्थिति', zh: '位置', es: 'Posición', fr: 'Position', ar: 'الموضع' },
  'Format': { hi: 'फ़ॉर्मैट', zh: '格式', es: 'Formato', fr: 'Format', ar: 'التنسيق' },
  'Margin': { hi: 'मार्जिन', zh: '页边距', es: 'Margen', fr: 'Marge', ar: 'الهامش' },
  'Orientation': { hi: 'अभिविन्यास', zh: '方向', es: 'Orientación', fr: 'Orientation', ar: 'الاتجاه' },
  'Auto': { hi: 'स्वचालित', zh: '自动', es: 'Automático', fr: 'Auto', ar: 'تلقائي' },
  'Portrait': { hi: 'पोर्ट्रेट', zh: '纵向', es: 'Vertical', fr: 'Portrait', ar: 'عمودي' },
  'Landscape': { hi: 'लैंडस्केप', zh: '横向', es: 'Horizontal', fr: 'Paysage', ar: 'أفقي' },
  'Page': { hi: 'पेज', zh: '第', es: 'Página', fr: 'Page', ar: 'صفحة' },
  'Pages': { hi: 'पेज', zh: '页码', es: 'Páginas', fr: 'Pages', ar: 'الصفحات' },
  'of': { hi: 'में से', zh: '页 / 共', es: 'de', fr: 'sur', ar: 'من' },
  'Step': { hi: 'चरण', zh: '步骤', es: 'Paso', fr: 'Étape', ar: 'خطوة' },
  'Zoom in': { hi: 'ज़ूम इन करें', zh: '放大', es: 'Acercar', fr: 'Zoom avant', ar: 'تكبير' },
  'Zoom out': { hi: 'ज़ूम आउट करें', zh: '缩小', es: 'Alejar', fr: 'Zoom arrière', ar: 'تصغير' },
  'Previous page': { hi: 'पिछला पेज', zh: '上一页', es: 'Página anterior', fr: 'Page précédente', ar: 'الصفحة السابقة' },
  'Next page': { hi: 'अगला पेज', zh: '下一页', es: 'Página siguiente', fr: 'Page suivante', ar: 'الصفحة التالية' },
  'Live Preview': { hi: 'लाइव पूर्वावलोकन', zh: '实时预览', es: 'Vista previa en vivo', fr: 'Aperçu en direct', ar: 'معاينة مباشرة' },
  'Output preview': { hi: 'आउटपुट पूर्वावलोकन', zh: '输出预览', es: 'Vista previa del resultado', fr: 'Aperçu du résultat', ar: 'معاينة الناتج' },
  'No file loaded yet': { hi: 'अभी कोई फ़ाइल लोड नहीं हुई है', zh: '尚未加载文件', es: 'Aún no se ha cargado ningún archivo', fr: 'Aucun fichier chargé pour le moment', ar: 'لم يُحمّل أي ملف بعد' },
  'Drop files anywhere in the window or click Add Files on the left.': {
    hi: 'विंडो में कहीं भी फ़ाइलें छोड़ें या बाईं ओर फ़ाइलें जोड़ें पर क्लिक करें।',
    zh: '将文件拖放到窗口任意位置，或点击左侧的“添加文件”。',
    es: 'Suelta archivos en cualquier parte de la ventana o pulsa Añadir archivos.',
    fr: 'Déposez des fichiers n’importe où dans la fenêtre ou cliquez sur Ajouter des fichiers.',
    ar: 'أفلت الملفات في أي مكان داخل النافذة أو انقر على «إضافة ملفات».',
  },
  '· Ready to process locally': { hi: '· स्थानीय रूप से प्रोसेस करने के लिए तैयार', zh: '· 已准备好本地处理', es: '· Listo para procesar localmente', fr: '· Prêt à être traité localement', ar: '· جاهز للمعالجة محلياً' },
  'Before:': { hi: 'पहले:', zh: '处理前：', es: 'Antes:', fr: 'Avant :', ar: 'قبل:' },
  '· After:': { hi: '· बाद में:', zh: '· 处理后：', es: '· Después:', fr: '· Après :', ar: '· بعد:' },
  'Group': { hi: 'समूह', zh: '分组', es: 'Grupo', fr: 'Groupe', ar: 'المجموعة' },
  'Status': { hi: 'स्थिति', zh: '状态', es: 'Estado', fr: 'Statut', ar: 'الحالة' },
  'Time': { hi: 'समय', zh: '耗时', es: 'Tiempo', fr: 'Durée', ar: 'الوقت' },
  'Output': { hi: 'आउटपुट', zh: '输出', es: 'Salida', fr: 'Sortie', ar: 'الناتج' },
  'Details': { hi: 'विवरण', zh: '详情', es: 'Detalles', fr: 'Détails', ar: 'التفاصيل' },
  'Tool': { hi: 'टूल', zh: '工具', es: 'Herramienta', fr: 'Outil', ar: 'الأداة' },
  'Notes': { hi: 'टिप्पणियाँ', zh: '说明', es: 'Notas', fr: 'Notes', ar: 'ملاحظات' },
  'Feature': { hi: 'सुविधा', zh: '功能', es: 'Función', fr: 'Fonctionnalité', ar: 'الميزة' },
  'px': { hi: 'px', zh: 'px', es: 'px', fr: 'px', ar: 'بكسل' },
  'pt': { hi: 'pt', zh: 'pt', es: 'pt', fr: 'pt', ar: 'نقطة' },
  'ms': { hi: 'ms', zh: '毫秒', es: 'ms', fr: 'ms', ar: 'مللي ثانية' },
  'MB': { hi: 'MB', zh: 'MB', es: 'MB', fr: 'MB', ar: 'م.ب' },
  'DPI': { hi: 'DPI', zh: 'DPI', es: 'DPI', fr: 'DPI', ar: 'DPI' },
  'px²': { hi: 'px²', zh: 'px²', es: 'px²', fr: 'px²', ar: 'بكسل²' },
  'item(s)': { hi: 'आइटम', zh: '项', es: 'elemento(s)', fr: 'élément(s)', ar: 'عنصر' },
  'pages)': { hi: 'पेज)', zh: '页）', es: 'páginas)', fr: 'pages)', ar: 'صفحة)' },
  'page(s) loaded': { hi: 'पेज लोड हुए', zh: '页已加载', es: 'página(s) cargada(s)', fr: 'page(s) chargée(s)', ar: 'صفحة محمّلة' },
  'chars)': { hi: 'अक्षर)', zh: '字符）', es: 'caracteres)', fr: 'caractères)', ar: 'حرف)' },
  'tools': { hi: 'टूल', zh: '个工具', es: 'herramientas', fr: 'outils', ar: 'أدوات' },

  // OnboardingTooltip
  'Quick tour': { hi: 'त्वरित परिचय', zh: '快速导览', es: 'Recorrido rápido', fr: 'Visite rapide', ar: 'جولة سريعة' },
  'Dismiss tour': { hi: 'परिचय बंद करें', zh: '关闭导览', es: 'Cerrar recorrido', fr: 'Fermer la visite', ar: 'إغلاق الجولة' },

  // HomeDashboard
  'Filter tools...': { hi: 'टूल खोजें...', zh: '筛选工具...', es: 'Filtrar herramientas...', fr: 'Filtrer les outils...', ar: 'تصفية الأدوات...' },
  'All': { hi: 'सभी', zh: '全部', es: 'Todos', fr: 'Tous', ar: 'الكل' },
  'Batch': { hi: 'बैच', zh: '批量', es: 'Lote', fr: 'Lot', ar: 'دفعة' },
  '1st-use pack': { hi: 'प्रथम-उपयोग पैक', zh: '首次使用包', es: 'Paquete inicial', fr: 'Pack 1re utilisation', ar: 'حزمة الاستخدام الأول' },
  'View all': { hi: 'सभी देखें', zh: '查看全部', es: 'Ver todo', fr: 'Tout voir', ar: 'عرض الكل' },
  'No tools match': { hi: 'कोई टूल मेल नहीं खाता:', zh: '没有匹配的工具：', es: 'Ninguna herramienta coincide con', fr: 'Aucun outil ne correspond à', ar: 'لا توجد أدوات تطابق' },

  // Base64Tool
  'Change file': { hi: 'फ़ाइल बदलें', zh: '更换文件', es: 'Cambiar archivo', fr: 'Changer de fichier', ar: 'تغيير الملف' },
  'Remove file': { hi: 'फ़ाइल हटाएँ', zh: '移除文件', es: 'Quitar archivo', fr: 'Supprimer le fichier', ar: 'إزالة الملف' },

  // PageThumbnailEditor
  'Odd': { hi: 'विषम', zh: '奇数页', es: 'Impares', fr: 'Impaires', ar: 'فردية' },
  'Even': { hi: 'सम', zh: '偶数页', es: 'Pares', fr: 'Paires', ar: 'زوجية' },

  // DesktopRingOverlay
  'Could not finish operation': { hi: 'कार्य पूरा नहीं हो सका', zh: '无法完成操作', es: 'No se pudo completar la operación', fr: 'Impossible de terminer l’opération', ar: 'تعذّر إتمام العملية' },
  'Open file': { hi: 'फ़ाइल खोलें', zh: '打开文件', es: 'Abrir archivo', fr: 'Ouvrir le fichier', ar: 'فتح الملف' },
  'Show in folder': { hi: 'फ़ोल्डर में दिखाएँ', zh: '在文件夹中显示', es: 'Mostrar en carpeta', fr: 'Afficher dans le dossier', ar: 'إظهار في المجلد' },

  // RemoveBackgroundEditor
  'PNG (Transparent)': { hi: 'PNG (पारदर्शी)', zh: 'PNG（透明）', es: 'PNG (Transparente)', fr: 'PNG (Transparent)', ar: 'PNG (شفاف)' },
  'WebP (Alpha)': { hi: 'WebP (अल्फ़ा)', zh: 'WebP（透明通道）', es: 'WebP (Alfa)', fr: 'WebP (Alpha)', ar: 'WebP (ألفا)' },
  'JPG (Solid background)': { hi: 'JPG (ठोस पृष्ठभूमि)', zh: 'JPG（纯色背景）', es: 'JPG (Fondo sólido)', fr: 'JPG (Fond uni)', ar: 'JPG (خلفية مصمتة)' },

  // DownloadApp
  'Coming soon': { hi: 'जल्द आ रहा है', zh: '即将推出', es: 'Próximamente', fr: 'Bientôt disponible', ar: 'قريباً' },
  'Desktop installer is not configured yet': { hi: 'डेस्कटॉप इंस्टॉलर अभी कॉन्फ़िगर नहीं है', zh: '桌面安装程序尚未配置', es: 'El instalador de escritorio aún no está configurado', fr: 'Le programme d’installation n’est pas encore configuré', ar: 'مثبّت سطح المكتب غير مهيّأ بعد' },
  'Installer is being prepared, check back soon.': { hi: 'इंस्टॉलर तैयार हो रहा है, कृपया जल्द फिर देखें।', zh: '安装程序正在准备中，请稍后再试。', es: 'El instalador se está preparando, vuelve pronto.', fr: 'Le programme d’installation est en préparation, revenez bientôt.', ar: 'يجري تجهيز المثبّت، يُرجى التحقق مجدداً قريباً.' },
  'View downloads': { hi: 'डाउनलोड देखें', zh: '查看下载', es: 'Ver descargas', fr: 'Voir les téléchargements', ar: 'عرض التنزيلات' },
  'All downloads': { hi: 'सभी डाउनलोड', zh: '全部下载', es: 'Todas las descargas', fr: 'Tous les téléchargements', ar: 'جميع التنزيلات' },
  'Install as web app': { hi: 'वेब ऐप के रूप में इंस्टॉल करें', zh: '安装为网页应用', es: 'Instalar como aplicación web', fr: 'Installer comme application web', ar: 'التثبيت كتطبيق ويب' },
  'Web app installed': { hi: 'वेब ऐप इंस्टॉल हो गया', zh: '网页应用已安装', es: 'Aplicación web instalada', fr: 'Application web installée', ar: 'تم تثبيت تطبيق الويب' },
  'Windows may warn because the app is not code-signed yet. Click More info → Run anyway.': {
    hi: 'Windows चेतावनी दे सकता है क्योंकि ऐप अभी कोड-साइन नहीं है। अधिक जानकारी → फिर भी चलाएँ चुनें।',
    zh: '由于应用尚未进行代码签名，Windows 可能会显示警告。点击“更多信息”→“仍要运行”。',
    es: 'Windows puede mostrar una advertencia porque la app aún no está firmada. Pulsa Más información → Ejecutar de todas formas.',
    fr: 'Windows peut afficher un avertissement car l’application n’est pas encore signée. Cliquez sur Informations complémentaires → Exécuter quand même.',
    ar: 'قد يعرض Windows تحذيراً لأن التطبيق غير موقّع رقمياً بعد. انقر على «معلومات إضافية» ← «التشغيل على أي حال».',
  },
  'Install DropPDF as web app': { hi: 'DropPDF को वेब ऐप के रूप में इंस्टॉल करें', zh: '将 DropPDF 安装为网页应用', es: 'Instalar DropPDF como aplicación web', fr: 'Installer DropPDF comme application web', ar: 'تثبيت DropPDF كتطبيق ويب' },
  'Install DropPDF as web app on iOS': { hi: 'iOS पर DropPDF को वेब ऐप के रूप में इंस्टॉल करें', zh: '在 iOS 上将 DropPDF 安装为网页应用', es: 'Instalar DropPDF como aplicación web en iOS', fr: 'Installer DropPDF comme application web sur iOS', ar: 'تثبيت DropPDF كتطبيق ويب على iOS' },
  '1. Tap': { hi: '1. टैप करें', zh: '1. 点击', es: '1. Toca', fr: '1. Touchez', ar: '1. انقر على' },
  'Share': { hi: 'शेयर', zh: '分享', es: 'Compartir', fr: 'Partager', ar: 'مشاركة' },
  'in Safari.': { hi: 'Safari में।', zh: '（在 Safari 中）。', es: 'en Safari.', fr: 'dans Safari.', ar: 'في Safari.' },
  '2. Tap': { hi: '2. टैप करें', zh: '2. 点击', es: '2. Toca', fr: '2. Touchez', ar: '2. انقر على' },
  'Add to Home Screen': { hi: 'होम स्क्रीन में जोड़ें', zh: '添加到主屏幕', es: 'Añadir a pantalla de inicio', fr: 'Sur l’écran d’accueil', ar: 'إضافة إلى الشاشة الرئيسية' },

  // LandingPage
  'Open full workspace →': { hi: 'पूरा कार्यक्षेत्र खोलें →', zh: '打开完整工作区 →', es: 'Abrir espacio de trabajo →', fr: 'Ouvrir l’espace de travail →', ar: 'فتح مساحة العمل الكاملة ←' },
  'Originals untouched': { hi: 'मूल फ़ाइलें सुरक्षित', zh: '原始文件不受影响', es: 'Originales intactos', fr: 'Originaux intacts', ar: 'الملفات الأصلية دون تغيير' },
  'Source documents are never overwritten. Every run creates a cleanly named new output copy.': {
    hi: 'मूल दस्तावेज़ कभी ओवरराइट नहीं होते। हर बार एक साफ़ नाम वाली नई कॉपी बनती है।',
    zh: '源文档绝不会被覆盖。每次操作都会创建一个命名清晰的新副本。',
    es: 'Los documentos originales nunca se sobrescriben. Cada ejecución crea una copia nueva con un nombre claro.',
    fr: 'Les documents sources ne sont jamais écrasés. Chaque exécution crée une nouvelle copie clairement nommée.',
    ar: 'لا تُستبدل المستندات الأصلية أبداً. كل عملية تُنشئ نسخة ناتجة جديدة باسم واضح.',
  },
  'EXIF location data removed': { hi: 'EXIF स्थान डेटा हटाया गया', zh: '已移除 EXIF 位置信息', es: 'Datos de ubicación EXIF eliminados', fr: 'Données de localisation EXIF supprimées', ar: 'إزالة بيانات موقع EXIF' },
  'Strip hidden camera GPS coordinates, device tags, and PDF author metadata before sharing.': {
    hi: 'साझा करने से पहले छिपे कैमरा GPS निर्देशांक, डिवाइस टैग और PDF लेखक मेटाडेटा हटाएँ।',
    zh: '分享前清除隐藏的相机 GPS 坐标、设备标签和 PDF 作者元数据。',
    es: 'Elimina coordenadas GPS ocultas de la cámara, etiquetas del dispositivo y metadatos del autor del PDF antes de compartir.',
    fr: 'Supprimez les coordonnées GPS cachées, balises d’appareil et métadonnées d’auteur PDF avant de partager.',
    ar: 'أزل إحداثيات GPS المخفية ووسوم الجهاز وبيانات مؤلف PDF قبل المشاركة.',
  },
  'Output beside the original': { hi: 'मूल फ़ाइल के पास आउटपुट', zh: '输出保存在原文件旁', es: 'Salida junto al original', fr: 'Sortie à côté de l’original', ar: 'حفظ الناتج بجانب الملف الأصلي' },
  'Desktop builds save results right beside the source file; browsers download cleanly to disk.': {
    hi: 'डेस्कटॉप ऐप परिणाम सीधे मूल फ़ाइल के पास सहेजता है; ब्राउज़र सीधे डिस्क पर डाउनलोड करता है।',
    zh: '桌面版会将结果直接保存在源文件旁；浏览器版会干净地下载到磁盘。',
    es: 'La app de escritorio guarda los resultados junto al archivo original; el navegador los descarga al disco.',
    fr: 'La version bureau enregistre les résultats à côté du fichier source ; le navigateur les télécharge proprement.',
    ar: 'تحفظ نسخة سطح المكتب النتائج بجانب الملف المصدر مباشرة؛ بينما ينزّلها المتصفح إلى القرص.',
  },
  'Compress never enlarges': { hi: 'कंप्रेस फ़ाइल को कभी बड़ा नहीं करता', zh: '压缩绝不增大文件', es: 'Comprimir nunca agranda', fr: 'La compression n’agrandit jamais', ar: 'الضغط لا يكبّر الملف أبداً' },
  'Compression compares output bytes and automatically keeps the original if it is already smaller.': {
    hi: 'कंप्रेशन आउटपुट बाइट्स की तुलना करता है और यदि मूल पहले से छोटा हो तो उसे अपने आप रखता है।',
    zh: '压缩会比较输出字节数，如果原文件已经更小，则自动保留原文件。',
    es: 'La compresión compara los bytes resultantes y conserva automáticamente el original si ya es más pequeño.',
    fr: 'La compression compare la taille du résultat et conserve automatiquement l’original s’il est déjà plus petit.',
    ar: 'يقارن الضغط حجم الناتج ويحتفظ تلقائياً بالملف الأصلي إذا كان أصغر بالفعل.',
  },

  // LandingIllustrations
  'Combined': { hi: 'संयुक्त', zh: '已合并', es: 'Combinado', fr: 'Combiné', ar: 'مدمج' },
  'Local OCR': { hi: 'स्थानीय OCR', zh: '本地 OCR', es: 'OCR local', fr: 'OCR local', ar: 'OCR محلي' },
  'Signed': { hi: 'हस्ताक्षरित', zh: '已签名', es: 'Firmado', fr: 'Signé', ar: 'موقّع' },
  'Drop here': { hi: 'यहाँ छोड़ें', zh: '拖放到此处', es: 'Soltar aquí', fr: 'Déposer ici', ar: 'أفلت هنا' },
  'Drop': { hi: 'छोड़ें', zh: '拖放', es: 'Soltar', fr: 'Déposer', ar: 'أفلت' },
  'Explorer › Invoices': { hi: 'फ़ाइल एक्सप्लोरर › इनवॉइस', zh: '资源管理器 › 发票', es: 'Explorador › Facturas', fr: 'Explorateur › Factures', ar: 'المستكشف › الفواتير' },

  // RingDemo
  'Text Recognized': { hi: 'टेक्स्ट पहचाना गया', zh: '已识别文本', es: 'Texto reconocido', fr: 'Texte reconnu', ar: 'تم التعرّف على النص' },
  'Subject': { hi: 'विषय', zh: '主体', es: 'Sujeto', fr: 'Sujet', ar: 'العنصر' },
  'Documents': { hi: 'दस्तावेज़', zh: '文档', es: 'Documentos', fr: 'Documents', ar: 'المستندات' },
  'Invoices 2026': { hi: 'इनवॉइस 2026', zh: '发票 2026', es: 'Facturas 2026', fr: 'Factures 2026', ar: 'فواتير 2026' },
  'Scanned Receipts': { hi: 'स्कैन की गई रसीदें', zh: '扫描收据', es: 'Recibos escaneados', fr: 'Reçus numérisés', ar: 'إيصالات ممسوحة ضوئياً' },
  'Contracts': { hi: 'अनुबंध', zh: '合同', es: 'Contratos', fr: 'Contrats', ar: 'العقود' },
  '3 pages · Sample PDF': { hi: '3 पेज · नमूना PDF', zh: '3 页 · 示例 PDF', es: '3 páginas · PDF de muestra', fr: '3 pages · PDF exemple', ar: '3 صفحات · PDF تجريبي' },
  'Or try it for real': { hi: 'या इसे वास्तविक रूप से आज़माएँ', zh: '或者亲自试一试', es: 'O pruébalo de verdad', fr: 'Ou essayez-le pour de vrai', ar: 'أو جرّبه فعلياً' },
  'Drop an actual PDF or image from your computer here — the real ring opens and runs locally in your browser.': {
    hi: 'अपने कंप्यूटर से एक वास्तविक PDF या छवि यहाँ छोड़ें — असली रिंग आपके ब्राउज़र में स्थानीय रूप से खुलकर चलेगी।',
    zh: '将电脑中的真实 PDF 或图像拖放到此处——真正的环形菜单会在您的浏览器中本地运行。',
    es: 'Suelta aquí un PDF o una imagen real de tu equipo: el anillo real se abre y se ejecuta localmente en tu navegador.',
    fr: 'Déposez ici un vrai PDF ou une image depuis votre ordinateur : le véritable anneau s’ouvre et s’exécute localement.',
    ar: 'أفلت ملف PDF أو صورة فعلية من جهازك هنا — تُفتح الحلقة الحقيقية وتعمل محلياً في متصفحك.',
  },
  'Choose a real file': { hi: 'वास्तविक फ़ाइल चुनें', zh: '选择真实文件', es: 'Elegir un archivo real', fr: 'Choisir un vrai fichier', ar: 'اختر ملفاً فعلياً' },

  // SimulateRingPage
  'Desktop Ring Simulator': { hi: 'डेस्कटॉप रिंग सिम्युलेटर', zh: '桌面环形菜单模拟器', es: 'Simulador del anillo de escritorio', fr: 'Simulateur de l’anneau bureau', ar: 'محاكي حلقة سطح المكتب' },
  'Test customized ring layouts, sizes, presets, and file-type detection directly in your browser using the shared Ring state machine.': {
    hi: 'साझा रिंग स्टेट मशीन का उपयोग कर अपने ब्राउज़र में कस्टम रिंग लेआउट, आकार, प्रीसेट और फ़ाइल-प्रकार पहचान का परीक्षण करें।',
    zh: '使用共享环形状态机，直接在浏览器中测试自定义环形布局、大小、预设和文件类型检测。',
    es: 'Prueba diseños, tamaños, preajustes y detección de tipos de archivo del anillo directamente en tu navegador.',
    fr: 'Testez les dispositions, tailles, préréglages et détections de types de fichiers directement dans votre navigateur.',
    ar: 'اختبر تخطيطات الحلقة المخصّصة وأحجامها وإعداداتها المسبقة واكتشاف أنواع الملفات مباشرةً في المتصفح.',
  },
  'Open Ring at Center': { hi: 'केंद्र में रिंग खोलें', zh: '在中心打开环形菜单', es: 'Abrir anillo en el centro', fr: 'Ouvrir l’anneau au centre', ar: 'فتح الحلقة في المنتصف' },
  'Drag this card anywhere here to pop the customized ring': {
    hi: 'कस्टम रिंग खोलने के लिए इस कार्ड को यहाँ कहीं भी खींचें',
    zh: '将此卡片拖动到此处任意位置以弹出自定义环形菜单',
    es: 'Arrastra esta tarjeta a cualquier lugar aquí para abrir el anillo personalizado',
    fr: 'Faites glisser cette carte n’importe où ici pour afficher l’anneau personnalisé',
    ar: 'اسحب هذه البطاقة إلى أي مكان هنا لإظهار الحلقة المخصّصة',
  },

  // SelfTestPage
  'Back to App': { hi: 'ऐप पर वापस जाएँ', zh: '返回应用', es: 'Volver a la app', fr: 'Retour à l’app', ar: 'العودة إلى التطبيق' },
  'DropPDF Dev Self-Test Suite': { hi: 'DropPDF डेवलपर सेल्फ़-टेस्ट सूट', zh: 'DropPDF 开发自测套件', es: 'Suite de autodiagnóstico de DropPDF', fr: 'Suite d’autotest DropPDF', ar: 'مجموعة الاختبار الذاتي للمطورين' },
  'Tools': { hi: 'टूल', zh: '工具', es: 'Herramientas', fr: 'Outils', ar: 'أدوات' },
  'PASS:': { hi: 'सफल:', zh: '通过：', es: 'OK:', fr: 'RÉUSSI :', ar: 'ناجح:' },
  '· BEST-EFFORT:': { hi: '· सर्वोत्तम प्रयास:', zh: '· 尽力支持：', es: '· MEJOR ESFUERZO:', fr: '· MEILLEUR EFFORT :', ar: '· بأفضل جهد:' },
  '· FAIL:': { hi: '· विफल:', zh: '· 失败：', es: '· FALLO:', fr: '· ÉCHEC :', ar: '· فاشل:' },
  'Details / Error': { hi: 'विवरण / त्रुटि', zh: '详情 / 错误', es: 'Detalles / Error', fr: 'Détails / Erreur', ar: 'التفاصيل / الخطأ' },
  '150-Page PDF Worker & Lazy Thumbnail Benchmark': { hi: '150-पेज PDF Worker और लेज़ी थंबनेल बेंचमार्क', zh: '150 页 PDF Worker 与懒加载缩略图基准测试', es: 'Prueba de rendimiento PDF de 150 páginas', fr: 'Benchmark PDF 150 pages et vignettes', ar: 'اختبار أداء PDF من 150 صفحة والصور المصغرة' },
  'Encode Toolkit Self-Test (/encode — website only)': { hi: 'Encode टूलकिट सेल्फ़-टेस्ट (/encode — केवल वेबसाइट)', zh: 'Encode 工具箱自测（/encode — 仅网站）', es: 'Autodiagnóstico de Encode (/encode — solo web)', fr: 'Autotest Encode (/encode — site web)', ar: 'اختبار أدوات Encode (/encode — الموقع فقط)' },
  'Sub-tool': { hi: 'उप-टूल', zh: '子工具', es: 'Subherramienta', fr: 'Sous-outil', ar: 'الأداة الفرعية' },

  // EncodePage & EncodeLearnAndDev
  'Image Data URI → CSS Rule': { hi: 'छवि Data URI → CSS नियम', zh: '图像 Data URI → CSS 规则', es: 'Data URI de imagen → Regla CSS', fr: 'Data URI d’image → Règle CSS', ar: 'Data URI للصورة ← قاعدة CSS' },
  'CSS Rule → Image Data URI': { hi: 'CSS नियम → छवि Data URI', zh: 'CSS 规则 → 图像 Data URI', es: 'Regla CSS → Data URI de imagen', fr: 'Règle CSS → Data URI d’image', ar: 'قاعدة CSS ← Data URI للصورة' },
  'Download decompressed file': { hi: 'डिकंप्रेस फ़ाइल डाउनलोड करें', zh: '下载解压后的文件', es: 'Descargar archivo descomprimido', fr: 'Télécharger le fichier décompressé', ar: 'تنزيل الملف المفكوك ضغطه' },
  'Shrink test:': { hi: 'संपीड़न परीक्षण:', zh: '压缩测试：', es: 'Prueba de reducción:', fr: 'Test de réduction :', ar: 'اختبار التقليص:' },
  '% smaller)': { hi: '% छोटा)', zh: '% 更小）', es: '% más pequeño)', fr: '% plus petit)', ar: '% أصغر)' },
  'Download .gz': { hi: '.gz डाउनलोड करें', zh: '下载 .gz', es: 'Descargar .gz', fr: 'Télécharger .gz', ar: 'تنزيل .gz' },
  'A Data URI embeds a small file directly inside a URL string using the syntax below:': {
    hi: 'Data URI नीचे दिए गए सिंटैक्स का उपयोग कर एक छोटी फ़ाइल को सीधे URL स्ट्रिंग के भीतर एम्बेड करता है:',
    zh: 'Data URI 使用以下语法将小文件直接嵌入 URL 字符串中：',
    es: 'Un Data URI incrusta un archivo pequeño directamente dentro de una cadena URL usando esta sintaxis:',
    fr: 'Un Data URI intègre un petit fichier directement dans une chaîne URL avec la syntaxe suivante :',
    ar: 'يُضمّن Data URI ملفاً صغيراً مباشرةً داخل سلسلة URL باستخدام الصيغة أدناه:',
  },

  // AnnotateEditor
  'Signature / Image': { hi: 'हस्ताक्षर / छवि', zh: '签名 / 图像', es: 'Firma / Imagen', fr: 'Signature / Image', ar: 'توقيع / صورة' },
  'Text': { hi: 'टेक्स्ट', zh: '文本', es: 'Texto', fr: 'Texte', ar: 'نص' },
  'Highlight': { hi: 'हाइलाइट', zh: '高亮', es: 'Resaltado', fr: 'Surlignage', ar: 'تظليل' },
  'Custom color picker': { hi: 'कस्टम रंग चयनकर्ता', zh: '自定义颜色选择器', es: 'Selector de color personalizado', fr: 'Sélecteur de couleur personnalisé', ar: 'منتقي ألوان مخصّص' },
  'Draw a signature (margins auto-trimmed) or upload an image:': {
    hi: 'हस्ताक्षर बनाएँ (मार्जिन अपने आप काटे जाएँगे) या एक छवि अपलोड करें:',
    zh: '绘制签名（自动裁剪留白）或上传图像：',
    es: 'Dibuja una firma (márgenes recortados automáticamente) o sube una imagen:',
    fr: 'Dessinez une signature (marges rognées automatiquement) ou importez une image :',
    ar: 'ارسم توقيعاً (تُقصّ الهوامش تلقائياً) أو حمّل صورة:',
  },
  'Upload Image': { hi: 'छवि अपलोड करें', zh: '上传图像', es: 'Subir imagen', fr: 'Importer une image', ar: 'رفع صورة' },
  'Place Centered': { hi: 'केंद्र में रखें', zh: '居中放置', es: 'Centrar', fr: 'Placer au centre', ar: 'وضع في المنتصف' },
  'New images place centered inside 25% page width × 15% page height (preserving aspect ratio).': {
    hi: 'नई छवियाँ अनुपात बनाए रखते हुए पेज की 25% चौड़ाई × 15% ऊँचाई के केंद्र में रखी जाती हैं।',
    zh: '新图像会按原比例居中放置在页面宽度 25% × 高度 15% 的区域内。',
    es: 'Las nuevas imágenes se colocan centradas en el 25% del ancho × 15% del alto (manteniendo la proporción).',
    fr: 'Les nouvelles images sont centrées dans 25 % de la largeur × 15 % de la hauteur (proportions conservées).',
    ar: 'تُوضع الصور الجديدة في المنتصف ضمن 25% من عرض الصفحة × 15% من ارتفاعها (مع الحفاظ على النسبة).',
  },
  'Text (e.g. APPROVED)': { hi: 'टेक्स्ट (जैसे APPROVED)', zh: '文本（例如 APPROVED）', es: 'Texto (ej. APROBADO)', fr: 'Texte (ex. APPROUVÉ)', ar: 'نص (مثل: معتمد)' },
  'Add Text': { hi: 'टेक्स्ट जोड़ें', zh: '添加文本', es: 'Añadir texto', fr: 'Ajouter du texte', ar: 'إضافة نص' },
  'Text font size in pixels': { hi: 'पिक्सेल में फ़ॉन्ट आकार', zh: '像素字体大小', es: 'Tamaño de fuente en píxeles', fr: 'Taille de police en pixels', ar: 'حجم الخط بالبكسل' },
  'Saves as': { hi: 'सहेजा जाएगा', zh: '保存为', es: 'Se guarda como', fr: 'Enregistré en', ar: 'يُحفظ بمقاس' },
  'pt in PDF (scale:': { hi: 'pt PDF में (स्केल:', zh: 'pt（PDF 中，比例：', es: 'pt en PDF (escala:', fr: 'pt dans le PDF (échelle :', ar: 'نقطة في PDF (المقياس:' },
  'px/pt). Double-click any text box to edit.': { hi: 'px/pt)। संपादित करने के लिए किसी भी टेक्स्ट बॉक्स पर डबल-क्लिक करें।', zh: 'px/pt）。双击任意文本框即可编辑。', es: 'px/pt). Haz doble clic en cualquier cuadro de texto para editarlo.', fr: 'px/pt). Double-cliquez sur une zone de texte pour la modifier.', ar: 'بكسل/نقطة). انقر نقراً مزدوجاً على أي مربع نص لتعديله.' },
  'Highlight tint:': { hi: 'हाइलाइट रंग:', zh: '高亮色调：', es: 'Color de resaltado:', fr: 'Teinte de surlignage :', ar: 'لون التظليل:' },
  'Click page to highlight': { hi: 'हाइलाइट करने के लिए पेज पर क्लिक करें', zh: '点击页面进行高亮', es: 'Haz clic en la página para resaltar', fr: 'Cliquez sur la page pour surligner', ar: 'انقر على الصفحة للتظليل' },
  'Selected:': { hi: 'चयनित:', zh: '已选中：', es: 'Seleccionado:', fr: 'Sélectionné :', ar: 'المحدد:' },
  'Toggle aspect ratio lock': { hi: 'अनुपात लॉक बदलें', zh: '切换宽高比锁定', es: 'Alternar bloqueo de proporción', fr: 'Basculer le verrouillage des proportions', ar: 'تبديل قفل نسبة العرض إلى الارتفاع' },
  'Drag body to move · Drag corners to resize · Arrow keys move 1 px (Shift+Arrow 10 px) · Delete removes.': {
    hi: 'स्थानांतरित करने के लिए बीच से खींचें · आकार बदलने के लिए कोने खींचें · तीर कुंजी 1 px (Shift+तीर 10 px) · Delete हटाता है।',
    zh: '拖动主体移动 · 拖动边角调整大小 · 方向键移动 1 px（Shift+方向键 10 px）· Delete 删除。',
    es: 'Arrastra el centro para mover · las esquinas para redimensionar · Flechas 1 px (Shift+Flecha 10 px) · Delete elimina.',
    fr: 'Glissez le corps pour déplacer · les coins pour redimensionner · Flèches 1 px (Shift+Flèche 10 px) · Suppr efface.',
    ar: 'اسحب الجسم للتحريك · اسحب الزوايا لتغيير الحجم · الأسهم تحرك 1 بكسل (Shift+سهم 10 بكسل) · Delete يحذف.',
  },
  'Loading page preview...': { hi: 'पेज पूर्वावलोकन लोड हो रहा है...', zh: '正在加载页面预览...', es: 'Cargando vista previa de la página...', fr: 'Chargement de l’aperçu de la page...', ar: 'جارٍ تحميل معاينة الصفحة...' },
  'Signature or image': { hi: 'हस्ताक्षर या छवि', zh: '签名或图像', es: 'Firma o imagen', fr: 'Signature ou image', ar: 'توقيع أو صورة' },
  'Drag to rotate': { hi: 'घुमाने के लिए खींचें', zh: '拖动旋转', es: 'Arrastra para rotar', fr: 'Faites glisser pour faire pivoter', ar: 'اسحب للتدوير' },

  // RingPopover
  'Minimize': { hi: 'छोटा करें', zh: '最小化', es: 'Minimizar', fr: 'Réduire', ar: 'تصغير' },
  'Restore': { hi: 'पुनर्स्थापित करें', zh: '还原', es: 'Restaurar', fr: 'Restaurer', ar: 'استعادة' },
  'Finished': { hi: 'पूर्ण हुआ', zh: '已完成', es: 'Finalizado', fr: 'Terminé', ar: 'اكتمل' },
  'Saved to': { hi: 'यहाँ सहेजा गया', zh: '已保存到', es: 'Guardado en', fr: 'Enregistré dans', ar: 'تم الحفظ في' },
  'Automatic language detection': { hi: 'स्वचालित भाषा पहचान', zh: '自动语言检测', es: 'Detección automática de idioma', fr: 'Détection automatique de la langue', ar: 'اكتشاف تلقائي للغة' },
  'Automatic OCR detects English, Hindi, French, Spanish, Arabic, Simplified Chinese, and Gujarati (including mixed pages), skips pages that already have selectable text, and loads language packs only when needed.': {
    hi: 'स्वचालित OCR अंग्रेज़ी, हिन्दी, फ़्रेंच, स्पैनिश, अरबी, सरलीकृत चीनी और गुजराती (मिश्रित पेजों सहित) की पहचान करता है, चयन करने योग्य टेक्स्ट वाले पेजों को छोड़ देता है और भाषा पैक केवल आवश्यकता होने पर लोड करता है।',
    zh: '自动 OCR 可识别英语、印地语、法语、西班牙语、阿拉伯语、简体中文和古吉拉特语（包括混合页面），跳过已有可选文本的页面，并仅在需要时加载语言包。',
    es: 'El OCR automático detecta inglés, hindi, francés, español, árabe, chino simplificado y guyaratí (incluidas páginas mixtas), omite las páginas que ya tienen texto seleccionable y carga los paquetes solo cuando se necesitan.',
    fr: 'L’OCR automatique détecte l’anglais, l’hindi, le français, l’espagnol, l’arabe, le chinois simplifié et le gujarati (y compris les pages mixtes), ignore les pages contenant déjà du texte sélectionnable et ne charge les packs linguistiques qu’en cas de besoin.',
    ar: 'يكتشف OCR التلقائي الإنجليزية والهندية والفرنسية والإسبانية والعربية والصينية المبسطة والغوجاراتية (بما في ذلك الصفحات المختلطة)، ويتخطى الصفحات التي تحتوي على نص قابل للتحديد، ويحمّل حزم اللغة عند الحاجة فقط.',
  },
  'OCR confidence was too low or the script is unsupported — skipped instead of saving garbled text.': {
    hi: 'OCR विश्वसनीयता बहुत कम थी या लिपि समर्थित नहीं है — अस्पष्ट टेक्स्ट सहेजने के बजाय इसे छोड़ दिया गया।',
    zh: 'OCR 置信度过低或文字不受支持——已跳过，避免保存乱码。',
    es: 'La confianza del OCR fue demasiado baja o la escritura no es compatible: se omitió para evitar guardar texto ilegible.',
    fr: 'La confiance OCR était trop faible ou l’écriture n’est pas prise en charge — ignoré pour éviter d’enregistrer du texte illisible.',
    ar: 'كانت ثقة OCR منخفضة جدًا أو الخط غير مدعوم — تم التخطي بدلاً من حفظ نص غير مفهوم.',
  },
  'Language not supported yet — skipped instead of saving garbled text.': {
    hi: 'यह भाषा अभी समर्थित नहीं है — अस्पष्ट टेक्स्ट सहेजने के बजाय इसे छोड़ दिया गया।',
    zh: '暂不支持此语言——已跳过，避免保存乱码。',
    es: 'Idioma aún no compatible: se omitió para evitar guardar texto ilegible.',
    fr: 'Langue pas encore prise en charge — ignorée pour éviter d’enregistrer du texte illisible.',
    ar: 'اللغة غير مدعومة بعد — تم التخطي بدلاً من حفظ نص غير مفهوم.',
  },
  'New password': { hi: 'नया पासवर्ड', zh: '新密码', es: 'Nueva contraseña', fr: 'Nouveau mot de passe', ar: 'كلمة مرور جديدة' },
  'Confirm password': { hi: 'पासवर्ड की पुष्टि करें', zh: '确认密码', es: 'Confirmar contraseña', fr: 'Confirmer le mot de passe', ar: 'تأكيد كلمة المرور' },
  'More options (AES-256 permissions)': { hi: 'अधिक विकल्प (AES-256 अनुमतियाँ)', zh: '更多选项（AES-256 权限）', es: 'Más opciones (permisos AES-256)', fr: 'Plus d’options (permissions AES-256)', ar: 'خيارات إضافية (صلاحيات AES-256)' },
  'Allow printing': { hi: 'प्रिंट करने की अनुमति दें', zh: '允许打印', es: 'Permitir imprimir', fr: 'Autoriser l’impression', ar: 'السماح بالطباعة' },
  'Allow copying text & images': { hi: 'टेक्स्ट और छवियाँ कॉपी करने की अनुमति दें', zh: '允许复制文本和图像', es: 'Permitir copiar texto e imágenes', fr: 'Autoriser la copie du texte et des images', ar: 'السماح بنسخ النص والصور' },
  'Allow modifying pages': { hi: 'पेज संशोधित करने की अनुमति दें', zh: '允许修改页面', es: 'Permitir modificar páginas', fr: 'Autoriser la modification des pages', ar: 'السماح بتعديل الصفحات' },
  'Enter PDF password': { hi: 'PDF पासवर्ड दर्ज करें', zh: '输入 PDF 密码', es: 'Introduce la contraseña del PDF', fr: 'Saisissez le mot de passe du PDF', ar: 'أدخل كلمة مرور PDF' },
  'e.g. 1-2 or 1,3,5-7': { hi: 'उदाहरण: 1-2 या 1,3,5-7', zh: '例如 1-2 或 1,3,5-7', es: 'ej. 1-2 o 1,3,5-7', fr: 'ex. 1-2 ou 1,3,5-7', ar: 'مثال: 1-2 أو 1,3,5-7' },
  'Pages (default: all)': { hi: 'पेज (डिफ़ॉल्ट: सभी)', zh: '页码（默认：全部）', es: 'Páginas (predeterminado: todas)', fr: 'Pages (par défaut : toutes)', ar: 'الصفحات (الافتراضي: الكل)' },
  'all (or e.g. 1-2, 4)': { hi: 'सभी (या जैसे 1-2, 4)', zh: '全部（或例如 1-2, 4）', es: 'todas (o ej. 1-2, 4)', fr: 'toutes (ou ex. 1-2, 4)', ar: 'الكل (أو مثال: 1-2, 4)' },
  'Watermark text': { hi: 'वॉटरमार्क टेक्स्ट', zh: '水印文本', es: 'Texto de marca de agua', fr: 'Texte du filigrane', ar: 'نص العلامة المائية' },
  'English (eng)': { hi: 'अंग्रेज़ी (eng)', zh: '英语 (eng)', es: 'Inglés (eng)', fr: 'Anglais (eng)', ar: 'الإنجليزية (eng)' },
  'Hindi (hin)': { hi: 'हिन्दी (hin)', zh: '印地语 (hin)', es: 'Hindi (hin)', fr: 'Hindi (hin)', ar: 'الهندية (hin)' },
  'Gujarati (guj)': { hi: 'गुजराती (guj)', zh: '古吉拉特语 (guj)', es: 'Guyaratí (guj)', fr: 'Gujarati (guj)', ar: 'الغوجاراتية (guj)' },
  'English + Hindi': { hi: 'अंग्रेज़ी + हिन्दी', zh: '英语 + 印地语', es: 'Inglés + Hindi', fr: 'Anglais + Hindi', ar: 'الإنجليزية + الهندية' },
  'English + Gujarati': { hi: 'अंग्रेज़ी + गुजराती', zh: '英语 + 古吉拉特语', es: 'Inglés + Guyaratí', fr: 'Anglais + Gujarati', ar: 'الإنجليزية + الغوجاراتية' },
  'Current:': { hi: 'वर्तमान:', zh: '当前：', es: 'Actual:', fr: 'Actuel :', ar: 'الحالي:' },
  'Keep aspect ratio': { hi: 'अनुपात बनाए रखें', zh: '保持宽高比', es: 'Mantener proporción', fr: 'Conserver les proportions', ar: 'الحفاظ على نسبة العرض إلى الارتفاع' },
  'Allow enlarging beyond original size': { hi: 'मूल आकार से बड़ा करने की अनुमति दें', zh: '允许放大超过原始尺寸', es: 'Permitir ampliar más allá del tamaño original', fr: 'Autoriser l’agrandissement au-delà de la taille d’origine', ar: 'السماح بالتكبير بعد الحجم الأصلي' },
  'Capped at original size. Tick “Allow enlarging” to upscale.': {
    hi: 'मूल आकार पर सीमित। बड़ा करने के लिए “मूल आकार से बड़ा करने की अनुमति दें” चुनें।',
    zh: '已限制为原始大小。勾选“允许放大”以进行放大。',
    es: 'Limitado al tamaño original. Marca «Permitir ampliar» para escalar.',
    fr: 'Limité à la taille d’origine. Cochez « Autoriser l’agrandissement » pour agrandir.',
    ar: 'محدود بالحجم الأصلي. فعّل «السماح بالتكبير» للزيادة.',
  },
  'Requested size matches original — no copy will be written.': {
    hi: 'अनुरोधित आकार मूल के बराबर है — कोई नई कॉपी नहीं लिखी जाएगी।',
    zh: '请求的大小与原文件相同，不会写入新副本。',
    es: 'El tamaño solicitado coincide con el original; no se creará copia.',
    fr: 'La taille demandée correspond à l’original — aucune copie ne sera écrite.',
    ar: 'الحجم المطلوب يطابق الأصلي — لن تُكتب نسخة جديدة.',
  },
  'Move up': { hi: 'ऊपर ले जाएँ', zh: '上移', es: 'Subir', fr: 'Monter', ar: 'تحريك للأعلى' },
  'Move down': { hi: 'नीचे ले जाएँ', zh: '下移', es: 'Bajar', fr: 'Descendre', ar: 'تحريك للأسفل' },
  'Output filename (e.g. combined_merged.pdf)': { hi: 'आउटपुट फ़ाइल नाम (जैसे combined_merged.pdf)', zh: '输出文件名（例如 combined_merged.pdf）', es: 'Nombre del archivo de salida (ej. combined_merged.pdf)', fr: 'Nom du fichier de sortie (ex. combined_merged.pdf)', ar: 'اسم ملف الناتج (مثال: combined_merged.pdf)' },
  'Open in app instead': { hi: 'इसके बजाय ऐप में खोलें', zh: '改在应用中打开', es: 'Abrir en la app', fr: 'Ouvrir dans l’app', ar: 'فتح في التطبيق بدلاً من ذلك' },
  'Social links': {
    hi: 'सोशल लिंक',
    zh: '社交链接',
    es: 'Redes sociales',
    fr: 'Réseaux sociaux',
    ar: 'روابط التواصل الاجتماعي',
  },
  'Social media': {
    hi: 'सोशल मीडिया',
    zh: '社交媒体',
    es: 'Redes sociales',
    fr: 'Réseaux sociaux',
    ar: 'وسائل التواصل الاجتماعي',
  },
  'Follow DropPDF on Instagram': {
    hi: 'Instagram पर DropPDF को फ़ॉलो करें',
    zh: '在 Instagram 上关注 DropPDF',
    es: 'Sigue a DropPDF en Instagram',
    fr: 'Suivre DropPDF sur Instagram',
    ar: 'تابع DropPDF على إنستغرام',
  },
  'Follow DropPDF on Facebook': {
    hi: 'Facebook पर DropPDF को फ़ॉलो करें',
    zh: '在 Facebook 上关注 DropPDF',
    es: 'Sigue a DropPDF en Facebook',
    fr: 'Suivre DropPDF sur Facebook',
    ar: 'تابع DropPDF على فيسبوك',
  },
  'Follow DropPDF on X (Twitter)': {
    hi: 'X (Twitter) पर DropPDF को फ़ॉलो करें',
    zh: '在 X (Twitter) 上关注 DropPDF',
    es: 'Sigue a DropPDF en X (Twitter)',
    fr: 'Suivre DropPDF sur X (Twitter)',
    ar: 'تابع DropPDF على X (تويتر)',
  },
  'Follow DropPDF on Threads': {
    hi: 'Threads पर DropPDF को फ़ॉलो करें',
    zh: '在 Threads 上关注 DropPDF',
    es: 'Sigue a DropPDF en Threads',
    fr: 'Suivre DropPDF sur Threads',
    ar: 'تابع DropPDF على ثريدز',
  },
  'Email DropPDF support': {
    hi: 'DropPDF सहायता को ईमेल करें',
    zh: '给 DropPDF 支持发送电子邮件',
    es: 'Enviar correo al soporte de DropPDF',
    fr: 'Envoyer un e-mail au support DropPDF',
    ar: 'أرسل بريداً إلكترونياً إلى دعم DropPDF',
  },
};

let mergedUiText: Record<string, LocalizedText> = { ...UI_TEXT };
let extrasLoaded = false;
let inflightUiTextLoad: Promise<Record<string, LocalizedText>> | null = null;

/**
 * Dynamically loads extended non-English UI text dictionaries (docs, tools,
 * ring popover, desktop overlay, and settings bundles) and merges them into
 * the runtime lookup table. English always resolves directly to the key.
 */
export async function loadUiTextBundles(): Promise<Record<string, LocalizedText>> {
  if (extrasLoaded) return mergedUiText;
  if (inflightUiTextLoad) return inflightUiTextLoad;

  inflightUiTextLoad = Promise.all([
    import('./uiTextDocsAndTools'),
    import('./uiTextExtras'),
  ])
    .then(([docsMod, extrasMod]) => {
      mergedUiText = {
        ...UI_TEXT,
        ...docsMod.UI_TEXT_DOCS_AND_TOOLS,
        ...extrasMod.UI_TEXT_EXTRAS,
      };
      extrasLoaded = true;
      return mergedUiText;
    })
    .finally(() => {
      inflightUiTextLoad = null;
    });

  return inflightUiTextLoad;
}

export function getUiText(language: UiLanguage, english: string): string {
  if (language === 'en') return english;
  const entry = mergedUiText[english];
  return entry ? entry[language] : english;
}
