import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { qk } from '../src/api/queries';
import { forgetPrivateData, shouldPersist } from '../src/queryClient';
import { updateSettings } from '../src/settings/settings';

const ok = (queryKey: readonly unknown[]) => ({ queryKey, state: { status: 'success' } });

describe('cache privacy', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the list off disk unless the user is remembered', () => {
    updateSettings({ rememberToken: false });
    expect(shouldPersist(ok(qk.list('u1')))).toBe(false);
    expect(shouldPersist(ok(qk.labels('u1')))).toBe(false);
    expect(shouldPersist(ok(qk.shelf('top')))).toBe(true);
    updateSettings({ rememberToken: true });
    expect(shouldPersist(ok(qk.list('u1')))).toBe(true);
  });

  it('forgets the list on sign-out and leaves public data alone', () => {
    const client = new QueryClient();
    client.setQueryData(qk.list('u1'), [{ notes: 'private' }]);
    client.setQueryData(qk.labels('u1'), []);
    client.setQueryData(qk.shelf('top'), {});
    forgetPrivateData(client);
    expect(client.getQueryData(qk.list('u1'))).toBeUndefined();
    expect(client.getQueryData(qk.labels('u1'))).toBeUndefined();
    expect(client.getQueryData(qk.shelf('top'))).toBeDefined();
  });
});
