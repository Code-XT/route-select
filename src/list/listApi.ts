import { kanaFetch } from '../api/kana';
import { fetchLabelsApi, fetchWholeListPages } from '../api/queries';
import type { UlistEntry, UlistLabel } from '../api/types';
import { getSession } from '../session/session';

export function fetchWholeList(userId: string): Promise<UlistEntry[]> {
  return fetchWholeListPages(userId);
}

export function fetchLabels(userId: string | null): Promise<UlistLabel[]> {
  return fetchLabelsApi(userId);
}

function assertCanWrite(): void {
  if (!getSession().canWrite) {
    throw new Error('Your token can read but not edit your list');
  }
}

export async function patchEntry(vnId: string, body: Record<string, unknown>): Promise<void> {
  assertCanWrite();
  await kanaFetch<void>(`/ulist/${vnId}`, { method: 'PATCH', body });
}

export async function removeEntry(vnId: string): Promise<void> {
  assertCanWrite();
  await kanaFetch<void>(`/ulist/${vnId}`, { method: 'DELETE' });
}
