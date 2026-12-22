import type { UiLanguage } from '../i18n/translations';

export interface LearnIntroCopy {
  heading: string;
  firstParagraph: string;
}

export const LEARN_INTROS: Record<
  'whatIs' | 'algorithm' | 'characters' | 'ascii',
  Record<UiLanguage, LearnIntroCopy>
> = {
  whatIs: {
    en: {
      heading: 'What is Base64?',
      firstParagraph:
        'Base64 turns raw binary bytes into 64 printable ASCII characters so files and text travel cleanly through text-only channels like JSON, emails, HTML, and URLs. Because every 3 bytes become 4 characters, the encoded string is about 33% larger (plus up to two "=" padding signs). Most importantly, Base64 is encoding, NOT encryption: anyone can reverse it instantly without a key.',
    },
    hi: {
      heading: 'Base64 क्या है?',
      firstParagraph:
        'Base64 कच्चे बाइनरी बाइट्स को 64 प्रिंटेबल ASCII अक्षरों में बदल देता है ताकि डेटा JSON, ईमेल, HTML और URL जैसे टेक्स्ट माध्यमों में बिना टूटे चल सके। हर 3 बाइट 4 अक्षरों में बदलते हैं, इसलिए आकार लगभग 33% बढ़ जाता है। याद रखें कि Base64 केवल एन्कोडिंग है, एन्क्रिप्शन नहीं — कोई भी इसे बिना चाबी के तुरंत डीकोड कर सकता है।',
    },
    zh: {
      heading: '什么是 Base64？',
      firstParagraph:
        'Base64 将原始二进制字节转换为 64 个可打印的 ASCII 字符，使文件和文本能够安全地通过 JSON、电子邮件、HTML 和 URL 等纯文本通道传输。每 3 个字节变为 4 个字符，体积大约增加 33%。最重要的是，Base64 只是编码，不是加密。',
    },
    es: {
      heading: '¿Qué es Base64?',
      firstParagraph:
        'Base64 convierte bytes binarios en 64 caracteres ASCII imprimibles para que los datos viajen sin problemas por canales de solo texto como JSON, correo, HTML y URLs. Cada 3 bytes se convierten en 4 caracteres (+33% de tamaño aprox.). Base64 es codificación, NO cifrado.',
    },
    fr: {
      heading: 'Qu’est-ce que Base64 ?',
      firstParagraph:
        'Base64 transforme des octets binaires bruts en 64 caractères ASCII imprimables pour les transporter dans des canaux texte comme JSON, e-mail, HTML et URL. Chaque groupe de 3 octets devient 4 caractères (+33 % environ). Base64 est un encodage, PAS un chiffrement.',
    },
    ar: {
      heading: 'ما هو Base64؟',
      firstParagraph:
        'يحوّل Base64 البايتات الثنائية الخام إلى 64 حرف ASCII قابلاً للطباعة لتنتقل البيانات بأمان عبر قنوات النص مثل JSON والبريد الإلكتروني وHTML والروابط. يصبح كل 3 بايتات 4 أحرف بزيادة نحو 33%. تذكّر أن Base64 ترميز وليس تشفيراً.',
    },
  },
  algorithm: {
    en: {
      heading: 'Base64 Encoding & Decoding Algorithm',
      firstParagraph:
        'To encode, split the input into 8-bit bytes, join those bits in a row, and slice them into 6-bit groups. Each 6-bit number (0 to 63) picks one symbol from the Base64 alphabet. When the final chunk has only 1 or 2 bytes, zero bits fill the last group and "=" signs pad the output to a multiple of 4. Decoding runs the exact steps in reverse.',
    },
    hi: {
      heading: 'Base64 एन्कोडिंग और डीकोडिंग एल्गोरिथ्म',
      firstParagraph:
        'एन्कोड करने के लिए इनपुट को 8-बिट बाइट्स में बांटकर 6-बिट के समूह बनाए जाते हैं। प्रत्येक 6-बिट मान (0 से 63) Base64 वर्णमाला से एक अक्षर चुनता है। अंत में 1 या 2 बाइट बचने पर शून्य बिट्स और "=" पैडिंग जोड़ी जाती है। डीकोडिंग इसी प्रक्रिया को उलटे क्रम में दोहराती है।',
    },
    zh: {
      heading: 'Base64 编码与解码算法',
      firstParagraph:
        '编码时，先将输入拆分为 8 位字节，再重新按每 6 位分组。每个 6 位数值（0 到 63）对应 Base64 字母表中的一个字符。最后若只剩 1 或 2 个字节，则补零并用“=”填充至 4 的倍数。解码则逆向执行。',
    },
    es: {
      heading: 'Algoritmo de codificación y decodificación Base64',
      firstParagraph:
        'Para codificar, divide la entrada en bytes de 8 bits y agrúpalos en bloques de 6 bits. Cada valor (0–63) elige un símbolo del alfabeto Base64. Si sobran 1 o 2 bytes, se rellena con ceros y signos "=". Decodificar invierte exactamente estos pasos.',
    },
    fr: {
      heading: 'Algorithme d’encodage et de décodage Base64',
      firstParagraph:
        'Pour encoder, découpez l’entrée en octets de 8 bits puis regroupez-les par 6 bits. Chaque valeur (0 à 63) sélectionne un caractère Base64. Si le dernier bloc contient 1 ou 2 octets, des zéros et le symbole « = » complètent la sortie.',
    },
    ar: {
      heading: 'خوارزمية ترميز وفك ترميز Base64',
      firstParagraph:
        'للترميز، قسّم المدخلات إلى بايتات من 8 بت ثم أعد تجميعها في مجموعات من 6 بت. تختار كل قيمة (0 إلى 63) رمزاً من أبجدية Base64 مع إضافة الحشو "=" عند الحاجة. فك الترميز يعكس الخطوات نفسها تماماً.',
    },
  },
  characters: {
    en: {
      heading: 'Base64 Character Set (Standard vs URL-Safe)',
      firstParagraph:
        'Both RFC 4648 dialects share A–Z, a–z, and 0–9 for values 0 through 61. Only positions 62 and 63 change: Standard Base64 uses "+" and "/", whereas Base64url swaps them for "-" and "_" so the string stays safe inside filenames and query parameters.',
    },
    hi: {
      heading: 'Base64 अक्षर तालिका (Standard बनाम URL-Safe)',
      firstParagraph:
        'RFC 4648 के दोनों रूपों में 0 से 61 तक A–Z, a–z और 0–9 समान होते हैं। केवल स्थान 62 और 63 बदलते हैं: Standard में "+" और "/" तथा URL-safe में "-" और "_" उपयोग होता है।',
    },
    zh: {
      heading: 'Base64 字符集（标准 vs URL 安全）',
      firstParagraph:
        'RFC 4648 的两种方言在 0 到 61 上都使用 A–Z、a–z 和 0–9。只有 62 和 63 不同：标准 Base64 使用“+”和“/”，而 Base64url 改为“-”和“_”，便于在文件名和网址参数中使用。',
    },
    es: {
      heading: 'Conjunto de caracteres Base64 (Estándar vs URL-Safe)',
      firstParagraph:
        'Ambos dialectos RFC 4648 comparten A–Z, a–z y 0–9 para los valores 0–61. Solo cambian 62 y 63: el estándar usa "+" y "/", mientras que Base64url emplea "-" y "_".',
    },
    fr: {
      heading: 'Jeu de caractères Base64 (Standard vs URL-Safe)',
      firstParagraph:
        'Les deux variantes RFC 4648 partagent A–Z, a–z et 0–9 (0 à 61). Seules les positions 62 et 63 changent : « + » et « / » en standard, « - » et « _ » en version URL-safe.',
    },
    ar: {
      heading: 'مجموعة أحرف Base64 (القياسية مقابل الآمنة للروابط)',
      firstParagraph:
        'يشترك النوعان في A–Z وa–z و0–9 للقيم من 0 إلى 61. يتغير الموضعان 62 و63 فقط: يستخدم القياسي "+" و"/" بينما يستخدم URL-safe الرمزين "-" و"_".',
    },
  },
  ascii: {
    en: {
      heading: 'Interactive ASCII Table (0–127)',
      firstParagraph:
        'Base64 always emits characters from the 7-bit ASCII table so legacy mail gateways and modern APIs agree on every byte. Values 0–31 and 127 are non-printable control characters such as TAB, LF (line feed), and CR (carriage return).',
    },
    hi: {
      heading: 'इंटरैक्टिव ASCII तालिका (0–127)',
      firstParagraph:
        'Base64 हमेशा 7-बिट ASCII तालिका के अक्षर उत्पन्न करता है ताकि हर सिस्टम डेटा को सही पढ़ सके। 0–31 और 127 नॉन-प्रिंटेबल कंट्रोल कैरेक्टर हैं जैसे TAB, LF और CR।',
    },
    zh: {
      heading: '交互式 ASCII 字符表（0–127）',
      firstParagraph:
        'Base64 始终输出 7 位 ASCII 表中的字符，确保旧式邮件网关与现代 API 对每个字节的理解完全一致。0–31 和 127 为控制字符。',
    },
    es: {
      heading: 'Tabla ASCII interactiva (0–127)',
      firstParagraph:
        'Base64 siempre genera caracteres de la tabla ASCII de 7 bits para máxima compatibilidad entre sistemas antiguos y APIs modernas. Los valores 0–31 y 127 son caracteres de control.',
    },
    fr: {
      heading: 'Table ASCII interactive (0–127)',
      firstParagraph:
        'Base64 produit uniquement des caractères ASCII 7 bits pour garantir la compatibilité entre anciens serveurs mail et API modernes. Les valeurs 0–31 et 127 sont des caractères de contrôle.',
    },
    ar: {
      heading: 'جدول ASCII التفاعلي (0–127)',
      firstParagraph:
        'يُخرج Base64 دائماً أحرفاً من جدول ASCII ذي 7 بت لضمان توافق الأنظمة القديمة وواجهات API الحديثة. القيم 0–31 و127 هي محارف تحكم غير قابلة للطباعة.',
    },
  },
};

export interface DevSnippetBlock {
  title: string;
  description: string;
  code: string;
}

export const DEV_SNIPPETS: Record<
  'dev-javascript' | 'dev-python' | 'dev-php' | 'dev-java' | 'dev-html' | 'dev-css',
  { heading: string; intro: string; blocks: DevSnippetBlock[] }
> = {
  'dev-javascript': {
    heading: 'JavaScript (Browser & Node.js)',
    intro: 'Always convert Unicode text to UTF-8 bytes before encoding—calling btoa() directly on Gujarati, Hindi, or emoji throws an error.',
    blocks: [
      {
        title: 'Browser: UTF-8 safe encode & decode',
        description: 'Works in all modern browsers without deprecated unescape() hacks.',
        code: `function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = b64.replace(/\\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(clean);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

const encoded = utf8ToBase64('નમસ્તે / नमस्ते');
console.log(encoded, '->', base64ToUtf8(encoded));`,
      },
      {
        title: 'Node.js: Buffer encode, URL-safe, and file read',
        description: 'Use native Buffer methods for fast server or CLI conversions.',
        code: `import fs from 'node:fs';

// Text <-> Base64
const b64 = Buffer.from('Hello DropPDF', 'utf8').toString('base64');
const text = Buffer.from(b64, 'base64').toString('utf8');

// URL-safe without padding (RFC 4648 base64url)
const urlSafe = Buffer.from('token:with+chars/here', 'utf8').toString('base64url');

// Binary file -> Data URI
const raw = fs.readFileSync('logo.png');
const dataUri = \`data:image/png;base64,\${raw.toString('base64')}\`;
console.log({ b64, text, urlSafe, dataUriLength: dataUri.length });`,
      },
    ],
  },
  'dev-python': {
    heading: 'Python 3',
    intro: 'Python’s built-in base64 module operates strictly on bytes objects, preventing encoding ambiguity.',
    blocks: [
      {
        title: 'UTF-8 text & URL-safe Base64',
        description: 'Standard library encode/decode with optional padding removal.',
        code: `import base64

raw = "DropPDF — ગુજરાતી / हिन्दी".encode("utf-8")
std_b64 = base64.b64encode(raw).decode("ascii")
decoded = base64.b64decode(std_b64, validate=True).decode("utf-8")

# URL-safe variant
url_b64 = base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")
print(std_b64, decoded, url_b64)`,
      },
      {
        title: 'Binary file to Base64 and back',
        description: 'Stream files into Base64 text or restore them safely.',
        code: `import base64
from pathlib import Path

data = Path("sample.pdf").read_bytes()
encoded = base64.b64encode(data).decode("ascii")
Path("sample.b64.txt").write_text(encoded, encoding="ascii")

restored = base64.b64decode(Path("sample.b64.txt").read_text(encoding="ascii"))
Path("restored.pdf").write_bytes(restored)`,
      },
    ],
  },
  'dev-php': {
    heading: 'PHP 8+',
    intro: 'Pass true as the second argument to base64_decode() so malformed characters fail loudly instead of being silently ignored.',
    blocks: [
      {
        title: 'Strict encode & decode',
        description: 'Basic RFC 4648 standard encoding with strict validation.',
        code: `<?php
$text = "DropPDF — offline toolkit";
$encoded = base64_encode($text);
$decoded = base64_decode($encoded, true);

if ($decoded === false) {
    throw new RuntimeException('Invalid Base64 payload.');
}
echo $decoded;`,
      },
      {
        title: 'URL-safe Base64 helpers',
        description: 'Compatible with JWTs and query parameters.',
        code: `<?php
function base64url_encode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $b64): string|false {
    $padded = str_pad(strtr($b64, '-_', '+/'), (int) (ceil(strlen($b64) / 4) * 4), '=');
    return base64_decode($padded, true);
}`,
      },
    ],
  },
  'dev-java': {
    heading: 'Java 11+',
    intro: 'Use java.util.Base64 instead of deprecated internal sun.misc encoders.',
    blocks: [
      {
        title: 'Basic, URL-safe, and MIME encoders',
        description: 'Explicitly pass StandardCharsets.UTF_8 for predictable output.',
        code: `import java.nio.charset.StandardCharsets;
import java.util.Base64;

byte[] bytes = "DropPDF Java example".getBytes(StandardCharsets.UTF_8);

String basic = Base64.getEncoder().encodeToString(bytes);
String urlSafe = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
String mime = Base64.getMimeEncoder(76, new byte[]{'\\r', '\\n'}).encodeToString(bytes);

byte[] restored = Base64.getDecoder().decode(basic);
System.out.println(new String(restored, StandardCharsets.UTF_8));`,
      },
    ],
  },
  'dev-html': {
    heading: 'HTML Data URIs',
    intro: 'Inline small icons, test audio, or downloadable files directly in HTML without extra HTTP requests.',
    blocks: [
      {
        title: 'Images, Audio, and Video',
        description: 'Match the MIME type accurately for each media element.',
        code: `<!-- Inline PNG image -->
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB..." alt="Tiny icon" />

<!-- Inline audio clip -->
<audio controls>
  <source src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10..." type="audio/wav" />
</audio>

<!-- Inline video clip -->
<video controls width="320">
  <source src="data:video/mp4;base64,AAAAIGZ0eXBpc29t..." type="video/mp4" />
</video>`,
      },
      {
        title: 'Download link (<a>) & sandboxed <iframe>',
        description: 'Always leave sandbox="" empty when previewing untrusted HTML data URIs.',
        code: `<!-- Client-side download link -->
<a download="hello.txt" href="data:text/plain;charset=utf-8;base64,SGVsbG8gRHJvcFBERiE=">
  Download hello.txt
</a>

<!-- Sandboxed HTML preview (blocks scripts and same-origin access) -->
<iframe sandbox="" title="Preview" src="data:text/html;charset=utf-8;base64,PGgxPkhlbGxvPC9oMT4="></iframe>`,
      },
    ],
  },
  'dev-css': {
    heading: 'CSS Data URIs',
    intro: 'Best for tiny repeating patterns or monochrome icons under a few kilobytes.',
    blocks: [
      {
        title: 'Background image & @import stylesheet',
        description: 'Avoid line breaks inside url("...") values.',
        code: `.badge-icon {
  width: 24px;
  height: 24px;
  background-image: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB...");
  background-repeat: no-repeat;
  background-size: contain;
}

/* Inline stylesheet import (rarely needed outside single-file demos) */
@import url("data:text/css;base64,Ym9keSB7IGNvbG9yOiAjMWIyYTJhOyB9");`,
      },
    ],
  },
};

export const DATA_URI_GUIDE = {
  syntax: 'data:[<mediatype>][;charset=<encoding>][;base64],<data>',
  mimeTypes: [
    { type: 'image/png', use: 'Lossless icons, logos, screenshots' },
    { type: 'image/jpeg', use: 'Small photographic thumbnails' },
    { type: 'image/webp', use: 'Compact modern raster images' },
    { type: 'image/svg+xml', use: 'Crisp vector graphics (often smaller as URL-encoded text)' },
    { type: 'application/pdf', use: 'Small invoices or downloadable receipts' },
    { type: 'audio/mpeg / audio/wav', use: 'Short UI sound effects' },
    { type: 'text/plain;charset=utf-8', use: 'Plain text downloads' },
    { type: 'text/html;charset=utf-8', use: 'Sandboxed HTML snippets' },
    { type: 'text/css', use: 'Tiny inline stylesheets' },
  ],
  sizeLimits: [
    'Keep embedded images/emails under ~50 KB when possible; Base64 adds ~33% size overhead and is not cached separately from the HTML/CSS file.',
    'Several email clients (such as Outlook desktop) block or strip data:image URIs in HTML mail bodies.',
    'URL bars and some proxies truncate very long data URIs (>32 KB to >2 MB depending on browser/context).',
  ],
  mistakes: [
    {
      title: 'btoa() fails on Unicode (Gujarati, Hindi, emoji)',
      detail:
        'Browser btoa() only accepts Latin-1 code points (0–255). Passing "નમસ્તે" or "नमस्ते" throws InvalidCharacterError. Always encode with TextEncoder first.',
    },
    {
      title: 'Unexpected line breaks (CRLF/LF)',
      detail:
        'MIME encoders wrap Base64 every 76 characters. Strict JSON parsers, HTTP headers, and CSS url() rules break unless line breaks are removed.',
    },
    {
      title: 'Missing or corrupted "=" padding',
      detail:
        'URL-safe tokens often strip trailing "=" characters. Strict decoders throw an error until you pad the string back to a multiple of 4.',
    },
    {
      title: 'Confusing encoding with encryption',
      detail:
        'Never hide passwords, API keys, or secrets in Base64 assuming they are protected. Anyone can read Base64 in milliseconds.',
    },
  ],
};
