'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listExams, type ExamRow } from '@/lib/exams';
import { shelfAxes } from '@/lib/levels';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/useAuth';
import { LoginForm } from '@/components/LoginForm';
import { Library3D } from '@/components/bank/Library3D';
import { YearLever } from '@/components/bank/YearLever';
import { BookReader } from '@/components/bank/BookReader';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import './bank.css';

/** بنك الاختبارات: a 3D bookcase. One shelf per level, a lever for the school year, books open into a page-turning reader. */
export default function Bank() {
  const auth = useAuth();
  const [rows, setRows] = useState<ExamRow[] | null>(null);
  const [error, setError] = useState('');
  const [year, setYear] = useState<string | null>(null);
  const [pulled, setPulled] = useState<string | null>(null);
  const [open, setOpen] = useState<ExamRow | null>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const signedIn = !!auth.session;

  const refresh = useCallback(async () => { try { setRows(await listExams()); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'حدث خطأ'); } }, []);
  useEffect(() => { if (signedIn) refresh(); else setRows(null); }, [signedIn, refresh]);
  const { levels, years } = useMemo(() => shelfAxes(rows ?? []), [rows]);
  const cur = year !== null && years.includes(year) ? year : years[0] ?? '';

  const pick = (r: ExamRow) => { setPulled(r.id); clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(r), 450); };
  const close = () => { setOpen(null); setPulled(null); };

  return (
    <main className="lib">
      <header className="lib-top">
        <h1>بنك الاختبارات</h1>
        <nav className="nav"><Link href="/">المحرر</Link><Link href="/bank" className="on">بنك الاختبارات</Link></nav>
        {signedIn && <div className="who"><small dir="ltr">{auth.session!.user.email}</small><button onClick={() => setConfirmOut(true)}>خروج</button></div>}
      </header>
      {!auth.enabled && <p className="lib-note">قاعدة البيانات غير مفعّلة (أضف متغيرات Supabase).</p>}
      {auth.enabled && auth.ready && !signedIn && <div className="loginbox"><LoginForm /></div>}
      {error && <p className="lib-note">{error}</p>}
      {signedIn && rows && rows.length === 0 && <p className="lib-note">الرفوف فارغة. أنشئ اختبارًا في المحرر ثم اضغط «حفظ» ليظهر هنا ككتاب.</p>}
      {signedIn && rows && rows.length > 0 && (<>
        <Library3D rows={rows} levels={levels} year={cur} pulled={pulled} onPick={pick} />
        <YearLever years={years} value={cur} onChange={setYear} />
      </>)}
      {open && <BookReader row={open} onClose={close} onDeleted={() => { close(); refresh(); }} />}
      <ConfirmDialog
        open={confirmOut}
        title="تسجيل الخروج"
        message="هل أنت متأكد من تسجيل الخروج من حسابك؟"
        confirmLabel="تسجيل الخروج"
        danger
        dark
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); supabase()!.auth.signOut(); }}
      />
    </main>
  );
}
