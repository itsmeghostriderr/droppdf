import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

function stripJsoncComments(source: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    out += ch;
  }
  return out;
}

test('wrangler.jsonc configures static assets with 404-page and no Worker script or run_worker_first', () => {
  const filePath = path.resolve('wrangler.jsonc');
  assert.ok(fs.existsSync(filePath), 'Missing wrangler.jsonc');
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(stripJsoncComments(raw)) as Record<string, unknown>;

  assert.equal(typeof parsed.name, 'string');
  assert.ok((parsed.name as string).trim().length > 0);
  assert.equal(parsed.compatibility_date, '2026-12-22');

  const assets = parsed.assets as Record<string, unknown> | undefined;
  assert.ok(assets, 'Missing assets block in wrangler.jsonc');
  assert.equal(assets.directory, './dist');
  assert.equal(assets.not_found_handling, '404-page');

  assert.equal('main' in parsed, false, 'wrangler.jsonc must not define "main"');
  assert.equal(
    'run_worker_first' in parsed,
    false,
    'wrangler.jsonc must not define "run_worker_first"',
  );
  assert.equal(
    'run_worker_first' in assets,
    false,
    'wrangler.jsonc assets must not define "run_worker_first"',
  );
});

test('public/_redirects rewrites only client shells and public/_headers sets cache, wasm, and sw rules', () => {
  const redirectsPath = path.resolve('public/_redirects');
  assert.ok(fs.existsSync(redirectsPath), 'Missing public/_redirects');
  const redirects = fs.readFileSync(redirectsPath, 'utf8');
  assert.ok(redirects.includes('/app'));
  assert.ok(redirects.includes('/app/*'));
  assert.ok(redirects.includes('/selftest'));
  assert.ok(redirects.includes('/simulate-ring'));
  assert.equal(/^\s*\/\*\s+/m.test(redirects), false, 'No global catch-all rewrite allowed');

  const headersPath = path.resolve('public/_headers');
  assert.ok(fs.existsSync(headersPath), 'Missing public/_headers');
  const headers = fs.readFileSync(headersPath, 'utf8');
  assert.ok(headers.includes('Cache-Control: public, max-age=31536000, immutable'));
  assert.ok(headers.includes('Service-Worker-Allowed: /'));
  assert.ok(headers.includes('Content-Type: application/wasm'));
  assert.ok(headers.includes('/sw.js'));
  assert.ok(headers.includes('/wasm/*.wasm'));
});
