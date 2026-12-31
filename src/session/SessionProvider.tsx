import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { forgetVisits } from '../history/history';
import { forgetPrivateData } from '../queryClient';
import {
  connect as sessionConnect,
  disconnect as endSession,
  getSession,
  restoreFromStored,
  subscribeSession,
  type Session,
} from './session';

function sessionDisconnect(): void {
  endSession();
  forgetPrivateData();
  forgetVisits('list');
}

export interface SessionContextValue extends Session {
  connect: (token: string) => Promise<Session>;
  disconnect: () => void;
}

const fallback: SessionContextValue = {
  ...getSession(),
  connect: sessionConnect,
  disconnect: sessionDisconnect,
};

const SessionContext = createContext<SessionContextValue>(fallback);

export function SessionProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribeSession, getSession, getSession);

  useEffect(() => {
    // Re-validate a stored token once on load.
    if (getSession().status === 'checking') {
      void restoreFromStored();
    }
  }, []);

  const value: SessionContextValue = {
    ...session,
    connect: sessionConnect,
    disconnect: sessionDisconnect,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  // Keep in sync even when rendered without a provider (e.g. in unit tests).
  const live = useSyncExternalStore(subscribeSession, getSession, getSession);
  if (ctx === fallback) {
    return { ...live, connect: sessionConnect, disconnect: sessionDisconnect };
  }
  return ctx;
}
