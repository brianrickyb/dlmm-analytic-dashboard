import type { ReactNode } from 'react';

/** Page toolbar that sticks below the app header, bleeding to the edges of <main>'s padding. */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-[var(--header-h)] z-10 -mx-[var(--gutter)] bg-bg/85 px-[var(--gutter)] py-2 backdrop-blur">{children}</div>
  );
}
