'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { deleteExam, listExams, type ExamRow } from '@/lib/exams';
import { groupExams } from '@/lib/levels';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/useAuth';
import { LoginForm } from '@/components/LoginForm';

/** بنك الاختبارات: saved exams grouped by level, then school year (newest first). The interactive version comes next. */
export default function Bank() {
  const auth = useAuth();
  const [rows, setRows] = useState<ExamRow[] | null>(null);
  const [error, setError] = useState('');
  const signedIn = !!auth.session;
  const refresh = useCallback(async () => { try { setRows(await listExams()); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'حدث خطأ'); } }, []);
  useEffect(() => { if (signedIn) refresh(); else setRows(null); }, [signedIn, refresh]);
  const groups = useMemo(() => groupExams(rows ?? []), [rows]);

  return (
    <main className="bankpage">
      <header className="bankhead">
        <h1>بنك الاختبارات</h1>
        <nav className="nav"><Link href="/">المحرر</Link><Link href="/bank" className="on">بنك الاختبارات</Link></nav>
        {signedIn && <div className="row"><small dir="ltr">{auth.session!.user.email}</small><button onClick={() => supabase()!.auth.signOut()}>خروج</button></div>}
      </header>
      {!auth.enabled && <p className="hint">قاعدة البيانات غير مفعّلة (أضف متغيرات Supabase).</p>}
      {auth.enabled && auth.ready && !signedIn && <div className="loginbox"><LoginForm /></div>}
      {error && <p className="err">{error}</p>}
      {signedIn && rows && rows.length === 0 && <p className="hint">لا توجد اختبارات محفوظة بعد. أنشئ اختبارًا في المحرر ثم اضغط «حفظ».</p>}
      {groups.map((g) => (
        <section className="lvl" key={g.level || '—'}>
          <h2>{g.level || 'مستوى غير محدد'} <small>{g.count}</small></h2>
          {g.years.map((y) => (
            <div key={y.year || '—'}>
              <h3>{y.year ? `العام الدراسي ${y.year}` : 'عام دراسي غير محدد'}</h3>
              <div className="cards">
                {y.rows.map((r) => (
                  <article className="xcard" key={r.id}>
                    <Link href={`/?id=${r.id}`} className="xname">{r.name}</Link>
                    <small>{new Date(r.updated_at).toLocaleDateString('ar-DZ')}</small>
                    <div className="row">
                      <Link href={`/?id=${r.id}`} className="btn">فتح</Link>
                      <button className="danger" onClick={async () => { if (!confirm(`حذف «${r.name}» نهائيًا؟`)) return; try { await deleteExam(r.id); refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'حدث خطأ'); } }}>حذف</button>
                    </div>
                  </article>))}
              </div>
            </div>))}
        </section>))}
    </main>
  );
}
