import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('PublicToolPage wires ToolWorkspace onBack to navigate to /app', () => {
  const publicToolPage = readRepoFile('src/components/PublicToolPage.tsx');
  assert.match(
    publicToolPage,
    /<LazyToolWorkspace\s+onBack=\{\(\)\s*=>\s*onNavigate\(['"]\/app['"]\)\}\s*\/>/,
    'PublicToolPage must pass onBack={() => onNavigate(\'/app\')} to LazyToolWorkspace',
  );

  const toolWorkspace = readRepoFile('src/components/ToolWorkspace.tsx');
  assert.match(
    toolWorkspace,
    /export interface ToolWorkspaceProps\s*\{\s*onBack\?:\s*\(\)\s*=>\s*void;\s*\}/,
    'ToolWorkspace must declare optional onBack prop',
  );
  assert.match(
    toolWorkspace,
    /onClick=\{onBack\s*\?\?\s*goHome\}/,
    'ToolWorkspace Back button must invoke onBack when provided, falling back to goHome',
  );
});

test('LandingPage FAQ internal hash links use SPA navigation instead of full reload', () => {
  const landingPage = readRepoFile('src/components/LandingPage.tsx');
  assert.doesNotMatch(
    landingPage,
    /if\s*\(item\.link!\.href\.includes\(['"]#['"]\)\)\s*\{\s*return;\s*\}/,
    'LandingPage must not skip SPA navigation for internal paths containing #hash (e.g. /docs#important)',
  );
  assert.match(
    landingPage,
    /if\s*\(item\.link!\.href\.startsWith\(['"]#['"]\)\)\s*\{\s*return;\s*\}/,
    'LandingPage should only allow native anchor jump for same-page #hash links',
  );
});

test('App.tsx navigateTo preserves hash fragments when pushing history state', () => {
  const app = readRepoFile('src/App.tsx');
  assert.match(
    app,
    /const hashIndex = nextPath\.indexOf\(['"]#['"]\);/,
    'navigateTo must extract hash fragments from nextPath',
  );
  assert.match(
    app,
    /window\.history\.pushState\(\{\},\s*['"]['"],\s*targetUrl\)/,
    'navigateTo must push targetUrl (clean path + hash) to window.history',
  );
  assert.match(
    app,
    /scrollIntoView\(/,
    'navigateTo must scroll to hash target element after SPA navigation',
  );
});

test('All 24 tool routes map cleanly between /tools/<slug> and /app/<slug> and App.tsx resets to tool list', () => {
  const routes = readRepoFile('src/config/routes.ts');
  const toolSlugs = [...routes.matchAll(/path:\s*'\/tools\/([^']+)'/g)].map((m) => m[1]);
  assert.equal(toolSlugs.length, 24, `Expected 24 tool routes, found ${toolSlugs.length}`);
  assert.equal(new Set(toolSlugs).size, 24, 'All 24 tool route slugs must be unique');

  const app = readRepoFile('src/App.tsx');
  assert.match(
    app,
    /if\s*\(resolved\.kind === 'app'\)[\s\S]*?else\s*\{\s*useAppStore\.getState\(\)\.goHome\(\);\s*\}/,
    'App.tsx navigateTo must call goHome() when navigating to /app',
  );
  assert.match(
    app,
    /const onPopState = \(\) => \{[\s\S]*?if\s*\(next\.kind === 'app'\)[\s\S]*?else\s*\{\s*useAppStore\.getState\(\)\.goHome\(\);\s*\}/,
    'App.tsx popstate handler must call goHome() when returning to /app',
  );
});

