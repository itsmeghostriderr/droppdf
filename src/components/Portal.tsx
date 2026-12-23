import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PortalProps {
  children: ReactNode;
}

/**
 * Renders overlays and modals directly under `document.body` so ancestor
 * `backdrop-filter`, `transform`, or `overflow` rules never trap or clip them.
 */
export function Portal({ children }: PortalProps) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
