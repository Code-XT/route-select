import { kanaFetch, setTokenProvider } from '../api/kana';
import type { AuthInfo } from '../api/types';
import { getSettings } from '../settings/settings';

export type SessionStatus = 'anonymous' | 'checking' | 'ready' | 'invalid';

export interface Session {
  status: SessionStatus;
  token: string | null;
  user: AuthInfo | null;
  canRead: boolean;
  canWrite: boolean;
  /** `invalid` only because VNDB couldn't be asked; the token may be fine. */
  unreachable?: boolean;
}

export const TOKEN_KEY = 'rs-token';

const ANONYMOUS: Session = {
  status: 'anonymous',
  token: null,
  user: null,
  canRead: false,
  canWrite: false,
};

function safeStorage(kind: 'local' | 'session'): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    return store ?? null;
  } catch {
    return null;
  }
}

export function readStoredToken(): string | null {
  const local = safeStorage('local');
  const session = safeStorage('session');
  const fromSession = session?.getItem(TOKEN_KEY);
  if (fromSession) return fromSession;
  const fromLocal = local?.getItem(TOKEN_KEY);
  return fromLocal || null;
}

export function storeToken(token: string): void {
  const remember = getSettings().rememberToken;
  const local = safeStorage('local');
  const session = safeStorage('session');
  if (remember) {
    local?.setItem(TOKEN_KEY, token);
    session?.removeItem(TOKEN_KEY);
  } else {
    session?.setItem(TOKEN_KEY, token);
    local?.removeItem(TOKEN_KEY);
  }
}

/** Moves a connected token to wherever the "Remember" setting now says it belongs. */
export function applyRemember(): void {
  const token = current.token ?? readStoredToken();
  if (token && current.status !== 'invalid') storeToken(token);
}

export function clearStoredToken(): void {
  safeStorage('local')?.removeItem(TOKEN_KEY);
  safeStorage('session')?.removeItem(TOKEN_KEY);
}

function initialSession(): Session {
  const stored = readStoredToken();
  if (stored) return { ...ANONYMOUS, status: 'checking', token: stored };
  return { ...ANONYMOUS };
}

let current: Session = initialSession();
let lastFailureWasAuth = false;
const listeners = new Set<() => void>();

export function getSession(): Session {
  return current;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setSession(next: Session): void {
  current = next;
  for (const listener of [...listeners]) listener();
}

function buildReady(token: string, user: AuthInfo): Session {
  return {
    status: 'ready',
    token,
    user,
    canRead: user.permissions.includes('listread'),
    canWrite: user.permissions.includes('listwrite'),
  };
}

export async function connect(token: string): Promise<Session> {
  const trimmed = token.trim();
  if (!trimmed) {
    const invalid: Session = { ...ANONYMOUS, status: 'invalid' };
    setSession(invalid);
    return invalid;
  }
  setSession({ ...ANONYMOUS, status: 'checking', token: trimmed });
  try {
    const user = await kanaFetch<AuthInfo>('/authinfo', { token: trimmed });
    const ready = buildReady(trimmed, user);
    storeToken(trimmed);
    // The provider goes first: subscribers may start list requests right away.
    setTokenProvider(() => trimmed);
    setSession(ready);
    return ready;
  } catch (err) {
    lastFailureWasAuth = (err as { status?: number } | null)?.status === 401;
    const invalid: Session = {
      ...ANONYMOUS,
      status: 'invalid',
      unreachable: !lastFailureWasAuth,
    };
    setSession(invalid);
    return invalid;
  }
}

export function disconnect(): void {
  clearStoredToken();
  current = { ...ANONYMOUS };
  for (const listener of [...listeners]) listener();
  setTokenProvider(() => null);
}

/** Apply a ready session immediately from a stored token (used by tests/restore). */
export function restoreFromStored(): Promise<Session | null> {
  const token = readStoredToken();
  if (!token) return Promise.resolve(null);
  return connect(token).then((s) => {
    // A dropped connection or a throttle must not sign anyone out for good.
    if (s.status !== 'ready' && lastFailureWasAuth) clearStoredToken();
    return s;
  });
}

export function __resetSessionForTests(): void {
  current = { ...ANONYMOUS };
  listeners.clear();
}
