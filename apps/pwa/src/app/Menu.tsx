'use client';

import type { ReactNode } from 'react';

/** The menu on phones. It closes when something in it is chosen, because most of its links stay on the same page. */
export function Menu({ children }: { children: ReactNode }) {
  return (
    <nav id="menu" className="menu" popover="auto" aria-label="Menu" onClick={(event) => (event.target as HTMLElement).closest('a') && event.currentTarget.hidePopover()}>
      {children}
    </nav>
  );
}
