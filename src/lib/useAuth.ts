'use client';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Auth = { enabled: boolean; ready: boolean; session: Session | null };
export function useAuth(): Auth {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const c = supabase();
    setEnabled(!!c);
    if (!c) return setReady(true);
    c.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = c.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { enabled, ready, session };
}
