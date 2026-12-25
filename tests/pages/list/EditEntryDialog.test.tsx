import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../../src/list/useList', () => ({ useList: vi.fn() }));
vi.mock('../../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));

import { useList } from '../../../src/list/useList';
import { useSession } from '../../../src/session/SessionProvider';
import { EditEntryDialog } from '../../../src/pages/list/EditEntryDialog';
import { diffEntry } from '../../../src/list/diff';
import type { UseListResult } from '../../../src/list/useList';
import type { SessionContextValue } from '../../../src/session/SessionProvider';
import type { UlistEntry, UlistLabel } from '../../../src/api/types';

const mockList = vi.mocked(useList);
const mockSession = vi.mocked(useSession);
const save = vi.fn();
const remove = vi.fn();
const onClose = vi.fn();

const LABELS: UlistLabel[] = [
  { id: 1, private: false, label: 'Playing', count: 2 },
  { id: 2, private: false, label: 'Finished', count: 1 },
  { id: 3, private: false, label: 'Stalled', count: 0 },
  { id: 4, private: false, label: 'Dropped', count: 0 },
  { id: 5, private: false, label: 'Wishlist', count: 3 },
  { id: 6, private: false, label: 'Blacklist', count: 0 },
  { id: 7, private: false, label: 'Voted', count: 1 },
  { id: 10, private: false, label: 'Comfort reads', count: 1 },
];

function entry(overrides: Partial<UlistEntry> = {}): UlistEntry {
  return {
    id: 'v17',
    vote: 80,
    notes: 'old note',
    started: '2026-12-02',
    finished: null,
    added: 1764547200,
    lastmod: 1764633600,
    labels: [
      { id: 1, label: 'Playing' },
      { id: 7, label: 'Voted' },
    ],
    vn: {
      id: 'v17',
      title: "Summer's Second Act",
      alttitle: null,
      image: null,
      rating: 84.2,
      votecount: 2310,
      released: '2019-08-23',
      length: 4,
      length_minutes: 1800,
    },
    ...overrides,
  };
}

function session(canWrite: boolean): SessionContextValue {
  return {
    status: 'ready',
    token: 'tok',
    user: { id: 'u1', username: 'reader', permissions: canWrite ? ['listread', 'listwrite'] : ['listread'] },
    canRead: true,
    canWrite,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function list(): UseListResult {
  return {
    entries: [],
    byVn: new Map(),
    labels: LABELS,
    isLoading: false,
    refresh: vi.fn(),
    save,
    remove,
  };
}

function renderDialog(e: UlistEntry | null = entry(), canWrite = true) {
  mockSession.mockReturnValue(session(canWrite));
  return render(
    <EditEntryDialog
      vn={{ id: 'v17', title: "Summer's Second Act" }}
      entry={e}
      open
      onClose={onClose}
    />,
  );
}

describe('EditEntryDialog', () => {
  beforeEach(() => {
    save.mockReset();
    remove.mockReset();
    onClose.mockReset();
    save.mockResolvedValue(undefined);
    remove.mockResolvedValue(undefined);
    mockList.mockReturnValue(list());
  });

  it('disables everything and sends nothing with a read-only token', () => {
    const { container } = renderDialog(entry(), false);
    expect(
      screen.getByText('Your token can read but not edit your list'),
    ).toBeInTheDocument();

    for (const el of container.querySelectorAll('input, textarea')) {
      expect(el).toBeDisabled();
    }
    for (const name of ['Playing', 'Finished', 'Comfort reads', '8', 'clear', 'Save ✓']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: /remove from list/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '8' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save ✓' }));
    fireEvent.click(screen.getByRole('button', { name: /remove from list/i }));
    expect(save).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('disables Save when nothing has changed', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: 'Save ✓' })).toBeDisabled();
  });

  it('saves only the changed notes', async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'x' } });
    const saveBtn = screen.getByRole('button', { name: 'Save ✓' });
    expect(saveBtn).toBeEnabled();
    fireEvent.click(saveBtn);
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith('v17', expect.anything(), expect.anything());
    const [, before, after] = save.mock.calls[0];
    expect(diffEntry(before, after)).toEqual({ notes: 'x' });
    expect(onClose).toHaveBeenCalled();
  });

  it('clears the vote and sends {vote:null}', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save ✓' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [, before, after] = save.mock.calls[0];
    expect(diffEntry(before, after)).toEqual({ vote: null });
  });

  it('sets a new vote on the 1-10 scale as API 10-100', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: '7' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save ✓' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [, before, after] = save.mock.calls[0];
    expect(diffEntry(before, after)).toEqual({ vote: 70 });
  });

  it('toggles labels and never sends label 7', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Playing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finished' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comfort reads' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save ✓' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [, before, after] = save.mock.calls[0];
    expect(diffEntry(before, after)).toEqual({
      labels_set: [2, 10],
      labels_unset: [1],
    });
  });

  it('requires two clicks to remove from the list', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Remove from list…' }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm: really remove from list?' }),
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('v17'));
    expect(onClose).toHaveBeenCalled();
  });

  it('can add a brand new entry with labels', async () => {
    renderDialog(null, true);
    expect(screen.queryByRole('button', { name: /remove from list/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Wishlist' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save ✓' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [vnId, before, after] = save.mock.calls[0];
    expect(vnId).toBe('v17');
    expect(diffEntry(before, after)).toEqual({ labels_set: [5] });
  });
});
