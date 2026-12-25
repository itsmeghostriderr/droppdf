import assert from 'node:assert/strict';
import test from 'node:test';
import { isSvgInput, sanitizeSvg } from '../src/utils/svgSanitizer';

test('isSvgInput detects SVG by extension, mime type, and XML/SVG header', () => {
  assert.equal(isSvgInput(new Uint8Array([1, 2, 3]), 'image/svg+xml', 'icon.bin'), true);
  assert.equal(isSvgInput(new Uint8Array([1, 2, 3]), 'application/octet-stream', 'logo.svg'), true);
  const raw = new TextEncoder().encode('<?xml version="1.0"?><svg viewBox="0 0 10 10"></svg>');
  assert.equal(isSvgInput(raw, 'application/octet-stream', 'file.bin'), true);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(isSvgInput(png, 'image/png', 'photo.png'), false);
});

test('sanitizeSvg strips script tags, event handlers, foreignObject, and DTD/entities', () => {
  const dirty = `<?xml version="1.0"?>
<?xml-stylesheet type="text/xsl" href="https://evil.example/style.xsl"?>
<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
<svg viewBox="0 0 120 80" onload="alert(1)">
  <script>alert('xss')</script>
  <foreignObject width="100" height="50"><body xmlns="http://www.w3.org/1999/xhtml"><script>bad()</script></body></foreignObject>
  <rect x="0" y="0" width="120" height="80" fill="#224466" onclick="steal()" />
  <circle cx="60" cy="40" r="20" ONMOUSEOVER="alert(2)" fill="#fff" />
</svg>`;

  const res = sanitizeSvg(dirty);
  assert.equal(res.width, 120);
  assert.equal(res.height, 80);
  assert.ok(res.removedCount >= 5);
  assert.equal(/<script/i.test(res.safeSvg), false);
  assert.equal(/<foreignobject/i.test(res.safeSvg), false);
  assert.equal(/<!DOCTYPE|<!ENTITY|xml-stylesheet/i.test(res.safeSvg), false);
  assert.equal(/\bon(?:load|click|mouseover)\s*=/i.test(res.safeSvg), false);
  assert.ok(res.safeSvg.includes('<rect'));
  assert.ok(res.safeSvg.includes('<circle'));
  assert.ok(res.safeSvg.includes('xmlns="http://www.w3.org/2000/svg"'));
});

test('sanitizeSvg blocks external URLs, javascript/data HTML URLs, and unsafe CSS imports/expressions', () => {
  const dirty = `<svg width="200" height="100">
    <style>
      @import url("https://evil.example/track.css");
      .a { fill: url("https://evil.example/p.png"); width: expression(alert(1)); }
      .b { fill: url(#grad1); }
    </style>
    <defs>
      <linearGradient id="grad1"><stop offset="0%" stop-color="#000" /></linearGradient>
    </defs>
    <a href="javascript:alert(1)" xlink:href="https://evil.example"><rect width="50" height="50" /></a>
    <image href="https://evil.example/leak.png" width="40" height="40" />
    <image href="data:image/svg+xml;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==" width="40" height="40" />
    <image href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" width="10" height="10" />
  </svg>`;

  const res = sanitizeSvg(dirty);
  assert.equal(/evil\.example/i.test(res.safeSvg), false);
  assert.equal(/javascript:/i.test(res.safeSvg), false);
  assert.equal(/data:image\/svg\+xml/i.test(res.safeSvg), false);
  assert.equal(/@import/i.test(res.safeSvg), false);
  assert.equal(/expression\s*\(/i.test(res.safeSvg), false);
  // Safe internal gradient reference and safe raster PNG data URI remain intact
  assert.ok(res.safeSvg.includes('url(#grad1)'));
  assert.ok(res.safeSvg.includes('data:image/png;base64,'));
});

test('sanitizeSvg handles quoted > inside attributes without breaking out of tags', () => {
  const tricky = `<svg width="64" height="64"><g data-label="a > b" onclick="x>1"><rect width="10" height="10" fill="red" /></g></svg>`;
  const res = sanitizeSvg(tricky);
  assert.equal(/onclick/i.test(res.safeSvg), false);
  assert.ok(res.safeSvg.includes('data-label="a &gt; b"'));
  assert.ok(res.safeSvg.includes('<rect'));
});

test('sanitizeSvg calculates aspect-preserving dimensions from viewBox and rejects empty/non-SVG input', () => {
  const vbOnly = `<svg viewBox="0 0 300 150"><rect width="300" height="150" /></svg>`;
  const res1 = sanitizeSvg(vbOnly);
  assert.equal(res1.width, 300);
  assert.equal(res1.height, 150);

  const wAndVb = `<svg width="100" viewBox="0 0 400 200"><rect width="100" height="50" /></svg>`;
  const res2 = sanitizeSvg(wAndVb);
  assert.equal(res2.width, 100);
  assert.equal(res2.height, 50);

  assert.throws(() => sanitizeSvg(new Uint8Array(0)), /empty/i);
  assert.throws(() => sanitizeSvg('<div>not an svg</div>'), /not a valid svg/i);
});
