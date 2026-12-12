import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Role, User, VoteDirection } from './types';

/**
 * Session lives in memory only (no AsyncStorage, no device id),
 * so a guest leaves nothing behind when the app closes.
 */

let currentUser: User | null = null;
/** Read by api.ts to set the X-User-Id header. */
export function getCurrentUser(): User | null {
  return currentUser;
}

interface SessionValue {
  user: User | null;
  isGuest: boolean;
  /** Residents and guests can vote. City staff cannot. */
  canVote: boolean;
  /** Only logged-in residents can report problems. */
  canReport: boolean;
  /** Guests can only vote up; residents can vote up or down. */
  canDownvote: boolean;
  /**
   * Report ids this guest voted on during THIS app session (memory only, never stored or sent).
   * The server keeps no guest identity, so this is the only "one vote" guard for guests.
   */
  guestVotes: ReadonlyMap<string, VoteDirection>;
  rememberGuestVote: (reportId: string, direction?: VoteDirection) => void;
  /** The current user's vote on this report (server value for residents, memory for guests). */
  myVote: (r: { id: string; myVote?: VoteDirection | null; hasVoted: boolean }) => VoteDirection | null;
  /** True if the current user voted this report UP. */
  hasVoted: (r: { id: string; myVote?: VoteDirection | null; hasVoted: boolean }) => boolean;
  setUser: (u: User | null) => void;
  logout: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export const GUEST_USER: User = { id: null, role: 'guest', name: 'Anonymous' };

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [guestVotes, setGuestVotes] = useState<Map<string, VoteDirection>>(new Map());
  const rememberGuestVote = useCallback(
    (id: string, direction: VoteDirection = 'up') => setGuestVotes((m) => new Map(m).set(id, direction)),
    [],
  );

  const setUser = useCallback((u: User | null) => {
    currentUser = u;
    setUserState(u);
    setGuestVotes(new Map()); // forget guest votes on every login/logout

  }, []);

  const logout = useCallback(() => setUser(null), [setUser]);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      isGuest: user?.role === 'guest',
      canVote: !!user && user.role !== 'gov',
      canReport: user?.role === 'resident',
      canDownvote: user?.role === 'resident',
      guestVotes,
      rememberGuestVote,
      myVote: (r) =>
        user?.role === 'guest' ? guestVotes.get(r.id) ?? null : r.myVote ?? (r.hasVoted ? 'up' : null),
      hasVoted: (r) =>
        (user?.role === 'guest' ? guestVotes.get(r.id) ?? null : r.myVote ?? (r.hasVoted ? 'up' : null)) === 'up',
      setUser,
      logout,
    }),
    [user, setUser, logout, guestVotes, rememberGuestVote],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

export type { Role };
