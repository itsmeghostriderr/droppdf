/**
 * Returns true only for the Microsoft Store MSIX build (`VITE_STORE_MSIX=1`).
 * Always false for the website, PWA, NSIS .exe, MSI, and Linux builds.
 */
export function isStoreMsixBuild(): boolean {
  try {
    if (
      typeof process !== 'undefined' &&
      process.env &&
      process.env.VITE_STORE_MSIX === '1'
    ) {
      return true;
    }
  } catch {
    // ignore in browsers without process
  }
  try {
    return (
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_STORE_MSIX === '1'
    );
  } catch {
    return false;
  }
}
