import { useEffect } from 'react';
import { usePageTitle } from '../layout/usePageTitle';
import { recordVisit } from './history';

/** Names the tab and writes the page into the backlog once its title is known. */
export function useVisit(path: string, title: string | null | undefined, kind: string): void {
  usePageTitle(title);
  useEffect(() => {
    if (title) recordVisit({ path, title, kind });
  }, [path, title, kind]);
}
