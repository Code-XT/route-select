import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '../api/queries';
import type { UlistEntry, UlistLabel } from '../api/types';
import { useSession } from '../session/SessionProvider';
import { toast } from '../ui/toast';
import { diffEntry, type EntryDraft } from './diff';
import {
  fetchLabels,
  fetchWholeList,
  normalizeUlistEntry,
  patchEntry,
  removeEntry,
} from './listApi';

export interface UseListResult {
  entries: UlistEntry[];
  byVn: Map<string, UlistEntry>;
  labels: UlistLabel[];
  isLoading: boolean;
  refresh: () => void;
  save: (vnId: string, before: EntryDraft, after: EntryDraft) => Promise<void>;
  remove: (vnId: string) => Promise<void>;
}

export function useList(): UseListResult {
  const session = useSession();
  const queryClient = useQueryClient();
  const userId = session.user?.id ?? null;
  const enabled = Boolean(userId && session.canRead);

  const entriesQuery = useQuery({
    queryKey: qk.list(userId ?? 'none'),
    queryFn: () => fetchWholeList(userId!),
    enabled,
    staleTime: Infinity,
    gcTime: 24 * 60 * 60 * 1000,
  });

  const labelsQuery = useQuery({
    queryKey: qk.labels(userId ?? 'none'),
    queryFn: () => fetchLabels(userId),
    enabled,
    staleTime: Infinity,
    gcTime: 24 * 60 * 60 * 1000,
  });

  const entries = useMemo(
    () => (entriesQuery.data ?? []).map(normalizeUlistEntry),
    [entriesQuery.data],
  );
  const labels = useMemo(() => labelsQuery.data ?? [], [labelsQuery.data]);
  const byVn = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const refresh = useCallback(() => {
    if (!enabled) return;
    void queryClient.invalidateQueries({ queryKey: qk.list(userId!) });
    void queryClient.invalidateQueries({ queryKey: qk.labels(userId!) });
  }, [enabled, queryClient, userId]);

  const save = useCallback(
    async (vnId: string, before: EntryDraft, after: EntryDraft) => {
      const body = diffEntry(before, after);
      if (!body) return;
      if (!session.canWrite) {
        toast('Your token can read but not edit your list.');
        throw new Error('Your token can read but not edit your list');
      }
      const listKey = qk.list(userId ?? 'none');
      const labelKey = qk.labels(userId ?? 'none');
      const previous = queryClient.getQueryData<UlistEntry[]>(listKey);
      const previousLabels = queryClient.getQueryData<UlistLabel[]>(labelKey);

      // Optimistic update.
      if (previous) {
        queryClient.setQueryData<UlistEntry[]>(
          listKey,
          previous.map((entry) => {
            if (entry.id !== vnId) return entry;
            const labelNames = new Map(labels.map((l) => [l.id, l.label]));
            return {
              ...entry,
              labels: after.labels.map((id) => ({ id, label: labelNames.get(id) ?? entry.labels.find((l) => l.id === id)?.label ?? `Label ${id}` })),
              vote: after.vote == null ? null : Math.round(after.vote) * 10,
              notes: after.notes === '' ? null : after.notes,
              started: after.started || null,
              finished: after.finished || null,
              lastmod: Math.floor(Date.now() / 1000),
            };
          }),
        );
      }

      try {
        await patchEntry(vnId, body);
        void queryClient.invalidateQueries({ queryKey: listKey });
        void queryClient.invalidateQueries({ queryKey: labelKey });
      } catch (err) {
        if (previous) queryClient.setQueryData(listKey, previous);
        if (previousLabels) queryClient.setQueryData(labelKey, previousLabels);
        toast(
          err instanceof Error && err.message
            ? `Couldn't save: ${err.message}`
            : "Couldn't save that change. VNDB didn't answer.",
        );
        throw err;
      }
    },
    [labels, queryClient, session.canWrite, userId],
  );

  const remove = useCallback(
    async (vnId: string) => {
      if (!session.canWrite) {
        toast('Your token can read but not edit your list.');
        throw new Error('Your token can read but not edit your list');
      }
      const listKey = qk.list(userId ?? 'none');
      const labelKey = qk.labels(userId ?? 'none');
      const previous = queryClient.getQueryData<UlistEntry[]>(listKey);
      const previousLabels = queryClient.getQueryData<UlistLabel[]>(labelKey);
      if (previous) {
        queryClient.setQueryData<UlistEntry[]>(
          listKey,
          previous.filter((entry) => entry.id !== vnId),
        );
      }
      try {
        await removeEntry(vnId);
        void queryClient.invalidateQueries({ queryKey: listKey });
        void queryClient.invalidateQueries({ queryKey: labelKey });
      } catch (err) {
        if (previous) queryClient.setQueryData(listKey, previous);
        if (previousLabels) queryClient.setQueryData(labelKey, previousLabels);
        toast(
          err instanceof Error && err.message
            ? `Couldn't remove: ${err.message}`
            : "Couldn't remove that entry. VNDB didn't answer.",
        );
        throw err;
      }
    },
    [queryClient, session.canWrite, userId],
  );

  return {
    entries,
    byVn,
    labels,
    isLoading: enabled && (entriesQuery.isLoading || labelsQuery.isLoading),
    refresh,
    save,
    remove,
  };
}
