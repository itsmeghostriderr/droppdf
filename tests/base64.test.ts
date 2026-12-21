import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeBase64ToBytes,
  detectFileTypeFromMagicBytes,
  encodeBytesToBase64,
  parseDataUri,
} from '../src/utils/base64Ops';

function makeDeterministicBytes(size: number): Uint8Array {
  const out = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    out[i] = (i * 31 + 17) & 255;
  }
  return out;
}

test('round-trips binary data across small and medium sizes', () => {
  for (const size of [0, 1, 2, 3, 4, 15, 57, 1024, 1024 * 256 + 1, 1024 * 1024 + 2]) {
    const src = makeDeterministicBytes(size);
    const b64 = encodeBytesToBase64(src);
    const { bytes } = decodeBase64ToBytes(b64);
    assert.equal(bytes.length, src.length, `size mismatch for ${size}`);
    assert.equal(Buffer.compare(bytes, src), 0, `byte mismatch for ${size}`);
  }
});

test('supports data URI encoding and parsing', () => {
  const src = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const uri = encodeBytesToBase64(src, { dataUriMime: 'application/pdf' });
  assert.ok(uri.startsWith('data:application/pdf;base64,'));

  const parsed = parseDataUri(uri);
  assert.equal(parsed.isDataUri, true);
  assert.equal(parsed.mimeType, 'application/pdf');

  const { bytes, declaredMime } = decodeBase64ToBytes(uri);
  assert.equal(declaredMime, 'application/pdf');
  assert.equal(Buffer.compare(bytes, src), 0);
});

test('supports URL-safe variant without padding', () => {
  const src = new Uint8Array([0xfb, 0xff, 0xfe, 0x3e, 0x3f, 0x00, 0xff]);
  const b64Url = encodeBytesToBase64(src, { urlSafe: true });
  assert.ok(!b64Url.includes('+'));
  assert.ok(!b64Url.includes('/'));
  assert.ok(!b64Url.includes('='));

  const { bytes } = decodeBase64ToBytes(b64Url);
  assert.equal(Buffer.compare(bytes, src), 0);
});

test('supports 76-character wrapped lines and arbitrary whitespace', () => {
  const src = makeDeterministicBytes(200);
  const wrapped = encodeBytesToBase64(src, { wrap76: true });
  const lines = wrapped.split('\n');
  assert.ok(lines.length > 1);
  for (let i = 0; i < lines.length - 1; i++) {
    assert.equal(lines[i].length, 76, `line ${i} length should be 76`);
  }
  assert.ok(lines[lines.length - 1].length <= 76);

  const noisy = `  \r\n${wrapped.replace(/\n/g, ' \r\n\t ')}\n  `;
  const { bytes } = decodeBase64ToBytes(noisy);
  assert.equal(Buffer.compare(bytes, src), 0);
});

test('throws clear validation errors for invalid Base64 and malformed data URIs', () => {
  assert.throws(() => decodeBase64ToBytes('abc$defg'), /Invalid Base64 character/);
  assert.throws(() => decodeBase64ToBytes('abcde'), /Invalid Base64 length/);
  assert.throws(() => decodeBase64ToBytes('YWJj==='), /too many "="/);
  assert.throws(() => decodeBase64ToBytes('YW=j'), /after "=" padding/);
  assert.throws(() => decodeBase64ToBytes('data:image/png;base64'), /missing comma/);
  assert.throws(() => decodeBase64ToBytes('data:text/plain,hello'), /expected ";base64,"/);
});

test('detectFileTypeFromMagicBytes identifies common binary and text formats', () => {
  assert.equal(
    detectFileTypeFromMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])).extension,
    'pdf',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).extension,
    'png',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).extension,
    'jpg',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])).extension,
    'gif',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new TextEncoder().encode('RIFF\x00\x00\x00\x00WEBP')).extension,
    'webp',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00])).extension,
    'zip',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new TextEncoder().encode('{"hello":"world"}')).extension,
    'json',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).extension,
    'svg',
  );
  assert.equal(
    detectFileTypeFromMagicBytes(new TextEncoder().encode('Hello offline world!')).extension,
    'txt',
  );
});

test('30 MB binary chunked Base64 round trip succeeds accurately', () => {
  const size = 30 * 1024 * 1024;
  const src = new Uint8Array(size);
  // Fill with non-trivial pattern quickly using Uint32Array view
  const u32 = new Uint32Array(src.buffer);
  for (let i = 0; i < u32.length; i++) {
    u32[i] = (i * 2654435761) >>> 0;
  }

  let lastEncodePct = 0;
  const b64 = encodeBytesToBase64(src, {
    onProgress: (p) => {
      lastEncodePct = p;
    },
  });
  assert.equal(lastEncodePct, 100);
  assert.equal(b64.length, Math.ceil(size / 3) * 4);

  let lastDecodePct = 0;
  const { bytes } = decodeBase64ToBytes(b64, {
    onProgress: (p) => {
      lastDecodePct = p;
    },
  });
  assert.equal(lastDecodePct, 100);
  assert.equal(bytes.length, size);
  // Verify head, middle, and tail samples + full byte compare
  assert.equal(Buffer.compare(bytes, src), 0);
});
