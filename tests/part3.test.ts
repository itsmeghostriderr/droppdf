import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DownloadPage } from '../src/components/DownloadPage';
import { LandingPage } from '../src/components/LandingPage';
import { PublicToolPage } from '../src/components/PublicToolPage';
import { getNavToolGroups, PRIMARY_NAV_ITEMS } from '../src/config/nav';
import {
  APP_VERSION,
  matchReleaseDigests,
  normalizeSha256Digest,
  parseLatestReleasePayload,
} from '../src/config/releases';
import {
  ENCODE_SUBTOOL_ROUTES,
  getAllPublicRoutes,
  PAGE_ROUTES,
  TOOL_ROUTES,
} from '../src/config/routes';
import {
  buildToolJsonLd,
  formatAcceptedTypes,
  getToolLimitGuidance,
  TOOL_PAGE_CONTENT,
} from '../src/content/toolPages';

const VALID_SHA = 'a'.repeat(64);
const VALID_SHA_UPPER = 'sha256:' + 'B'.repeat(64);

test('every navigation item resolves to a valid route in routes.ts and has no GitHub entry', () => {
  const publicPaths = new Set(getAllPublicRoutes().map((r) => r.path));
  const allowedHashes = new Set(['#tools', '#ring', '#faq']);

  assert.ok(PRIMARY_NAV_ITEMS.length >= 5);
  for (const item of PRIMARY_NAV_ITEMS) {
    assert.equal(/github/i.test(item.id), false);
    assert.equal(/github/i.test(item.fallbackLabel), false);
    assert.equal(/github/i.test(item.href), false);
    assert.ok(
      publicPaths.has(item.routePath),
      `Nav item "${item.id}" routePath "${item.routePath}" missing from routes.ts`,
    );
    if (item.hash) {
      assert.ok(allowedHashes.has(item.hash), `Unexpected hash "${item.hash}"`);
    }
  }

  const groups = getNavToolGroups();
  assert.equal(groups.length, 5);
  const allNavTools = groups.flatMap((g) => g.tools);
  assert.equal(allNavTools.length, 22);
  for (const tool of allNavTools) {
    assert.ok(publicPaths.has(tool.path), `Tool dropdown link "${tool.path}" missing from routes.ts`);
  }
});

test('all 22 toolPages entries have complete copy, limits, accepted types, and OCR languages', () => {
  assert.equal(TOOL_ROUTES.length, 22);
  for (const route of TOOL_ROUTES) {
    const content = TOOL_PAGE_CONTENT[route.id];
    assert.ok(content, `Missing tool page content for ${route.id}`);
    assert.ok(content.subtitle.length >= 20, `Subtitle too short for ${route.id}`);
    assert.ok(
      content.howTo.length >= 3 && content.howTo.length <= 5,
      `howTo length ${content.howTo.length} out of [3, 5] for ${route.id}`,
    );
    assert.equal(content.tips.length, 3, `Expected 3 tips for ${route.id}`);
    assert.equal(content.faq.length, 3, `Expected 3 FAQ entries for ${route.id}`);
    assert.ok(content.limitsNote.length >= 20, `limitsNote missing for ${route.id}`);

    const accepted = formatAcceptedTypes(route.id);
    assert.ok(accepted.length > 0, `Accepted types empty for ${route.id}`);

    const guidance = getToolLimitGuidance(route.id);
    assert.ok(guidance.summary.length > 0, `Limit guidance summary empty for ${route.id}`);

    const jsonLd = buildToolJsonLd(route) as { '@graph': Array<{ '@type': string }> };
    const types = jsonLd['@graph'].map((n) => n['@type']);
    assert.ok(types.includes('WebApplication'));
    assert.ok(types.includes('HowTo'));
    assert.ok(types.includes('FAQPage'));
  }

  const ocrText = JSON.stringify(TOOL_PAGE_CONTENT.ocr);
  assert.ok(ocrText.includes('English'), 'OCR page must mention English');
  assert.ok(ocrText.includes('Hindi'), 'OCR page must mention Hindi');
  assert.ok(ocrText.includes('Gujarati'), 'OCR page must mention Gujarati');
});

test('SHA-256 digests are parsed only when valid and never invented when missing', () => {
  assert.equal(normalizeSha256Digest(`sha256:${VALID_SHA}`), VALID_SHA);
  assert.equal(normalizeSha256Digest(VALID_SHA_UPPER), 'b'.repeat(64));
  assert.equal(normalizeSha256Digest(VALID_SHA), VALID_SHA);
  assert.equal(normalizeSha256Digest(''), null);
  assert.equal(normalizeSha256Digest(null), null);
  assert.equal(normalizeSha256Digest('sha256:not-a-hex-digest'), null);
  assert.equal(normalizeSha256Digest('sha256:12345'), null);

  const digests = matchReleaseDigests([
    { name: 'DropPDF-Setup.exe', size: 123, digest: `sha256:${VALID_SHA}` },
    { name: 'DropPDF-Setup.msi', size: 456, digest: null },
    { name: 'DropPDF.AppImage', size: 789, digest: 'invalid' },
  ]);
  assert.equal(digests.exeSha256, VALID_SHA);
  assert.equal(digests.msiSha256, null);
  assert.equal(digests.appImageSha256, null);
  assert.equal(digests.debSha256, null);

  const parsed = parseLatestReleasePayload({
    tag_name: `v${APP_VERSION}`,
    published_at: '2026-12-20T00:00:00Z',
    assets: [{ name: 'DropPDF-Setup.exe', size: 15_000_000 }],
  });
  assert.ok(parsed);
  assert.equal(parsed.digests.exeSha256, null);
  assert.equal(parsed.digests.msiSha256, null);
  assert.equal(parsed.digests.appImageSha256, null);
  assert.equal(parsed.digests.debSha256, null);
});

test('DownloadPage shows fallback when lookup fails and renders SHA-256 only when provided', () => {
  const noop = () => {};

  // 1) Lookup failed state: message + all 4 stable direct links + NO SHA-256 block
  const failedHtml = renderToStaticMarkup(
    React.createElement(DownloadPage, {
      onNavigate: noop,
      onOpenEncode: noop,
      releaseOverride: null,
      lookupFailedOverride: true,
      latestVersionOverride: APP_VERSION,
    }),
  );
  assert.ok(failedHtml.includes('Installer links may take a moment'));
  assert.ok(failedHtml.includes('DropPDF-Setup.exe'));
  assert.ok(failedHtml.includes('DropPDF-Setup.msi'));
  assert.ok(failedHtml.includes('DropPDF.AppImage'));
  assert.ok(failedHtml.includes('DropPDF.deb'));
  assert.equal(failedHtml.includes(VALID_SHA), false);
  // Checksum verification code block stays, but no per-asset SHA-256 badge/copy line is rendered
  assert.equal(failedHtml.includes('>Copy<'), false);

  // 2) Digest present for .exe only: renders that exact checksum and Copy button
  const withDigestHtml = renderToStaticMarkup(
    React.createElement(DownloadPage, {
      onNavigate: noop,
      onOpenEncode: noop,
      releaseOverride: {
        version: `v${APP_VERSION}`,
        publishedAt: '2026-12-20T00:00:00Z',
        assets: {
          exeBytes: 15_728_640,
          msiBytes: 18_874_368,
          appImageBytes: 84_934_656,
          debBytes: 12_582_912,
        },
        digests: {
          exeSha256: VALID_SHA,
          msiSha256: null,
          appImageSha256: null,
          debSha256: null,
        },
      },
      lookupFailedOverride: false,
      latestVersionOverride: APP_VERSION,
    }),
  );
  assert.equal(withDigestHtml.includes('Installer links may take a moment'), false);
  assert.ok(withDigestHtml.includes(VALID_SHA));
  assert.ok(withDigestHtml.includes('15.0 MB'));
  assert.ok(withDigestHtml.includes('>Copy<'));
});

test('LandingPage renders unique accessible names for all 22 tool cards and dynamic Encode count', () => {
  const noop = () => {};
  const html = renderToStaticMarkup(
    React.createElement(LandingPage, {
      onOpenApp: noop,
      onOpenTool: noop,
      onOpenDocs: noop,
      onOpenEncode: noop,
      onOpenDownload: noop,
      onNavigate: noop,
    }),
  );

  // All 22 tool cards link to /tools/<slug> with unique aria-label="Open ..."
  const cardMatches = [...html.matchAll(/href="(\/tools\/[^"]+)"[^>]*aria-label="([^"]+)"/g)];
  assert.equal(cardMatches.length, 22, `Expected 22 tool cards, found ${cardMatches.length}`);

  const labels = new Set<string>();
  const hrefs = new Set<string>();
  for (const m of cardMatches) {
    assert.equal(hrefs.has(m[1]), false, `Duplicate tool card href: ${m[1]}`);
    assert.equal(labels.has(m[2]), false, `Duplicate tool card aria-label: ${m[2]}`);
    hrefs.add(m[1]);
    labels.add(m[2]);
  }

  // Dynamic Encode count
  assert.ok(
    html.includes(`Also: ${ENCODE_SUBTOOL_ROUTES.length} free Base64 and encoding tools`),
    'LandingPage must dynamically display ENCODE_SUBTOOL_ROUTES.length',
  );

  // Part 3 required FAQ links
  assert.ok(html.includes('href="/docs#important"'));
  assert.ok(html.includes('href="/contact"'));
  assert.ok(html.includes('id="ring"'));
  assert.ok(html.includes('scroll-mt-20'));
  assert.ok(html.includes(PAGE_ROUTES.home.h1.replace("'", '&#x27;')) || html.includes("Drop it."));
});

test('PublicToolPage shows accepted types and limits before drop and includes Ring promo', () => {
  const noop = () => {};
  const ocrRoute = TOOL_ROUTES.find((r) => r.id === 'ocr');
  assert.ok(ocrRoute);

  const html = renderToStaticMarkup(
    React.createElement(PublicToolPage, {
      routeEntry: ocrRoute,
      onNavigate: noop,
      onOpenEncode: noop,
    }),
  );
  assert.ok(html.includes('Your files never leave your device'));
  assert.ok(html.includes('Accepted'));
  assert.ok(html.includes('PDF'));
  assert.ok(html.includes('English, Hindi, and Gujarati'));
  assert.ok(html.includes('Do this often? Get the desktop Ring app'));
});
