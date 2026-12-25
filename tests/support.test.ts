import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NotFoundPage } from '../src/components/NotFoundPage';
import { SiteFooter } from '../src/components/SiteFooter';
import { SocialLinks } from '../src/components/SocialLinks';
import { SupportMethodsPanel } from '../src/components/SupportModal';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from '../src/components/TrustPages';
import { getAllPublicRoutes, PAGE_ROUTES } from '../src/config/routes';
import { SITE_NAME } from '../src/config/site';
import {
  ADS_ENABLED,
  BMAC_URL,
  buildContactMailto,
  buildUpiUri,
  canShowSupportNudge,
  dismissSupportNudgeForever,
  generateUpiQrDataUrl,
  generateUpiQrSvg,
  hasAnyDonationMethod,
  isBmacConfigured,
  isBmacUrlValid,
  isConfigured,
  isEmailConfigured,
  isIndiaTimeZone,
  isSocialUrlConfigured,
  isUpiConfigured,
  isUpiIdValid,
  markSupportNudgeShown,
  SITE_NAME as SUPPORT_SITE_NAME,
  SOCIAL_LINKS,
  SUPPORT_EMAIL,
  type StorageLike,
  UPI_ID,
  UPI_NAME,
  UPI_PRESET_AMOUNTS,
  UPI_QR_IMAGE,
} from '../src/config/support';

function makeMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|json|html|xml|txt|css|md)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function withMockedTimeZone<T>(tz: string, fn: () => T): T {
  const OriginalDateTimeFormat = Intl.DateTimeFormat;
  const mockDtf = function (...args: ConstructorParameters<typeof Intl.DateTimeFormat>) {
    const inst = new OriginalDateTimeFormat(...args);
    const origResolved = inst.resolvedOptions.bind(inst);
    inst.resolvedOptions = () => ({ ...origResolved(), timeZone: tz });
    return inst;
  } as unknown as typeof Intl.DateTimeFormat;
  Object.setPrototypeOf(mockDtf, OriginalDateTimeFormat);
  (mockDtf as unknown as { supportedLocalesOf: typeof Intl.DateTimeFormat.supportedLocalesOf }).supportedLocalesOf =
    OriginalDateTimeFormat.supportedLocalesOf;
  Intl.DateTimeFormat = mockDtf;
  try {
    return fn();
  } finally {
    Intl.DateTimeFormat = OriginalDateTimeFormat;
  }
}

test('support config sets real contact email, UPI details, and Buy Me a Coffee URL', () => {
  assert.equal(SUPPORT_SITE_NAME, SITE_NAME);
  assert.equal(ADS_ENABLED, false);
  assert.equal(SUPPORT_EMAIL, 'droppdf.support@gmail.com');
  assert.equal(UPI_ID, 'virani@superyes');
  assert.equal(UPI_QR_IMAGE, '/support/upi-qr.png');
  assert.equal(BMAC_URL, 'https://buymeacoffee.com/droppdf');
  assert.equal(isEmailConfigured(SUPPORT_EMAIL), true);
  assert.equal(isConfigured('email'), true);
  assert.equal(isUpiConfigured(UPI_ID, UPI_NAME), true);
  assert.equal(isConfigured('upi'), true);
  assert.equal(isBmacConfigured(BMAC_URL), true);
  assert.equal(isConfigured('bmac'), true);
  assert.equal(hasAnyDonationMethod(), true);
  assert.equal(
    buildContactMailto(),
    'mailto:droppdf.support@gmail.com?subject=DropPDF%20feedback',
  );
  assert.deepEqual(UPI_PRESET_AMOUNTS, [20, 50, 100, 200]);
});

test('no placeholder contact email remains in src/ or public/', () => {
  const forbidden = [/YOUR_EMAIL/i, /support@YOUR_DOMAIN/i, /support@example\.com/i];
  const files = [...walkFiles(path.resolve('src')), ...walkFiles(path.resolve('public'))];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Found forbidden placeholder ${pattern} in ${file}`,
      );
    }
  }
});

test('no external Buy Me a Coffee script, widget, image, or iframe exists in index.html or src/', () => {
  const htmlFiles = [path.resolve('index.html'), ...walkFiles(path.resolve('src'))];
  const forbidden = [
    /cdnjs\.buymeacoffee\.com/i,
    /data-name="BMC-Widget"/i,
    /<script[^>]*buymeacoffee/i,
    /<iframe[^>]*buymeacoffee/i,
    /<img[^>]*buymeacoffee/i,
  ];
  for (const file of htmlFiles) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Found forbidden BMAC embed ${pattern} in ${file}`,
      );
    }
  }
});

test('isConfigured helpers accept real values and strictly validate BMAC_URL and UPI_ID regexes', () => {
  assert.equal(isBmacUrlValid('https://buymeacoffee.com/droppdf'), true);
  assert.equal(isBmacUrlValid('https://www.buymeacoffee.com/droppdf'), true);
  assert.equal(isBmacUrlValid('http://buymeacoffee.com/droppdf'), false);
  assert.equal(isBmacUrlValid('https://evil.com/buymeacoffee.com/droppdf'), false);
  assert.equal(isBmacUrlValid('https://buymeacoffee.com/'), false);

  assert.equal(isBmacConfigured('https://buymeacoffee.com/droppdf'), true);
  assert.equal(isBmacConfigured('https://www.buymeacoffee.com/droppdf'), true);
  assert.equal(isBmacConfigured('https://buymeacoffee.com/YOUR_NAME'), false);
  assert.equal(isBmacConfigured('https://wrong-domain.com/droppdf'), false);
  assert.equal(isBmacConfigured('http://buymeacoffee.com/droppdf'), false);
  assert.equal(isBmacConfigured('not-a-url'), false);
  assert.equal(isBmacConfigured('ftp://example.org'), false);

  assert.equal(isUpiIdValid('virani@superyes'), true);
  assert.equal(isUpiIdValid('alice.smith-1@okaxis'), true);
  assert.equal(isUpiIdValid('invalid-upi'), false);
  assert.equal(isUpiIdValid('a@b'), false);
  assert.equal(isUpiIdValid('alice@'), false);

  assert.equal(isUpiConfigured('virani@superyes', 'YOUR NAME'), true);
  assert.equal(isUpiConfigured('alice@okaxis', 'Alice'), true);
  assert.equal(isUpiConfigured('YOUR_UPI_ID@upi', 'Alice'), false);
  assert.equal(isUpiConfigured('alice@okaxis', 'YOUR_NAME'), false);
  assert.equal(isUpiConfigured('invalid-upi', 'Alice'), false);

  assert.equal(isEmailConfigured('droppdf.support@gmail.com'), true);
  assert.equal(isEmailConfigured('support@YOUR_DOMAIN.example'), false);
  assert.equal(isEmailConfigured('support@example.com'), false);
  assert.equal(isEmailConfigured('not-an-email'), false);

  assert.equal(
    hasAnyDonationMethod({ bmacUrl: 'https://buymeacoffee.com/realcreator', upiId: 'YOUR_UPI_ID@upi' }),
    true,
  );
  assert.equal(
    hasAnyDonationMethod({
      bmacUrl: 'https://buymeacoffee.com/YOUR_NAME',
      upiId: 'YOUR_UPI_ID@upi',
      upiName: 'YOUR_NAME',
    }),
    false,
  );
});

test('buildUpiUri encodes name, optional amount, cu=INR and local QR generation works offline', async () => {
  const baseUri = buildUpiUri('virani@superyes', 'DropPDF Creator & Co', 'Thanks DropPDF');
  assert.ok(baseUri.startsWith('upi://pay?'));
  assert.equal(baseUri.includes('+'), false, 'Should encode spaces with %20 for UPI apps');
  const parsedBase = new URL(baseUri);
  assert.equal(parsedBase.searchParams.get('pa'), 'virani@superyes');
  assert.equal(parsedBase.searchParams.get('pn'), 'DropPDF Creator & Co');
  assert.equal(parsedBase.searchParams.get('cu'), 'INR');
  assert.equal(parsedBase.searchParams.get('tn'), 'Thanks DropPDF');
  assert.equal(parsedBase.searchParams.get('am'), null);

  const amountUri = buildUpiUri('virani@superyes', 'DropPDF', 'Support DropPDF', 100);
  const parsedAmount = new URL(amountUri);
  assert.equal(parsedAmount.searchParams.get('am'), '100');
  assert.equal(parsedAmount.searchParams.get('cu'), 'INR');

  const svg = await generateUpiQrSvg(baseUri);
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'));

  const dataUrl = await generateUpiQrDataUrl(baseUri);
  assert.ok(dataUrl.startsWith('data:image/png;base64,'));

  await assert.rejects(() => generateUpiQrSvg('https://not-upi.example'));
});

test('public/support/upi-qr.png exists as a square PNG no larger than 600px', () => {
  const qrPath = path.resolve('public/support/upi-qr.png');
  assert.ok(fs.existsSync(qrPath), 'Missing public/support/upi-qr.png');
  const buf = fs.readFileSync(qrPath);
  // PNG magic header
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.equal(width, height, `Expected square QR PNG, got ${width}x${height}`);
  assert.ok(width > 0 && width <= 600, `Expected width <= 600, got ${width}`);
});

test('SupportMethodsPanel orders UPI/BMAC by local Intl time zone and hides outside-India line when BMAC is configured', () => {
  const placeholderBmac = 'https://buymeacoffee.com/YOUR_NAME';

  const unsetHtml = renderToStaticMarkup(
    React.createElement(SupportMethodsPanel, {
      bmacUrl: placeholderBmac,
      upiId: 'YOUR_UPI_ID@upi',
      upiName: 'YOUR_NAME',
      supportEmail: SUPPORT_EMAIL,
    }),
  );
  assert.equal(unsetHtml.includes('buymeacoffee.com'), false);
  assert.equal(unsetHtml.includes('YOUR_UPI_ID'), false);
  assert.ok(unsetHtml.includes('Outside India? An international option is coming soon.'));

  const upiOnlyHtml = renderToStaticMarkup(
    React.createElement(SupportMethodsPanel, {
      bmacUrl: placeholderBmac,
      upiId: UPI_ID,
      upiName: UPI_NAME,
      upiQrImage: UPI_QR_IMAGE,
      supportEmail: SUPPORT_EMAIL,
    }),
  );
  assert.equal(upiOnlyHtml.includes('buymeacoffee.com'), false);
  assert.ok(upiOnlyHtml.includes('Outside India? An international option is coming soon.'));

  // Asia/Kolkata -> UPI first, Buy Me a Coffee second
  const kolkataHtml = withMockedTimeZone('Asia/Kolkata', () => {
    assert.equal(isIndiaTimeZone(), true);
    return renderToStaticMarkup(
      React.createElement(SupportMethodsPanel, {
        bmacUrl: BMAC_URL,
        upiId: UPI_ID,
        upiName: UPI_NAME,
        upiQrImage: UPI_QR_IMAGE,
        supportEmail: SUPPORT_EMAIL,
      }),
    );
  });
  assert.ok(kolkataHtml.includes('data-support-order="upi-first"'));
  assert.ok(kolkataHtml.indexOf('data-support-method="upi"') < kolkataHtml.indexOf('data-support-method="bmac"'));
  assert.ok(kolkataHtml.includes('href="https://buymeacoffee.com/droppdf"'));
  assert.ok(kolkataHtml.includes('target="_blank"'));
  assert.ok(kolkataHtml.includes('rel="noopener noreferrer"'));
  assert.ok(kolkataHtml.includes('Support from anywhere in the world (card or PayPal)'));
  assert.equal(
    kolkataHtml.includes('Outside India? An international option is coming soon.'),
    false,
  );
  assert.equal(/<script|<iframe/i.test(kolkataHtml), false);

  // Asia/Calcutta -> also UPI first
  const calcuttaHtml = withMockedTimeZone('Asia/Calcutta', () =>
    renderToStaticMarkup(
      React.createElement(SupportMethodsPanel, {
        bmacUrl: BMAC_URL,
        upiId: UPI_ID,
        upiName: UPI_NAME,
        upiQrImage: UPI_QR_IMAGE,
        supportEmail: SUPPORT_EMAIL,
      }),
    ),
  );
  assert.ok(calcuttaHtml.includes('data-support-order="upi-first"'));

  // Non-India time zone -> Buy Me a Coffee first, UPI second
  const nyHtml = withMockedTimeZone('America/New_York', () => {
    assert.equal(isIndiaTimeZone(), false);
    return renderToStaticMarkup(
      React.createElement(SupportMethodsPanel, {
        bmacUrl: BMAC_URL,
        upiId: UPI_ID,
        upiName: UPI_NAME,
        upiQrImage: UPI_QR_IMAGE,
        supportEmail: SUPPORT_EMAIL,
      }),
    );
  });
  assert.ok(nyHtml.includes('data-support-order="bmac-first"'));
  assert.ok(nyHtml.indexOf('data-support-method="bmac"') < nyHtml.indexOf('data-support-method="upi"'));
  assert.ok(nyHtml.includes('virani@superyes'));
  assert.ok(nyHtml.includes('src="/support/upi-qr.png"'));
  assert.ok(nyHtml.includes('data-qr-source="image"'));
  assert.ok(nyHtml.includes('₹20'));
  assert.ok(nyHtml.includes('₹50'));
  assert.ok(nyHtml.includes('₹100'));
  assert.ok(nyHtml.includes('₹200'));
  assert.ok(nyHtml.includes('lg:hidden'));
  assert.ok(nyHtml.includes('Pay with UPI app'));
  assert.ok(nyHtml.includes('DropPDF does not see or store any payment data.'));
  assert.equal(nyHtml.includes('Outside India? An international option is coming soon.'), false);

  const qrFallbackHtml = renderToStaticMarkup(
    React.createElement(SupportMethodsPanel, {
      bmacUrl: BMAC_URL,
      upiId: UPI_ID,
      upiName: UPI_NAME,
      upiQrImage: '',
      forceQrFallback: true,
      supportEmail: SUPPORT_EMAIL,
    }),
  );
  assert.equal(qrFallbackHtml.includes('src="/support/upi-qr.png"'), false);
  assert.ok(qrFallbackHtml.includes('data-qr-source="fallback'));
});

test('Contact, Privacy, Terms, About, and 404 pages read SUPPORT_EMAIL and show required disclosures', () => {
  const noop = () => {};
  const expectedMailto = 'mailto:droppdf.support@gmail.com?subject=DropPDF%20feedback';

  const contactHtml = renderToStaticMarkup(
    React.createElement(ContactPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(contactHtml.includes('droppdf.support@gmail.com'));
  assert.ok(contactHtml.includes(`href="${expectedMailto}"`));
  assert.ok(contactHtml.includes('Copy email'));
  assert.ok(contactHtml.includes('Do not attach personal or sensitive files'));
  assert.equal(/<form/i.test(contactHtml), false);

  const privacyHtml = renderToStaticMarkup(
    React.createElement(PrivacyPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(privacyHtml.includes('Buy Me a Coffee'));
  assert.ok(privacyHtml.includes('third-party service with its own privacy policy'));
  assert.ok(privacyHtml.includes('loads no scripts, widgets, images, or iframes'));
  assert.ok(privacyHtml.includes('receives no payment data'));
  assert.ok(privacyHtml.includes('UPI'));
  assert.ok(privacyHtml.includes('intentionally public'));
  assert.ok(privacyHtml.includes(`href="${expectedMailto}"`));

  const termsHtml = renderToStaticMarkup(
    React.createElement(TermsPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(termsHtml.includes(`href="${expectedMailto}"`));

  const aboutHtml = renderToStaticMarkup(
    React.createElement(AboutPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(aboutHtml.includes(`href="${expectedMailto}"`));

  const notFoundHtml = renderToStaticMarkup(
    React.createElement(NotFoundPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(notFoundHtml.includes(`href="${expectedMailto}"`));
});

test('support nudge enforces once-per-session and Dont-show-again persistence', () => {
  const local = makeMemoryStorage();
  const session = makeMemoryStorage();

  assert.equal(canShowSupportNudge(local, session), true);

  markSupportNudgeShown(session);
  assert.equal(canShowSupportNudge(local, session), false);

  // New session allows showing again until dismissed forever
  const nextSession = makeMemoryStorage();
  assert.equal(canShowSupportNudge(local, nextSession), true);

  dismissSupportNudgeForever(local);
  assert.equal(canShowSupportNudge(local, nextSession), false);
  assert.equal(canShowSupportNudge(local, makeMemoryStorage()), false);
});

test('trust pages (/privacy, /terms, /about, /contact) are registered and included in sitemap.xml', () => {
  const trustPaths = ['/privacy', '/terms', '/about', '/contact'] as const;
  for (const key of ['privacy', 'terms', 'about', 'contact'] as const) {
    assert.ok(PAGE_ROUTES[key], `Missing PAGE_ROUTES.${key}`);
    assert.ok(PAGE_ROUTES[key].title.length >= 15);
    assert.ok(
      PAGE_ROUTES[key].description.length >= 120 && PAGE_ROUTES[key].description.length <= 160,
    );
  }

  const allPaths = getAllPublicRoutes().map((r) => r.path);
  for (const p of trustPaths) {
    assert.ok(allPaths.includes(p), `Public routes missing ${p}`);
  }

  const sitemapPath = path.resolve('public/sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    for (const p of trustPaths) {
      assert.ok(sitemap.includes(`${p}</loc>`), `sitemap.xml missing ${p}`);
    }
  }
});

test('SocialLinks validates URLs, hides missing/placeholder icons, and renders official local SVGs in footer and contact page', () => {
  assert.deepEqual(
    SOCIAL_LINKS.map((item) => [item.id, item.url]),
    [
      ['instagram', 'https://www.instagram.com/droppdf'],
      ['facebook', 'https://www.facebook.com/profile.php?id=61597748262223'],
      ['x', 'https://x.com/droppdf/'],
      ['threads', 'https://www.threads.com/@droppdf'],
    ],
  );

  // Placeholder / missing / unsafe URLs are rejected
  assert.equal(isSocialUrlConfigured('', 'instagram'), false);
  assert.equal(isSocialUrlConfigured('https://www.instagram.com/YOUR_HANDLE', 'instagram'), false);
  assert.equal(isSocialUrlConfigured('https://example.com/droppdf', 'instagram'), false);
  assert.equal(isSocialUrlConfigured('http://www.instagram.com/droppdf', 'instagram'), false);
  assert.equal(isSocialUrlConfigured('https://www.instagram.com/', 'instagram'), false);
  assert.equal(isSocialUrlConfigured('https://www.instagram.com/droppdf', 'instagram'), true);

  // Footer includes all 4 social links + mailto:droppdf.support@gmail.com
  const footerHtml = renderToStaticMarkup(React.createElement(SiteFooter, {}));
  assert.ok(footerHtml.includes('href="https://www.instagram.com/droppdf"'));
  assert.ok(footerHtml.includes('href="https://www.facebook.com/profile.php?id=61597748262223"'));
  assert.ok(footerHtml.includes('href="https://x.com/droppdf/"'));
  assert.ok(footerHtml.includes('href="https://www.threads.com/@droppdf"'));
  assert.ok(footerHtml.includes('href="mailto:droppdf.support@gmail.com"'));
  assert.ok(footerHtml.includes('rel="noopener noreferrer"'));
  assert.ok(footerHtml.includes('aria-label="Follow DropPDF on Instagram"'));
  assert.ok(footerHtml.includes('title="Follow DropPDF on Instagram"'));
  assert.ok(footerHtml.includes('aria-label="Email DropPDF support"'));
  assert.ok(footerHtml.includes('title="Email DropPDF support"'));
  assert.ok(footerHtml.includes('text-black dark:text-white'));
  assert.equal(/<img|<script|<iframe/i.test(footerHtml), false);

  // Contact page keeps existing email box intact and renders only the 4 social icons (no extra mail icon)
  const noop = () => {};
  const contactHtml = renderToStaticMarkup(
    React.createElement(ContactPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(contactHtml.includes('href="https://www.instagram.com/droppdf"'));
  assert.ok(contactHtml.includes('href="https://www.facebook.com/profile.php?id=61597748262223"'));
  assert.ok(contactHtml.includes('href="https://x.com/droppdf/"'));
  assert.ok(contactHtml.includes('href="https://www.threads.com/@droppdf"'));
  // Footer renders mailto:droppdf.support@gmail.com once; ContactPage social card does not add an extra email icon
  const bareMailtoMatches = contactHtml.match(/href="mailto:droppdf\.support@gmail\.com"/g) ?? [];
  assert.equal(bareMailtoMatches.length, 1);

  // Missing/placeholder links or placeholder email hide only the corresponding icons
  const partialHtml = renderToStaticMarkup(
    React.createElement(SocialLinks, {
      includeEmail: true,
      supportEmail: 'support@example.com',
      socialLinks: [
        { id: 'instagram', name: 'Instagram', labelKey: 'Follow DropPDF on Instagram', url: '' },
        { id: 'facebook', name: 'Facebook', labelKey: 'Follow DropPDF on Facebook', url: 'https://www.facebook.com/YOUR_PAGE' },
        { id: 'x', name: 'X (Twitter)', labelKey: 'Follow DropPDF on X (Twitter)', url: 'https://x.com/droppdf/' },
        { id: 'threads', name: 'Threads', labelKey: 'Follow DropPDF on Threads', url: 'https://www.threads.com/@droppdf' },
      ],
    }),
  );
  assert.equal(partialHtml.includes('instagram.com'), false);
  assert.equal(partialHtml.includes('facebook.com'), false);
  assert.equal(partialHtml.includes('mailto:'), false);
  assert.ok(partialHtml.includes('href="https://x.com/droppdf/"'));
  assert.ok(partialHtml.includes('href="https://www.threads.com/@droppdf"'));

  const emptyHtml = renderToStaticMarkup(
    React.createElement(SocialLinks, {
      includeEmail: false,
      socialLinks: [],
    }),
  );
  assert.equal(emptyHtml, '');
});
