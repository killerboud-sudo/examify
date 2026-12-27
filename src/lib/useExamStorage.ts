'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyExam, type Exam } from './schema';
import { loadExam, saveExam } from './exams';
import type { Auth } from './useAuth';

export type Current = { id?: string; name: string };
const msg = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ');

/** Save / autosave / open for the exam being edited. Autosave runs 2 s after the last change, once the exam exists in the database. */
export function useExamStorage(auth: Auth, exam: Exam, setExam: (e: Exam) => void) {
  const [current, setCurrent] = useState<Current>({ name: '' });
  const [status, setStatus] = useState('');
  const skip = useRef(false);                       // ignore the change caused by opening / resetting an exam
  const latest = useRef({ exam, current }); latest.current = { exam, current };
  const signedIn = !!auth.session;

  const save = useCallback(async (asCopy = false) => {
    const { exam: ex, current: cur } = latest.current;
    setStatus('جارٍ الحفظ…');
    try {
      const name = cur.name || ex.title;
      const id = await saveExam(ex, name, asCopy ? undefined : cur.id);
      setCurrent({ id, name }); setStatus('تم الحفظ ✓');
    } catch (e) { setStatus(msg(e)); }
  }, []);

  useEffect(() => {
    if (!signedIn || !current.id) return;
    if (skip.current) { skip.current = false; return; }
    setStatus('غير محفوظ…');
    const t = setTimeout(() => save(), 2000);
    return () => clearTimeout(t);
  }, [exam, current.name]); // eslint-disable-line react-hooks/exhaustive-deps

  const openById = useCallback(async (id: string) => {
    try { const x = await loadExam(id); skip.current = true; setExam(x.exam); setCurrent({ id: x.id, name: x.name }); setStatus(''); }
    catch (e) { setStatus(msg(e)); }
  }, [setExam]);
  const reset = useCallback(() => { skip.current = true; setExam(emptyExam()); setCurrent({ name: '' }); setStatus(''); }, [setExam]);
  /** Extracted-from-image exams are new, unsaved exams. */
  const detach = useCallback(() => { setCurrent({ name: '' }); setStatus(''); }, []);

  return { current, setCurrent, status, save, openById, reset, detach };
}
