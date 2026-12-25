import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION, getLatestRelease, type LatestReleaseInfo } from '../config/releases';
import { isStoreMsixBuild } from '../config/storeBuild';

let latestRelease: LatestReleaseInfo | null = null;
let latestReleaseResolved = false;
let latestReleasePromise: Promise<LatestReleaseInfo | null> | null = null;
const listeners = new Set<(state: { release: LatestReleaseInfo | null; resolved: boolean }) => void>();

function publishRelease(release: LatestReleaseInfo | null): void {
  latestRelease = release;
  latestReleaseResolved = true;
  listeners.forEach((listener) => listener({ release, resolved: true }));
}

function loadLatestRelease(forceRefresh = false): Promise<LatestReleaseInfo | null> {
  if (isStoreMsixBuild()) {
    return Promise.resolve(null);
  }
  if (forceRefresh || !latestReleasePromise) {
    latestReleasePromise = getLatestRelease(forceRefresh ? { forceRefresh: true } : undefined).then(
      (release) => {
        publishRelease(release);
        return release;
      },
    );
  }
  return latestReleasePromise;
}

export function resolveLatestVersion(
  releaseVersion: string | null | undefined,
  appVersion = APP_VERSION,
): string {
  return releaseVersion?.trim().replace(/^v/i, '') || appVersion;
}

function parseVersion(version: string): { core: number[]; prerelease: string[] | null } | null {
  const match = version
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if (!match) return null;
  return {
    core: match[1].split('.').map(Number),
    prerelease: match[2] ? match[2].split('.') : null,
  };
}

export function isVersionNewer(latest: string, installed: string): boolean {
  const latestVersion = parseVersion(latest);
  const installedVersion = parseVersion(installed);
  if (!latestVersion || !installedVersion) return false;

  const partCount = Math.max(latestVersion.core.length, installedVersion.core.length);
  for (let index = 0; index < partCount; index += 1) {
    const difference =
      (latestVersion.core[index] ?? 0) - (installedVersion.core[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }

  if (!latestVersion.prerelease) return Boolean(installedVersion.prerelease);
  if (!installedVersion.prerelease) return false;

  const prereleaseParts = Math.max(
    latestVersion.prerelease.length,
    installedVersion.prerelease.length,
  );
  for (let index = 0; index < prereleaseParts; index += 1) {
    const latestPart = latestVersion.prerelease[index];
    const installedPart = installedVersion.prerelease[index];
    if (latestPart === undefined) return false;
    if (installedPart === undefined) return true;
    if (latestPart === installedPart) continue;

    const latestNumber = /^\d+$/.test(latestPart) ? Number(latestPart) : null;
    const installedNumber = /^\d+$/.test(installedPart) ? Number(installedPart) : null;
    if (latestNumber !== null && installedNumber !== null) {
      return latestNumber > installedNumber;
    }
    if (latestNumber !== null) return false;
    if (installedNumber !== null) return true;
    return latestPart.localeCompare(installedPart, undefined, { sensitivity: 'base' }) > 0;
  }
  return false;
}

export function useLatestVersion() {
  const storeBuild = isStoreMsixBuild();
  const [state, setState] = useState({ release: latestRelease, resolved: latestReleaseResolved });

  useEffect(() => {
    if (storeBuild) return;
    listeners.add(setState);
    setState({ release: latestRelease, resolved: latestReleaseResolved });
    void loadLatestRelease();
    return () => {
      listeners.delete(setState);
    };
  }, [storeBuild]);

  const refreshLatestRelease = useCallback(() => loadLatestRelease(true), []);
  if (storeBuild) {
    return {
      release: null,
      loading: false,
      lookupFailed: false,
      latestVersion: APP_VERSION,
      isUpdateAvailable: false,
      refreshLatestRelease,
    };
  }
  const latestVersion = resolveLatestVersion(state.release?.version);

  return {
    release: state.release,
    loading: !state.resolved,
    lookupFailed: state.resolved && state.release === null,
    latestVersion,
    isUpdateAvailable: Boolean(state.release && isVersionNewer(state.release.version, APP_VERSION)),
    refreshLatestRelease,
  };
}
