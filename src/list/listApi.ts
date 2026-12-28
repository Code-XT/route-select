import { kanaFetch } from '../api/kana';
import { fetchLabelsApi, fetchWholeListPages } from '../api/queries';
import type { UlistEntry, UlistLabel } from '../api/types';
import { getSession } from '../session/session';

/**
 * VNDB omits `vn.id` from ulist results (the top-level `id` is the VN id), so
 * fill it in to keep the rest of the app from building `/ulist/undefined`.
 */
export function normalizeUlistEntry(entry: UlistEntry): UlistEntry {
  if (entry.vn?.id) return entry;
  return { ...entry, vn: { ...entry.vn, id: entry.id } };
}

export async function fetchWholeList(userId: string): Promise<UlistEntry[]> {
  const entries = await fetchWholeListPages(userId);
  return entries.map(normalizeUlistEntry);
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
