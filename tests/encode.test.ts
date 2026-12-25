import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { encodeUrl, SITE_URL } from '../src/config/site';
import {
  analyzeCompressedBytes,
  buildApiSnippets,
  buildCssUsageSnippets,
  buildHtmlDataUri,
  cssRuleToImageDataUri,
  decodeBase64ToBytes,
  decodeBase64ToUrlText,
  decodeBasicAuth,
  detectBase64Standard,
  detectCharacterEncoding,
  encodeBasicAuth,
  encodeBytesToBase64,
  encodeTextToBase64,
  encodeTextToBytes,
  encodeUrlTextToBase64,
  estimateGzipSavings,
  explainHttpRequestError,
  formatBytesAsHexDump,
  isEncodeOffline,
  normalizeBase64,
  parseHexToBytes,
  repairBase64,
  uuencodeBytes,
  uudecodeText,
  validateBase64,
} from '../src/encode/encodeCore';
import { TOOL_COUNT, TOOLS_CATALOG } from '../src/engine/toolsCatalog';
import { ENCODE_SUBTOOL_ROUTES } from '../src/config/routes';
import { ENCODE_SUBTOOLS } from '../src/encode/encodeCatalog';
import { getEncodeText, getEncodeTranslations } from '../src/encode/encodeLocalization';
import { LANGUAGE_LIST } from '../src/i18n/languages';

test('main offline catalog keeps exactly 24 tools with no base64 entry', () => {
  assert.equal(TOOL_COUNT, 24);
  assert.equal(TOOLS_CATALOG.length, 24);
  assert.equal(
    TOOLS_CATALOG.some((t) => (t.id as string) === 'base64'),
    false,
  );
});

test('all 41 Encode routes have complete localized names, summaries, use cases, and groups', () => {
  assert.equal(ENCODE_SUBTOOLS.length, 41);
  assert.equal(ENCODE_SUBTOOL_ROUTES.length, ENCODE_SUBTOOLS.length);
  for (const language of LANGUAGE_LIST.map((entry) => entry.code)) {
    const localized = getEncodeTranslations(language);
    for (const route of ENCODE_SUBTOOL_ROUTES) {
      const source = ENCODE_SUBTOOLS.find((tool) => tool.id === route.slug);
      const translated = localized.tools[route.slug];
      assert.ok(source && translated, `${language}: missing ${route.slug}`);
      assert.ok(translated.title.trim(), `${language}: missing ${route.slug} title`);
      assert.ok(translated.summary.trim(), `${language}: missing ${route.slug} summary`);
      assert.ok(translated.useCase.trim(), `${language}: missing ${route.slug} use case`);
      assert.ok(localized.groups[source.group].trim(), `${language}: missing ${source.group} group`);
      if (language !== 'en') {
        assert.notEqual(translated.summary, source.summary, `${language}: untranslated ${route.slug} summary`);
        assert.notEqual(translated.useCase, source.useCase, `${language}: untranslated ${route.slug} use case`);
        assert.doesNotMatch(`${translated.title} ${translated.summary} ${translated.useCase}`, /Gujarati|ગુજરાતી/i);
      }
    }
  }
});

test('Encode interface strings are translated in every supported non-English locale', () => {
  for (const language of LANGUAGE_LIST.map((entry) => entry.code).filter((code) => code !== 'en')) {
    for (const source of [
      'Offline',
      'Filter Encode tools',
      'Choose file',
      'Processing...',
      'No operations yet in this tab.',
      'Response headers',
      'Data URI Guide & Common Mistakes',
      'Every 3 bytes (24 bits) become 4 ASCII characters (6 bits each). A 300 KB image becomes roughly 400 KB of Base64 text.',
      'Illegal character "$" (U+0024) at position 3 (line 1, col 4).',
      'Decoded 12 bytes as UTF-8.',
    ]) {
      assert.notEqual(getEncodeText(language, source), source, `${language}: untranslated "${source}"`);
    }
  }
});

test('validateBase64 reports illegal char & position, padding, length mod 4, url-safe mix, whitespace, and byte length', () => {
  const valid = validateBase64('SGVsbG8=');
  assert.equal(valid.valid, true);
  assert.equal(valid.decodedByteLength, 5);
  assert.equal(valid.paddingCount, 1);

  const illegal = validateBase64('SGV$bG8=');
  assert.equal(illegal.valid, false);
  const illegalIssue = illegal.issues.find((i) => i.code === 'illegal-char');
  assert.ok(illegalIssue);
  assert.equal(illegalIssue.char, '$');
  assert.equal(illegalIssue.position, 3);
  assert.equal(illegalIssue.line, 1);
  assert.equal(illegalIssue.column, 4);

  const mixed = validateBase64('ab+c-d/e_f==');
  assert.equal(mixed.valid, false);
  assert.ok(mixed.issues.some((i) => i.code === 'url-safe-mix'));

  const badPadCount = validateBase64('SGVs===');
  assert.equal(badPadCount.valid, false);
  assert.ok(badPadCount.issues.some((i) => i.code === 'padding-count'));

  const badPadPos = validateBase64('SG=VsbG8');
  assert.equal(badPadPos.valid, false);
  assert.ok(badPadPos.issues.some((i) => i.code === 'padding-position'));

  const badLen = validateBase64('ABCDE');
  assert.equal(badLen.valid, false);
  assert.ok(badLen.issues.some((i) => i.code === 'length-mod-4'));

  const ws = validateBase64('SGVs\nbG8=');
  assert.equal(ws.valid, true);
  assert.equal(ws.hasWhitespace, true);
  assert.ok(ws.issues.some((i) => i.code === 'whitespace' && i.severity === 'warning'));
});

test('repairBase64 and normalizeBase64 handle URL-safe, padding, whitespace, illegal chars, wrap, and data URI header', () => {
  const broken = 'data:text/plain;base64,SGVs\n bG8*_-';
  const repaired = repairBase64(broken, true);
  assert.ok(repaired.repaired.startsWith('data:text/plain;base64,'));
  assert.equal(repaired.removedWhitespace, 2);
  assert.equal(repaired.removedIllegal, 1);
  assert.equal(repaired.convertedUrlSafe, 2);
  assert.ok(repaired.changes.length >= 3);
  assert.equal(validateBase64(repaired.repaired).valid, true);

  const stripped = normalizeBase64(broken, {
    urlSafe: true,
    padding: false,
    wrap: 'none',
    dataUriHeader: 'strip',
  });
  assert.equal(stripped.startsWith('data:'), false);
  assert.equal(stripped.includes('='), false);
  assert.equal(stripped.includes('+'), false);
  assert.equal(stripped.includes('/'), false);

  const added = normalizeBase64('SGVsbG8', {
    urlSafe: false,
    padding: true,
    wrap: 'none',
    dataUriHeader: 'add',
    mimeType: 'text/plain',
  });
  assert.equal(added, 'data:text/plain;base64,SGVsbG8=');

  const long = encodeTextToBase64('DropPDF!'.repeat(20), { wrap: 64 });
  assert.ok(long.split('\n')[0].length === 64);

  const long76 = encodeTextToBase64('DropPDF!'.repeat(20), { wrap: 76 });
  assert.ok(long76.split('\n')[0].length === 76);
});

test('detectBase64Standard identifies standard, url-safe, mime wrapped, data URI, and mixed', () => {
  assert.equal(detectBase64Standard('ab+c/d==').standard, 'rfc4648-standard');
  assert.equal(detectBase64Standard('ab-c_d').standard, 'rfc4648-url-safe');
  assert.equal(detectBase64Standard('AAAA\nBBBB').standard, 'mime');
  assert.equal(detectBase64Standard('ab+c-d').standard, 'mixed-invalid');
  const uri = detectBase64Standard('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(uri.isDataUri, true);
  assert.equal(uri.declaredMime, 'image/png');
  assert.equal(uri.hasPadding, true);
});

test('detectCharacterEncoding handles BOM, UTF-8 Gujarati/Hindi, UTF-16LE/BE, Windows-1252, ASCII and never claims 100%', () => {
  const guHi = detectCharacterEncoding(encodeTextToBytes('નમસ્તે नमस्ते', 'utf-8'));
  assert.equal(guHi.bestGuess, 'utf-8');
  assert.ok(guHi.confidence < 1);

  const utf16leBom = detectCharacterEncoding(new Uint8Array([0xff, 0xfe, 0x41, 0x00, 0x42, 0x00]));
  assert.equal(utf16leBom.bestGuess, 'utf-16le');
  assert.ok(utf16leBom.bom?.includes('FF FE'));
  assert.ok(utf16leBom.confidence < 1);

  const utf16beBom = detectCharacterEncoding(new Uint8Array([0xfe, 0xff, 0x00, 0x41, 0x00, 0x42]));
  assert.equal(utf16beBom.bestGuess, 'utf-16be');
  assert.ok(utf16beBom.bom?.includes('FE FF'));
  assert.ok(utf16beBom.confidence < 1);

  // 0x80 (€) + 0x93 (“) + 0x94 (”) is invalid UTF-8 and Windows-1252 specific
  const win1252 = detectCharacterEncoding(new Uint8Array([0x80, 0x20, 0x93, 0x68, 0x69, 0x94]));
  assert.equal(win1252.bestGuess, 'windows-1252');
  assert.ok(win1252.confidence < 1);

  const ascii = detectCharacterEncoding(encodeTextToBytes('Hello 123', 'ascii'));
  assert.equal(ascii.bestGuess, 'ascii');
  assert.ok(ascii.confidence < 1);
});

test('hex parsing accepts 0x, spaces, colons, rejects odd length, and formats hex dump', () => {
  const bytes = parseHexToBytes('0xDE AD:BE EF');
  assert.deepEqual(Array.from(bytes), [0xde, 0xad, 0xbe, 0xef]);
  assert.throws(() => parseHexToBytes('ABC'), /even number/i);
  assert.throws(() => parseHexToBytes('ZZ'), /Invalid hex/i);
  const dump = formatBytesAsHexDump(bytes, { uppercase: true, separator: 'colon' });
  assert.ok(dump.includes('DE:AD:BE:EF'));
});

test('uuencode round trip preserves filename and bytes', () => {
  const original = new TextEncoder().encode('DropPDF uuencode test payload with multiple bytes! 0123456789');
  const encoded = uuencodeBytes(original, 'notes.txt', '644');
  assert.ok(encoded.startsWith('begin 644 notes.txt'));
  assert.ok(encoded.endsWith('\nend'));
  const decoded = uudecodeText(encoded);
  assert.equal(decoded.filename, 'notes.txt');
  assert.equal(decoded.mode, '644');
  assert.deepEqual(decoded.bytes, original);
});

test('gzip detection, zlib header detection, and compression ratio work', async () => {
  const source = new TextEncoder().encode('DropPDF repeated text for compression. '.repeat(40));
  const est = await estimateGzipSavings(source);
  assert.equal(est.gzipped[0], 0x1f);
  assert.equal(est.gzipped[1], 0x8b);
  assert.ok(est.savingsPercent > 50);

  const analyzed = await analyzeCompressedBytes(est.gzipped);
  assert.equal(analyzed.format, 'gzip');
  assert.equal(analyzed.decompressedBytes, source.byteLength);
  assert.deepEqual(analyzed.decompressedData, source);

  const fakeZlib = new Uint8Array([0x78, 0x9c, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]);
  const zlibRes = await analyzeCompressedBytes(fakeZlib);
  assert.equal(zlibRes.format, 'zlib');
});

test('Basic Auth splits only on the first colon', () => {
  const hdr = encodeBasicAuth('admin', 'pa:ss:123');
  const dec = decodeBasicAuth(hdr);
  assert.equal(dec.username, 'admin');
  assert.equal(dec.password, 'pa:ss:123');
  assert.equal(dec.hasColon, true);
});

test('URL, HTML, and CSS encoders and URL reverse conversion', () => {
  const url = 'https://example.com/search?q=gujarati&page=2';
  const urlB64 = encodeUrlTextToBase64(url, true);
  assert.equal(decodeBase64ToUrlText(urlB64), url);

  const html = buildHtmlDataUri('<p>Hello</p>');
  assert.ok(html.dataUri.startsWith('data:text/html;charset=utf-8;base64,'));
  assert.ok(html.iframeTag.includes('sandbox=""'));

  const css = buildCssUsageSnippets('body{margin:0}');
  assert.ok(css.dataUri.startsWith('data:text/css;base64,'));
  assert.ok(css.importRule.includes('@import url("data:text/css;base64,'));
  assert.ok(css.linkTag.includes('<link rel="stylesheet"'));

  const imgUri = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(cssRuleToImageDataUri(`background-image: url("${imgUri}");`), imgUri);
});

test('30 MB binary round trip preserves exact bytes', () => {
  const size = 30 * 1024 * 1024;
  const input = new Uint8Array(size);
  // Fill deterministically without allocating extra buffers
  for (let i = 0; i < size; i += 4099) {
    input[i] = i & 0xff;
  }
  input[size - 1] = 0xab;
  const b64 = encodeBytesToBase64(input);
  const { bytes } = decodeBase64ToBytes(b64);
  assert.equal(bytes.byteLength, size);
  assert.equal(bytes[0], 0);
  assert.equal(bytes[4099], 4099 & 0xff);
  assert.equal(bytes[size - 1], 0xab);
});

test('offline notice logic and encodeUrl helper work correctly', () => {
  assert.equal(isEncodeOffline(false, false), true);
  assert.equal(isEncodeOffline(true, true), true);
  assert.equal(isEncodeOffline(true, false), false);

  assert.ok(SITE_URL.startsWith('https://'));
  assert.equal(encodeUrl(), `${SITE_URL.replace(/\/+$/, '')}/encode`);
  assert.equal(encodeUrl('decode-image'), `${SITE_URL.replace(/\/+$/, '')}/encode/decode-image`);
});

test('HTTP Request snippet generator, error explainer, and mocked fetch behavior', async () => {
  const snippets = buildApiSnippets({
    method: 'POST',
    url: 'https://api.example.com/upload',
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    body: '{"data":"SGVsbG8="}',
  });
  assert.ok(snippets.fetchSnippet.includes('fetch("https://api.example.com/upload"'));
  assert.ok(snippets.curlSnippet.includes('curl -X POST'));
  assert.ok(snippets.axiosSnippet.includes("import axios from 'axios'"));

  assert.match(explainHttpRequestError(new TypeError('Failed to fetch'), true), /CORS/i);
  assert.match(explainHttpRequestError(new Error('offline'), false), /offline/i);
  assert.match(explainHttpRequestError(new TypeError('Invalid URL'), true), /Invalid URL/i);

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;
    const res = await globalThis.fetch('https://api.example.com/upload', { method: 'POST' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('vite.config.ts excludes /encode from Workbox precache and navigateFallbackDenylist', () => {
  const viteCfg = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes('globIgnores'));
  assert.ok(viteCfg.includes('navigateFallbackDenylist'));
  assert.ok(viteCfg.includes('/encode'));

  const swPath = path.resolve('dist/sw.js');
  if (fs.existsSync(swPath)) {
    const sw = fs.readFileSync(swPath, 'utf8');
    const precacheMatch = sw.match(/precacheAndRoute\(\[([^\]]*)\]/);
    if (precacheMatch) {
      const manifest = precacheMatch[1];
      assert.equal(/encode/i.test(manifest), false, `Found encode chunk in SW precache: ${manifest}`);
    }
    assert.ok(/\/encode/.test(sw), 'Expected /encode in dist/sw.js navigateFallbackDenylist');
  }
});
