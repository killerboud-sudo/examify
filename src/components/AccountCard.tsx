'use client';
import { supabase } from '@/lib/supabase';
import type { Auth } from '@/lib/useAuth';
import type { Current } from '@/lib/useExamStorage';
import { LoginForm } from './LoginForm';

export function AccountCard({ auth, title, current, setCurrent, onNew }: { auth: Auth; title: string; current: Current; setCurrent: (c: Current) => void; onNew: () => void }) {
  if (!auth.enabled) return <p className="hint">قاعدة البيانات غير مفعّلة (أضف متغيرات Supabase).</p>;
  if (!auth.ready) return null;
  if (!auth.session) return <LoginForm />;
  return (
    <div className="card">
      <div className="row"><small className="grow" dir="ltr">{auth.session.user.email}</small><button onClick={() => supabase()!.auth.signOut()}>خروج</button></div>
      <label>اسم الاختبار<input value={current.name} onChange={(e) => setCurrent({ ...current, name: e.target.value })} placeholder={title} /></label>
      <button onClick={() => { if (confirm('البدء باختبار جديد؟ غير المحفوظ سيضيع.')) onNew(); }}>+ اختبار جديد</button>
    </div>);
}
