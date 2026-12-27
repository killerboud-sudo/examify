'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const KEY = 'examify.email';
const ar = (m: string) => /invalid login/i.test(m) ? 'البريد أو كلمة المرور غير صحيحة' : /not confirmed/i.test(m) ? 'أكّد بريدك أولًا من الرسالة المرسلة إليك' : /already/i.test(m) ? 'هذا البريد مسجّل، استخدم «دخول»' : m;

/** Password login (the session is then remembered by the browser), Google, or a one-time email link as fallback. */
export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { try { setEmail(localStorage.getItem(KEY) ?? ''); } catch { /* private mode */ } }, []);
  const run = async (fn: () => Promise<string | void>) => { setBusy(true); setMsg(''); try { setMsg((await fn()) ?? ''); } finally { setBusy(false); } };
  const remember = () => { try { localStorage.setItem(KEY, email); } catch { /* ignore */ } };
  const c = () => supabase()!;
  const ok = email.includes('@') && password.length >= 6;
  return (
    <div className="card">
      <b>تسجيل الدخول</b>
      <input type="email" dir="ltr" autoComplete="username" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" dir="ltr" autoComplete="current-password" placeholder="كلمة المرور (6 أحرف على الأقل)" value={password} onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && ok && run(async () => { remember(); const { error } = await c().auth.signInWithPassword({ email, password }); if (error) return ar(error.message); })} />
      <div className="row">
        <button className="primary grow" disabled={!ok || busy} onClick={() => run(async () => { remember(); const { error } = await c().auth.signInWithPassword({ email, password }); if (error) return ar(error.message); })}>دخول</button>
        <button disabled={!ok || busy} onClick={() => run(async () => { remember(); const { data, error } = await c().auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }); if (error) return ar(error.message); if (!data.session) return 'أرسلنا رسالة تأكيد إلى بريدك. افتحها ثم ادخل.'; })}>إنشاء حساب</button>
      </div>
      <div className="row">
        <button className="grow" disabled={busy} onClick={() => run(async () => { const { error } = await c().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }); if (error) return ar(error.message); })}>الدخول عبر Google</button>
        <button className="link" disabled={!email.includes('@') || busy} onClick={() => run(async () => { remember(); const { error } = await c().auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } }); return error ? ar(error.message) : 'أرسلنا رابط الدخول إلى بريدك.'; })}>رابط بالبريد</button>
      </div>
      {msg && <small className="err">{msg}</small>}
    </div>
  );
}
