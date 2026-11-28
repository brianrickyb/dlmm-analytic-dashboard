import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';

// supabase-js (auth + realtime + storage, ~350 kB) is loaded on demand rather than in the entry
// bundle: the first paint only needs to know "signed in or not", which can arrive a moment later.
const loadSupabase = () => import('../supabase');

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    loadSupabase()
      .then(({ isSupabaseConfigured, supabase }) => {
        if (cancelled) return;
        if (!isSupabaseConfigured) {
          setLoading(false);
          return;
        }
        const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
          setSession(newSession);
        });
        unsubscribe = () => listener.subscription.unsubscribe();
        return supabase.auth
          .getSession()
          .then(({ data }) => {
            if (!cancelled) setSession(data.session);
          })
          .catch(() => {
            if (!cancelled) setSession(null);
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      })
      .catch(() => {
        // Chunk failed to load (offline): behave as signed out rather than spinning forever.
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  async function signUp(email: string, password: string) {
    const { supabase } = await loadSupabase();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message, needsConfirmation: false };
    return { error: null, needsConfirmation: !data.session };
  }

  async function signIn(email: string, password: string) {
    const { supabase } = await loadSupabase();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }

  async function signOut() {
    const { supabase } = await loadSupabase();
    await supabase.auth.signOut();
  }

  return <AuthContext.Provider value={{ session, loading, signUp, signIn, signOut }}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
