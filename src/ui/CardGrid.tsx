import type { ReactNode } from 'react';

export function CardGrid({ children, row }: { children: ReactNode; row?: boolean }) {
  return <div className={row ? 'row-cards' : 'grid-cards'}>{children}</div>;
}
