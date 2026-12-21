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
    gu: {
      heading: 'Base64 શું છે?',
      firstParagraph:
        'Base64 બાઇનરી બાઇટ્સને 64 સામાન્ય ASCII અક્ષરોમાં ફેરવે છે, જેથી ડેટા JSON, ઇમેઇલ, HTML અને URL જેવા ટેક્સ્ટ-ઓન્લી માધ્યમોમાં સુરક્ષિત રીતે જઈ શકે. દરેક 3 બાઇટ 4 અક્ષરો બને છે એટલે કદ આશરે 33% વધે છે. ધ્યાન રાખો કે Base64 એ ફક્ત એન્કોડિંગ છે, એન્ક્રિપ્શન નથી — કોઈ પણ તેને ચાવી વગર તરત ડીકોડ કરી શકે છે.',
    },
    hi: {
      heading: 'Base64 क्या है?',
      firstParagraph:
        'Base64 कच्चे बाइनरी बाइट्स को 64 प्रिंटेबल ASCII अक्षरों में बदल देता है ताकि डेटा JSON, ईमेल, HTML और URL जैसे टेक्स्ट माध्यमों में बिना टूटे चल सके। हर 3 बाइट 4 अक्षरों में बदलते हैं, इसलिए आकार लगभग 33% बढ़ जाता है। याद रखें कि Base64 केवल एन्कोडिंग है, एन्क्रिप्शन नहीं — कोई भी इसे बिना चाबी के तुरंत डीकोड कर सकता है।',
    },
  },
  algorithm: {
    en: {
      heading: 'Base64 Encoding & Decoding Algorithm',
      firstParagraph:
        'To encode, split the input into 8-bit bytes, join those bits in a row, and slice them into 6-bit groups. Each 6-bit number (0 to 63) picks one symbol from the Base64 alphabet. When the final chunk has only 1 or 2 bytes, zero bits fill the last group and "=" signs pad the output to a multiple of 4. Decoding runs the exact steps in reverse.',
    },
    gu: {
      heading: 'Base64 એન્કોડિંગ અને ડીકોડિંગ અલ્ગોરિધમ',
      firstParagraph:
        'એન્કોડ કરવા માટે ઇનપુટને 8-બિટ બાઇટ્સમાં વહેંચીને 6-બિટના જૂથો બનાવાય છે. દરેક 6-બિટ કિંમત (0 થી 63) Base64 આલ્ફાબેટમાંથી એક અક્ષર પસંદ કરે છે. છેલ્લે 1 કે 2 બાઇટ બચે તો શૂન્ય બિટ્સ અને "=" પેડિંગ ઉમેરાય છે. ડીકોડિંગ આ પ્રક્રિયાને ઊલટા ક્રમમાં ચલાવે છે.',
    },
    hi: {
      heading: 'Base64 एन्कोडिंग और डीकोडिंग एल्गोरिथ्म',
      firstParagraph:
        'एन्कोड करने के लिए इनपुट को 8-बिट बाइट्स में बांटकर 6-बिट के समूह बनाए जाते हैं। प्रत्येक 6-बिट मान (0 से 63) Base64 वर्णमाला से एक अक्षर चुनता है। अंत में 1 या 2 बाइट बचने पर शून्य बिट्स और "=" पैडिंग जोड़ी जाती है। डीकोडिंग इसी प्रक्रिया को उलटे क्रम में दोहराती है।',
    },
  },
  characters: {
    en: {
      heading: 'Base64 Character Set (Standard vs URL-Safe)',
      firstParagraph:
        'Both RFC 4648 dialects share A–Z, a–z, and 0–9 for values 0 through 61. Only positions 62 and 63 change: Standard Base64 uses "+" and "/", whereas Base64url swaps them for "-" and "_" so the string stays safe inside filenames and query parameters.',
    },
    gu: {
      heading: 'Base64 અક્ષરો (Standard vs URL-Safe)',
      firstParagraph:
        'RFC 4648 ના બંને પ્રકારોમાં 0 થી 61 માટે A–Z, a–z અને 0–9 સમાન હોય છે. માત્ર 62 અને 63 બદલાય છે: સાદા Base64 માં "+" અને "/" વપરાય છે, જ્યારે URL-safe માં "-" અને "_" વપરાય છે.',
    },
    hi: {
      heading: 'Base64 अक्षर तालिका (Standard बनाम URL-Safe)',
      firstParagraph:
        'RFC 4648 के दोनों रूपों में 0 से 61 तक A–Z, a–z और 0–9 समान होते हैं। केवल स्थान 62 और 63 बदलते हैं: Standard में "+" और "/" तथा URL-safe में "-" और "_" उपयोग होता है।',
    },
  },
  ascii: {
    en: {
      heading: 'Interactive ASCII Table (0–127)',
      firstParagraph:
        'Base64 always emits characters from the 7-bit ASCII table so legacy mail gateways and modern APIs agree on every byte. Values 0–31 and 127 are non-printable control characters such as TAB, LF (line feed), and CR (carriage return).',
    },
    gu: {
      heading: 'ઇન્ટરેક્ટિવ ASCII કોષ્ટક (0–127)',
      firstParagraph:
        'Base64 હંમેશા 7-બિટ ASCII કોષ્ટકના અક્ષરો આપે છે જેથી બધી સિસ્ટમો તેને સમાન રીતે વાંચે. 0–31 અને 127 એ કંટ્રોલ અક્ષરો છે જેમ કે TAB, LF અને CR.',
    },
    hi: {
      heading: 'इंटरैक्टिव ASCII तालिका (0–127)',
      firstParagraph:
        'Base64 हमेशा 7-बिट ASCII तालिका के अक्षर उत्पन्न करता है ताकि हर सिस्टम डेटा को सही पढ़ सके। 0–31 और 127 नॉन-प्रिंटेबल कंट्रोल कैरेक्टर हैं जैसे TAB, LF और CR।',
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
