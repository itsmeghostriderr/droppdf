import React, { Component, lazy, Suspense, useCallback, useState } from 'react';
import { isEncodeOffline } from './encodeCore';
import { EncodeOfflineNotice } from './EncodeOfflineNotice';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

const LazyEncodePage = lazy(() =>
  import('./EncodePage').then((m) => ({ default: m.EncodePage })),
);

class EncodeChunkErrorBoundary extends Component<
  { children: React.ReactNode; onChunkError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onChunkError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export function EncodeRoute({
  onBackToApp,
  initialSlug,
}: {
  onBackToApp: () => void;
  initialSlug?: string;
}) {
  const language = useAppStore((s) => s.language);
  const loadingText = getTranslations(language).common.loadingWorkspace;
  const [chunkFailed, setChunkFailed] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);

  const retry = useCallback(() => {
    setChunkFailed(false);
    setAttemptKey((k) => k + 1);
  }, []);

  if (isEncodeOffline(undefined, chunkFailed)) {
    return (
      <EncodeOfflineNotice
        slug={initialSlug}
        onRetry={retry}
        onBackToApp={onBackToApp}
      />
    );
  }

  return (
    <EncodeChunkErrorBoundary
      key={attemptKey}
      onChunkError={() => setChunkFailed(true)}
    >
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] text-sm text-[var(--color-text-muted)]">
            {loadingText}
          </div>
        }
      >
        <LazyEncodePage onBackToApp={onBackToApp} initialSlug={initialSlug} />
      </Suspense>
    </EncodeChunkErrorBoundary>
  );
}
