import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

const SheetPortalContext = createContext<HTMLDivElement | null>(null);

export const SheetPortalProvider = SheetPortalContext.Provider;

/**
 * Renders a bottom sheet / modal inside the active phone viewport frame
 * rather than inside a scrollable tab container, keeping sheets pinned
 * flush to the bottom edge on both mobile and desktop previews.
 */
export function SheetPortal({ children }: { children: React.ReactNode }) {
  const host = useContext(SheetPortalContext);
  if (!host) return <>{children}</>;
  return createPortal(children, host);
}
