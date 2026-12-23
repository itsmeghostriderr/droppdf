import fs from 'node:fs';
import path from 'node:path';

/**
 * Verifies that every versioned project file matches package.json's version.
 * Excludes old release history lines (e.g. "Latest published release") and changelogs.
 */
const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(root, rel));

const pkg = JSON.parse(read('package.json'));
const expected = String(pkg.version ?? '').trim();
if (!/^\d+\.\d+\.\d+$/.test(expected)) {
  console.error(`check:version failed: invalid package.json version "${expected}".`);
  process.exit(1);
}

const errors = [];
const expectEq = (label, actual) => {
  if (actual !== expected) {
    errors.push(`${label}: expected "${expected}", found ${JSON.stringify(actual)}`);
  }
};

// 1. package-lock.json (top-level and root package)
const lock = JSON.parse(read('package-lock.json'));
expectEq('package-lock.json version', lock.version);
expectEq('package-lock.json packages[""].version', lock.packages?.['']?.version);

// 2. src-tauri/Cargo.toml
const cargoToml = read('src-tauri/Cargo.toml');
const cargoPkgSection = cargoToml.match(/\[package\]([\s\S]*?)(?:\n\[|$)/)?.[1] ?? '';
const cargoVersion = cargoPkgSection.match(/^\s*version\s*=\s*"([^"]+)"/m)?.[1] ?? null;
expectEq('src-tauri/Cargo.toml [package].version', cargoVersion);

// 3. src-tauri/Cargo.lock (if present)
if (exists('src-tauri/Cargo.lock')) {
  const cargoLock = read('src-tauri/Cargo.lock');
  const pkgName = cargoPkgSection.match(/^\s*name\s*=\s*"([^"]+)"/m)?.[1] ?? 'droppdf';
  const entryRegex = new RegExp(
    `\\[\\[package\\]\\]\\s+name\\s*=\\s*"${pkgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+version\\s*=\\s*"([^"]+)"`,
  );
  const cargoLockVersion = cargoLock.match(entryRegex)?.[1] ?? null;
  expectEq(`src-tauri/Cargo.lock package "${pkgName}".version`, cargoLockVersion);
}

// 4. src-tauri/tauri.conf.json
const tauriConf = JSON.parse(read('src-tauri/tauri.conf.json'));
expectEq('src-tauri/tauri.conf.json version', tauriConf.version);

// 5. .github/workflows/release.yml default tag & fallback
const releaseYml = read('.github/workflows/release.yml');
const defaultTag = releaseYml.match(/^\s*default:\s*'v([^']+)'/m)?.[1] ?? null;
const fallbackTag = releaseYml.match(/inputs\.tag\s*\|\|\s*'v([^']+)'/)?.[1] ?? null;
expectEq('.github/workflows/release.yml inputs.tag.default', defaultTag);
expectEq('.github/workflows/release.yml RELEASE_TAG fallback', fallbackTag);

// 6. AGENTS.md summary version
const agentsMd = read('AGENTS.md');
const agentsVersion = agentsMd.match(/DropPDF \(`v([^`]+)`\)/)?.[1] ?? null;
expectEq('AGENTS.md summary version', agentsVersion);

// 7. README.md current repo version and release tag example
const readmeMd = read('README.md');
const readmeCurrent = readmeMd.match(/\*\*Current repo version\*\*:\s*`([^`]+)`/)?.[1] ?? null;
const readmeTag = readmeMd.match(/git tag v(\d+\.\d+\.\d+)/)?.[1] ?? null;
expectEq('README.md Current repo version', readmeCurrent);
expectEq('README.md git tag example', readmeTag);

// 8. BUILD.md bundle filenames and release tag example
const buildMd = read('BUILD.md');
const bundleMatches = [...buildMd.matchAll(/DropPDF_(\d+\.\d+\.\d+)_/g)];
if (bundleMatches.length === 0) {
  errors.push('BUILD.md: no DropPDF_<version>_ bundle filename examples found');
} else {
  for (const m of bundleMatches) {
    expectEq(`BUILD.md bundle filename "${m[0]}"`, m[1]);
  }
}
const buildTag = buildMd.match(/git tag v(\d+\.\d+\.\d+)/)?.[1] ?? null;
expectEq('BUILD.md git tag example', buildTag);

if (errors.length > 0) {
  console.error(`Version consistency check failed (${errors.length} issue(s)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `check:version passed: version ${expected} matches across package.json, package-lock.json, Cargo.toml${exists('src-tauri/Cargo.lock') ? ', Cargo.lock' : ''}, tauri.conf.json, release.yml, AGENTS.md, README.md, and BUILD.md.`,
);
