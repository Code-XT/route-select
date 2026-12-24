import type { ReactNode } from 'react';

export interface SectionProps {
  kicker?: ReactNode;
  title: ReactNode;
  action?: ReactNode;
  id?: string;
}

export function Section({ kicker, title, action, id }: SectionProps) {
  return (
    <h2 className="sec" id={id}>
      {kicker != null && <small>{kicker}</small>}
      {title}
      {action != null && <span className="sec-action-wrap">{action}</span>}
    </h2>
  );
}
