import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DocsPage } from '../src/components/DocsPage';
import { DownloadPage } from '../src/components/DownloadPage';
import { LandingPage } from '../src/components/LandingPage';
import { NotFoundPage } from '../src/components/NotFoundPage';
import { PublicToolPage } from '../src/components/PublicToolPage';
import {
  AboutPage,
  ContactPage,
  PrivacyPage,
  TermsPage,
} from '../src/components/TrustPages';
import { getToolRouteBySlug } from '../src/config/routes';

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function findForbiddenGithubMentions(pageName: string, html: string): string[] {
  const issues: string[] = [];

  // 1) Check all href attributes (allow only installer asset downloads)
  const hrefRe = /href="([^"]*)"/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRe.exec(html)) !== null) {
    const href = decodeEntities(m[1]);
    if (/github/i.test(href)) {
      const isAllowedInstallerAsset =
        /\/releases\/(?:latest\/)?download\//i.test(href);
      if (!isAllowedInstallerAsset) {
        issues.push(`${pageName}: forbidden href "${href}"`);
      }
    }
  }

  // 2) Check all aria-label and title attributes
  const attrRe = /(aria-label|title)="([^"]*)"/gi;
  while ((m = attrRe.exec(html)) !== null) {
    const val = decodeEntities(m[2]);
    if (/github/i.test(val)) {
      issues.push(`${pageName}: forbidden ${m[1]} "${val}"`);
    }
  }

  // 3) Check visible text (strip script/style tags and HTML markup)
  const visibleText = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  );
  if (/github/i.test(visibleText)) {
    issues.push(`${pageName}: forbidden visible text containing "github"`);
  }

  return issues;
}

test('rendered public pages contain no GitHub text, aria-label, title, or non-installer href', () => {
  const noop = () => {};
  const mergeRoute = getToolRouteBySlug('merge-pdf');
  assert.ok(mergeRoute);

  const pages: Array<[string, React.ReactElement]> = [
    [
      'home',
      React.createElement(LandingPage, {
        onOpenApp: noop,
        onOpenTool: noop,
        onOpenDocs: noop,
        onOpenEncode: noop,
        onOpenDownload: noop,
        onNavigate: noop,
      }),
    ],
    [
      'tool/merge-pdf',
      React.createElement(PublicToolPage, {
        routeEntry: mergeRoute,
        onNavigate: noop,
        onOpenEncode: noop,
      }),
    ],
    [
      'docs',
      React.createElement(DocsPage, {
        onBackHome: noop,
        onOpenApp: noop,
        onOpenTool: noop,
        onNavigate: noop,
        onOpenEncode: noop,
      }),
    ],
    ['download', React.createElement(DownloadPage, { onNavigate: noop, onOpenEncode: noop })],
    ['about', React.createElement(AboutPage, { onNavigate: noop, onOpenEncode: noop })],
    ['contact', React.createElement(ContactPage, { onNavigate: noop, onOpenEncode: noop })],
    ['privacy', React.createElement(PrivacyPage, { onNavigate: noop, onOpenEncode: noop })],
    ['terms', React.createElement(TermsPage, { onNavigate: noop, onOpenEncode: noop })],
    ['404', React.createElement(NotFoundPage, { onNavigate: noop, onOpenEncode: noop })],
  ];

  const violations: string[] = [];
  for (const [name, element] of pages) {
    const html = renderToStaticMarkup(element);
    violations.push(...findForbiddenGithubMentions(name, html));
  }

  assert.deepEqual(violations, [], `Unexpected GitHub mentions:\n${violations.join('\n')}`);
});

test('trust pages render expected sections and disclose AdSense while manual ad slots stay off', async () => {
  const noop = () => {};
  const { AdSlot } = await import('../src/components/AdSlot');

  const privacyHtml = renderToStaticMarkup(
    React.createElement(PrivacyPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(privacyHtml.includes('Privacy Policy'));
  assert.ok(privacyHtml.includes('browser cookie'));
  assert.ok(privacyHtml.includes('access logs'));
  assert.ok(privacyHtml.includes('/encode'));
  assert.ok(privacyHtml.includes('Buy Me a Coffee'));
  assert.ok(privacyHtml.includes('Google AdSense'));
  assert.ok(privacyHtml.includes('>Advertising<'));
  assert.ok(privacyHtml.includes('Children'));
  assert.ok(privacyHtml.includes('Changes to this policy'));
  assert.equal(privacyHtml.includes('SETTINGS_SECRET'), false);
  assert.equal(privacyHtml.includes('ca-pub-8385819584363142'), false);
  assert.equal(renderToStaticMarkup(React.createElement(AdSlot, { placement: 'header' })), '');

  const termsHtml = renderToStaticMarkup(
    React.createElement(TermsPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(termsHtml.includes('as is'));
  assert.ok(termsHtml.includes('backups'));
  assert.ok(termsHtml.includes('visual'));
  assert.equal(/\bMIT\b|\bApache\b|open-source|repository/i.test(termsHtml), false);

  const aboutHtml = renderToStaticMarkup(
    React.createElement(AboutPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(aboutHtml.includes('Aryan Virani'));
  assert.ok(aboutHtml.includes('aryanvirani-portfolio.vercel.app'));
  assert.ok(aboutHtml.includes('process your files on your own device'));
  assert.equal(/repository/i.test(aboutHtml), false);

  const contactHtml = renderToStaticMarkup(
    React.createElement(ContactPage, { onNavigate: noop, onOpenEncode: noop }),
  );
  assert.ok(contactHtml.includes('Contact'));
  assert.equal(/issue tracker|<form/i.test(contactHtml), false);
  // Placeholder SUPPORT_EMAIL must not render a broken mailto link
  assert.equal(contactHtml.includes('mailto:support@YOUR_DOMAIN.example'), false);
});
