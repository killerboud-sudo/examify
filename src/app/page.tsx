'use client';
import { useEffect, useRef, useState } from 'react';
import { emptyExam, type Exam } from '@/lib/schema';
import { ExamEditor } from '@/components/ExamEditor';
import { Canvas } from '@/components/Canvas';
import { FONTS } from '@/lib/fonts';
import { Library, type Current } from '@/components/Library';
import { useAuth } from '@/lib/useAuth';
import { supabase } from '@/lib/supabase';

const LABELS: Record<string, string> = { claude: 'Claude', gemini: 'Gemini', openai: 'ChatGPT' };

/** Downscale in the browser: keeps requests under Vercel's ~4.5 MB body limit. */
async function compress(file: File, max: number): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

export default function Home() {
  const [exam, setExam] = useState<Exam>(emptyExam());
  const [providers, setProviders] = useState<string[]>([]);
  const [provider, setProvider] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState<Current>({ name: '' });
  const auth = useAuth();
  const file = useRef<HTMLInputElement>(null);
  const needLogin = auth.enabled && !auth.session;   // AI extraction costs money: signed-in users only

  useEffect(() => { fetch('/api/extract').then((r) => r.json()).then((d) => { setProviders(d.providers); setProvider(d.providers[0] ?? ''); }); }, []);

  async function upload(files: File[]) {
    setBusy(true); setError('');
    try {
      const token = (await supabase()?.auth.getSession())?.data.session?.access_token;
      const res = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ images: await Promise.all(files.map((f) => compress(f, files.length > 2 ? 1300 : 1700))), provider }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setExam(d.exam); setCurrent({ name: '' });
    } catch (e) { setError(e instanceof Error ? e.message : 'فشل الاستخراج'); }
    setBusy(false);
  }

  return (
    <main className="app">
      <aside className="side">
        <h1>منشئ الاختبارات</h1>
        <Library auth={auth} exam={exam} setExam={setExam} current={current} setCurrent={setCurrent} />
        <div className="card">
          <div className="row">
            <select value={provider} onChange={(e) => setProvider(e.target.value)} disabled={!providers.length}>
              {providers.length ? providers.map((p) => <option key={p} value={p}>{LABELS[p]}</option>) : <option>لا يوجد نموذج مفعّل</option>}
            </select>
            <button className="primary" disabled={busy || !provider || needLogin} onClick={() => file.current?.click()}>{busy ? 'جارٍ التحليل…' : 'رفع صورة أو عدة صور'}</button>
          </div>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []).slice(0, 8); e.target.value = ''; if (f.length) upload(f); }} />
          {needLogin && <small className="hint">سجّل الدخول (أعلاه) لاستخدام الاستخراج بالذكاء الاصطناعي.</small>}
          {error && <p className="err">{error}</p>}
        </div>
        <ExamEditor exam={exam} onChange={setExam} />
      </aside>
      <section className="preview">
        <div className="bar fbar">
          <select aria-label="نوع الخط" value={exam.fontFamily} onChange={(e) => setExam({ ...exam, fontFamily: e.target.value })}>
            {FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          <button aria-label="تصغير الخط" onClick={() => setExam({ ...exam, fontSize: Math.max(10, exam.fontSize - 1) })}>A−</button>
          <span className="fsz">{exam.fontSize}pt</span>
          <button aria-label="تكبير الخط" onClick={() => setExam({ ...exam, fontSize: Math.min(24, exam.fontSize + 1) })}>A+</button>
          <button className="primary" style={{ marginInlineStart: 'auto' }} onClick={() => window.print()}>طباعة / حفظ PDF</button>
        </div>
        <Canvas exam={exam} setExam={setExam} />
      </section>
    </main>
  );
}
