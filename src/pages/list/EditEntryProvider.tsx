import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ListEditContext, type ListEditTarget } from '../../list/editContext';
import { useList } from '../../list/useList';
import { useSession } from '../../session/SessionProvider';
import { EditEntryDialog } from './EditEntryDialog';

export function ListEditProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const list = useList();
  const [target, setTarget] = useState<ListEditTarget | null>(null);

  const canEdit = session.status === 'ready' && session.canRead;
  const openEdit = useCallback((vn: ListEditTarget) => setTarget(vn), []);
  const value = useMemo(() => ({ canEdit, openEdit }), [canEdit, openEdit]);

  const entry = target ? (list.byVn.get(target.id) ?? null) : null;

  return (
    <ListEditContext.Provider value={value}>
      {children}
      {target && (
        <EditEntryDialog
          vn={target}
          entry={entry}
          open
          onClose={() => setTarget(null)}
        />
      )}
    </ListEditContext.Provider>
  );
}
