'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Exam } from '@/lib/schema';
import { emptyExam } from '@/lib/schema';
import { deleteExam, listExams, loadExam, saveExam, type ExamRow } from '@/lib/exams';
import { supabase } from '@/lib/supabase';
import type { Auth } from '@/lib/useAuth';
import { ConfirmDialog } from './ConfirmDialog';

export type Current = { id?: string; name: string };
type Props = { auth: Auth; exam: Exam; setExam: (e: Exam) => void; current: Current; setCurrent: (c: Current) => void };

/** Account + saved exams. Autosaves 2 s after the last change once the exam has been saved. */
export function Library({ auth, exam, setExam, current, setCurrent }: Props) {
  const [rows, setRows] = useState<ExamRow[]>([]);
  const [status, setStatus] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [toDelete, setToDelete] = useState<ExamRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const skip = useRef(false);       // don't autosave the change caused by opening an exam
  const latest = useRef({ exam, current }); latest.current = { exam, current };
  const signedIn = !!auth.session;

  const refresh = useCallback(async () => { try { setRows(await listExams()); } catch (e) { setStatus(msg(e)); } }, []);
  useEffect(() => { if (signedIn) refresh(); else setRows([]); }, [signedIn, refresh]);

  const save = useCallback(async (asCopy = false) => {
    const { exam: ex, current: cur } = latest.current;
    setStatus('جارٍ الحفظ…');
    try {
      const id = await saveExam(ex, cur.name || ex.title, asCopy ? undefined : cur.id);
      setCurrent({ id, name: cur.name || ex.title });
      setStatus('تم الحفظ'); refresh();
    } catch (e) { setStatus(msg(e)); }
  }, [refresh, setCurrent]);

  // autosave (only for exams that already exist in the database)
  useEffect(() => {
    if (!signedIn || !current.id) return;
    if (skip.current) { skip.current = false; return; }
    setStatus('غير محفوظ…');
    const t = setTimeout(() => save(), 2000);
    return () => clearTimeout(t);
  }, [exam, current.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!auth.enabled) return <p className="hint">قاعدة البيانات غير مفعّلة (أضف متغيرات Supabase).</p>;
  if (!auth.ready) return null;

  if (!signedIn) return (
    <div className="card">
      <b>تسجيل الدخول لحفظ اختباراتك</b>
      {sent ? <p>أرسلنا رابط الدخول إلى بريدك. افتحه من هذا المتصفح.</p> : (<>
        <input type="email" dir="ltr" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="primary wide" disabled={!email.includes('@')} onClick={async () => {
          const { error } = await supabase()!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
          if (error) setStatus(error.message); else setSent(true);
        }}>إرسال رابط الدخول</button></>)}
      {status && <p className="err">{status}</p>}
    </div>);

  return (
    <div className="card">
      <div className="row"><small className="grow" dir="ltr">{auth.session!.user.email}</small>
        <button onClick={() => setConfirmOut(true)}>خروج</button></div>
      <label>اسم الاختبار<input value={current.name} onChange={(e) => setCurrent({ ...current, name: e.target.value })} placeholder={exam.title} /></label>
      <div className="row">
        <button className="primary" onClick={() => save()}>{current.id ? 'حفظ' : 'حفظ الاختبار'}</button>
        {current.id && <button onClick={() => save(true)}>حفظ كنسخة</button>}
        <button onClick={() => { if (!current.id || confirm('البدء باختبار جديد؟ التغييرات غير المحفوظة ستضيع.')) { skip.current = true; setExam(emptyExam()); setCurrent({ name: '' }); } }}>جديد</button>
      </div>
      {status && <small className="hint">{status}</small>}
      {rows.length > 0 && <ul className="olist">
        {rows.map((r) => (
          <li className="orow" key={r.id}>
            <button className={`grow link ${r.id === current.id ? 'cur' : ''}`} onClick={async () => {
              try { const x = await loadExam(r.id); skip.current = true; setExam(x.exam); setCurrent({ id: x.id, name: x.name }); setStatus(''); } catch (e) { setStatus(msg(e)); }
            }}>{r.name}<small> · {new Date(r.updated_at).toLocaleDateString('ar-DZ')}</small></button>
            <button className="danger" aria-label="حذف" onClick={() => setToDelete(r)}>×</button>
          </li>))}
      </ul>}
      <ConfirmDialog
        open={confirmOut}
        title="تسجيل الخروج"
        message="هل أنت متأكد من تسجيل الخروج من حسابك؟"
        confirmLabel="تسجيل الخروج"
        danger
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); supabase()!.auth.signOut(); }}
      />
      <ConfirmDialog
        open={!!toDelete}
        title="حذف الاختبار"
        message={toDelete ? `هل تريد حذف «${toDelete.name}» نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.` : ''}
        confirmLabel="حذف"
        danger
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setDeleting(true);
          try {
            await deleteExam(toDelete.id);
            if (toDelete.id === current.id) setCurrent({ name: current.name });
            setToDelete(null);
            refresh();
          } catch (e) {
            setToDelete(null);
            setStatus(msg(e));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>);
}
const msg = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ');
