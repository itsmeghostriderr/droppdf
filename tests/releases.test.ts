import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_VERSION,
  buildReleaseUrls,
  clearReleaseCacheForTests,
  formatReleaseBytes,
  getLatestRelease,
  isRepoConfigured,
  matchReleaseAssets,
  parseLatestReleasePayload,
} from '../src/config/releases.js';
import { isVersionNewer, resolveLatestVersion } from '../src/hooks/useLatestVersion.js';

test('latest-version fallback uses APP_VERSION and normalizes release tags', () => {
  assert.equal(resolveLatestVersion('v2.4.0', APP_VERSION), '2.4.0');
  assert.equal(resolveLatestVersion('  V1.0.0  ', APP_VERSION), '1.0.0');
  assert.equal(resolveLatestVersion(null, APP_VERSION), APP_VERSION);
  assert.equal(resolveLatestVersion('', APP_VERSION), APP_VERSION);
});

test('desktop update note is limited to newer releases', () => {
  assert.equal(isVersionNewer('v1.2.0', '1.1.9'), true);
  assert.equal(isVersionNewer('1.1.9', '1.2.0'), false);
  assert.equal(isVersionNewer('1.2.0', '1.2.0'), false);
  assert.equal(isVersionNewer('1.2.0', '1.2.0-beta.1'), true);
  assert.equal(isVersionNewer('1.2.0-beta.2', '1.2.0-beta.10'), false);
});

test('isRepoConfigured rejects placeholder and accepts valid owner/repo', () => {
  assert.equal(isRepoConfigured('YOUR_USERNAME/droppdf'), false);
  assert.equal(isRepoConfigured('YOUR_USERNAME/anything'), false);
  assert.equal(isRepoConfigured(''), false);
  assert.equal(isRepoConfigured('invalid-no-slash'), false);
  assert.equal(isRepoConfigured('alice/droppdf'), true);
  assert.equal(isRepoConfigured('my-org/Drop.PDF_2'), true);
});

test('buildReleaseUrls constructs stable GitHub Releases download links', () => {
  const urls = buildReleaseUrls('alice/droppdf');
  assert.equal(urls.releasesPageUrl, 'https://github.com/alice/droppdf/releases');
  assert.equal(
    urls.windowsExeUrl,
    'https://github.com/alice/droppdf/releases/latest/download/DropPDF-Setup.exe',
  );
  assert.equal(
    urls.windowsMsiUrl,
    'https://github.com/alice/droppdf/releases/latest/download/DropPDF-Setup.msi',
  );
  assert.equal(
    urls.linuxAppImageUrl,
    'https://github.com/alice/droppdf/releases/latest/download/DropPDF.AppImage',
  );
  assert.equal(
    urls.linuxDebUrl,
    'https://github.com/alice/droppdf/releases/latest/download/DropPDF.deb',
  );
});

test('matchReleaseAssets and parseLatestReleasePayload match installer extensions accurately', () => {
  const sizes = matchReleaseAssets([
    { name: 'DropPDF_0.1.0_x64-setup.exe', size: 15_000_000 },
    { name: 'DropPDF-Setup.exe', size: 15_728_640 },
    { name: 'DropPDF-Setup.msi', size: 18_874_368 },
    { name: 'DropPDF.AppImage', size: 84_934_656 },
    { name: 'DropPDF.deb', size: 12_582_912 },
  ]);

  assert.equal(sizes.exeBytes, 15_728_640);
  assert.equal(sizes.msiBytes, 18_874_368);
  assert.equal(sizes.appImageBytes, 84_934_656);
  assert.equal(sizes.debBytes, 12_582_912);
  assert.equal(formatReleaseBytes(sizes.exeBytes), '15.0 MB');

  const parsed = parseLatestReleasePayload({
    tag_name: 'v0.1.0',
    published_at: '2026-12-18T00:00:00Z',
    assets: [
      { name: 'DropPDF_0.1.0_x64-setup.exe', size: 14_680_064 },
      { name: 'DropPDF_0.1.0_amd64.deb', size: 10_485_760 },
    ],
  });

  assert.ok(parsed);
  assert.equal(parsed.version, 'v0.1.0');
  assert.equal(parsed.publishedAt, '2026-12-18T00:00:00Z');
  assert.equal(parsed.assets.exeBytes, 14_680_064);
  assert.equal(parsed.assets.msiBytes, null);
  assert.equal(parsed.assets.appImageBytes, null);
  assert.equal(parsed.assets.debBytes, 10_485_760);
});

test('getLatestRelease caches successful mocked API calls and returns null cleanly on errors', async () => {
  clearReleaseCacheForTests();
  let callCount = 0;

  const mockFetchOk = (async () => {
    callCount += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v0.1.0',
        published_at: '2026-12-18T01:00:00Z',
        assets: [
          { name: 'DropPDF-Setup.exe', size: 16_777_216 },
          { name: 'DropPDF-Setup.msi', size: 20_971_520 },
          { name: 'DropPDF.AppImage', size: 90_177_536 },
          { name: 'DropPDF.deb', size: 11_534_336 },
        ],
      }),
    } as unknown as Response;
  }) as typeof fetch;

  const first = await getLatestRelease({ repo: 'alice/droppdf', fetchFn: mockFetchOk });
  const second = await getLatestRelease({ repo: 'alice/droppdf', fetchFn: mockFetchOk });

  assert.equal(callCount, 1);
  assert.ok(first);
  assert.deepEqual(first, second);
  assert.equal(first.version, 'v0.1.0');
  assert.equal(first.assets.exeBytes, 16_777_216);

  // Placeholder repo skips network and returns null
  const unconfigured = await getLatestRelease({
    repo: 'YOUR_USERNAME/droppdf',
    fetchFn: mockFetchOk,
  });
  assert.equal(unconfigured, null);
  assert.equal(callCount, 1);

  // 404 or network error returns null without throwing
  const mockFetch404 = (async () =>
    ({ ok: false, status: 404 }) as unknown as Response) as typeof fetch;
  const notFound = await getLatestRelease({
    repo: 'alice/droppdf',
    fetchFn: mockFetch404,
    forceRefresh: true,
  });
  assert.equal(notFound, null);
});
