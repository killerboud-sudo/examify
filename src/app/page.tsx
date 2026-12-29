'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { emptyExam, type Exam } from '@/lib/schema';
import { ExamEditor } from '@/components/ExamEditor';
import { Canvas } from '@/components/Canvas';
import { LoginForm } from '@/components/LoginForm';
import { DiagramModal } from '@/components/DiagramModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { FONTS } from '@/lib/fonts';
import { TEMPLATES } from '@/lib/templates';
import { useAuth } from '@/lib/useAuth';
import { useExamStorage } from '@/lib/useExamStorage';
import { supabase } from '@/lib/supabase';

const LABELS: Record<string, string> = {
  claude: 'Claude',
  gemini: 'gemini-3.5-flash-lite',
  'gemini-3.8-flash': 'gemini-3.8-flash',
  'gemini-helium': 'gemini-helium',
  openai: 'ChatGPT',
};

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
  const [diagOpen, setDiagOpen] = useState(false);
  const [lastPhoto, setLastPhoto] = useState<string | null>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const auth = useAuth();
  const st = useExamStorage(auth, exam, setExam);
  const file = useRef<HTMLInputElement>(null);
  const needLogin = auth.enabled && !auth.session;   // AI extraction costs money: signed-in users only
  const heliumEnabled = providers.includes('gemini-helium');

  useEffect(() => {
    fetch('/api/extract')
      .then((r) => r.json())
      .then((d) => {
        setProviders(d.providers ?? []);
        setProvider(d.providers?.[0] ?? '');
      })
      .catch(() => {});
  }, []);

  // opened from the exam bank: /?id=<uuid>
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !auth.ready || !auth.session) return;
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return;
    opened.current = true; st.openById(id); window.history.replaceState(null, '', '/');
  }, [auth.ready, auth.session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(files: File[]) {
    setBusy(true); setError('');
    try {
      const imgs = await Promise.all(files.map((f) => compress(f, files.length > 2 ? 1300 : 1700)));
      if (imgs[0]) setLastPhoto(imgs[0]);
      const token = (await supabase()?.auth.getSession())?.data.session?.access_token;
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ images: imgs, provider }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setExam(d.exam); st.detach();
    } catch (e) { setError(e instanceof Error ? e.message : 'فشل الاستخراج'); }
    setBusy(false);
  }

  function insertDiagram(
    src: string,
    opts: { sectionId: string; position: number; width: number; align: 'left' | 'center' | 'right'; wrap: boolean; title: string }
  ) {
    const block = { type: 'image' as const, src, width: opts.width, align: opts.align, wrap: opts.wrap };
    setExam((prev) => {
      if (opts.sectionId === '__new__') {
        return {
          ...prev,
          sections: [
            ...prev.sections,
            { id: crypto.randomUUID(), title: opts.title || 'تمرين هندسي', points: 0, breakAfter: false, blocks: [block] },
          ],
        };
      }
      return {
        ...prev,
        sections: prev.sections.map((s) => {
          if (s.id !== opts.sectionId) return s;
          const idx = Math.max(0, Math.min(opts.position, s.blocks.length));
          return { ...s, blocks: [...s.blocks.slice(0, idx), block, ...s.blocks.slice(idx)] };
        }),
      };
    });
  }

  const toggleHeader = (id: string) =>
    setExam({
      ...exam,
      header: exam.header.map((i) => (i.id === id ? { ...i, visible: !i.visible } : i)),
    });

  const activeBadge = provider.startsWith('gemini') ? 'Gemini' : (LABELS[provider] ?? 'AI');
  const titleVal = auth.session ? st.current.name : exam.title;

  return (
    <div className="sketch-app">
      {/* ================= TOP HEADER ================= */}
      <header className="top-header">
        <div className="header-group">
          <div className="brand">منشئ الاختبارات</div>
          <Link href="/" className="sketch-pill navy header-btn">المحرر</Link>
          <Link href="/bank" className="sketch-pill header-btn">بنك الاختبارات</Link>
        </div>

        <div className="header-group">
          <input
            type="text"
            className="doc-title-input"
            aria-label="اسم الاختبار"
            value={titleVal}
            placeholder={exam.title || 'اسم الاختبار'}
            onChange={(e) => {
              const v = e.target.value;
              if (auth.session) st.setCurrent({ ...st.current, name: v });
              else setExam({ ...exam, title: v });
            }}
          />
          <button type="button" className="btn-new" onClick={() => setConfirmNew(true)}>
            + جديد
          </button>
        </div>

        <div className="header-group">
          {auth.enabled && st.status && <small className="save-stat">{st.status}</small>}
          {auth.enabled && st.current.id && (
            <button
              type="button"
              className="sketch-pill header-btn"
              disabled={!auth.session}
              onClick={() => st.save(true)}
            >
              حفظ كنسخة
            </button>
          )}
          {auth.enabled && (
            <button
              type="button"
              className="sketch-pill header-btn"
              disabled={!auth.session}
              title={auth.session ? '' : 'سجّل الدخول للحفظ'}
              onClick={() => st.save()}
            >
              حفظ
            </button>
          )}
          <PWAInstallButton />
          <button type="button" className="sketch-pill navy header-btn" onClick={() => window.print()}>
            طباعة / حفظ PDF
          </button>
          {auth.enabled && auth.session && (
            <button
              type="button"
              className="sketch-pill header-btn"
              title={auth.session.user.email}
              onClick={() => setConfirmOut(true)}
            >
              خروج
            </button>
          )}
        </div>
      </header>

      {/* ================= SECONDARY TOOLBAR ================= */}
      <div className="sub-toolbar">
        <div className="tool-inline">
          <select
            className="font-select"
            aria-label="نوع الخط"
            value={exam.fontFamily}
            onChange={(e) => setExam({ ...exam, fontFamily: e.target.value })}
          >
            {FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
          <button
            type="button"
            className="tag-chip"
            aria-label="تكبير الخط"
            onClick={() => setExam({ ...exam, fontSize: Math.min(24, exam.fontSize + 1) })}
          >
            +A
          </button>
          <span className="font-size-lbl">{exam.fontSize}pt</span>
          <button
            type="button"
            className="tag-chip"
            aria-label="تصغير الخط"
            onClick={() => setExam({ ...exam, fontSize: Math.max(10, exam.fontSize - 1) })}
          >
            -A
          </button>
          <span className="tb-sep">|</span>
          <label className="tb-label">القالب:</label>
          <select
            className="template-select"
            aria-label="القالب"
            value={exam.templateId}
            onChange={(e) => {
              const nextId = e.target.value;
              const tpl = TEMPLATES.find((t) => t.id === nextId);
              const auto = tpl?.autoHeader;
              if (!auto?.length) {
                setExam({ ...exam, templateId: nextId });
                return;
              }
              const anyStudentShown = exam.header.some(
                (h) => (h.key === 'studentName' || h.key === 'group' || h.key === 'regNumber' || h.key === 'grade' || h.key === 'remark') && h.visible
              );
              setExam({
                ...exam,
                templateId: nextId,
                header: anyStudentShown
                  ? exam.header
                  : exam.header.map((h) => (auto.includes(h.key) ? { ...h, visible: true } : h)),
              });
            }}
          >
            {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>

        <div className="tool-inline">
          <strong className="tb-label">الترويسة:</strong>
          {exam.header.map((i) => (
            <span key={i.id} className="chip-wrap">
              <button
                type="button"
                className={`tag-chip ${i.visible ? 'active' : ''}`}
                onClick={() => toggleHeader(i.id)}
              >
                {i.label}{i.visible ? ' ✓' : ''}
              </button>
              {i.key === 'custom' && (
                <button
                  type="button"
                  className="chip-del"
                  aria-label="حذف"
                  title="حذف العنصر"
                  onClick={() => setExam({ ...exam, header: exam.header.filter((x) => x.id !== i.id) })}
                >
                  ×
                </button>
              )}
            </span>
          ))}
          <button
            type="button"
            className="tag-chip dashed"
            onClick={() =>
              setExam({
                ...exam,
                header: [...exam.header, { id: crypto.randomUUID(), key: 'custom', label: 'عنصر جديد', value: '', visible: true }],
              })
            }
          >
            + عنصر مخصص
          </button>
        </div>
      </div>

      {/* ================= MAIN WORKSPACE ================= */}
      <div className="main-grid">
        {/* Right Sidebar */}
        <aside className="sidebar">
          {auth.enabled && auth.ready && !auth.session && (
            <section className="side-card sketch-border auth-sketch">
              <LoginForm />
            </section>
          )}

          {auth.enabled && auth.session && (
            <div className="account-strip sketch-border">
              <small dir="ltr">{auth.session.user.email}</small>
            </div>
          )}

          {/* AI Extraction Card */}
          <section className="side-card sketch-border">
            <div className="side-card-header">
              <span className="side-title">استخراج من صورة</span>
              {providers.length > 0 && <span className="gemini-badge">{activeBadge}</span>}
            </div>
            <p className="side-desc">ارفع صورة اختبار مكتوب بخط اليد أو مطبوع ليتم تحويله فورًا إلى وثيقة قابلة للتعديل.</p>

            <div className="side-controls">
              <select
                className="sketch-select"
                aria-label="نموذج الذكاء الاصطناعي"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                disabled={!providers.length}
              >
                {providers.length ? providers.map((p) => (
                  <option key={p} value={p}>{LABELS[p] ?? p}</option>
                )) : <option>لا يوجد نموذج مفعّل</option>}
              </select>

              <button
                type="button"
                className="btn-upload"
                disabled={busy || !provider || needLogin}
                onClick={() => file.current?.click()}
              >
                {busy ? 'جارٍ التحليل…' : 'رفع صورة أو عدة صور'}
              </button>

              <button
                type="button"
                className="btn-outline-sketch"
                disabled={!heliumEnabled || needLogin}
                title={!heliumEnabled ? 'نموذج gemini-helium غير مفعّل' : ''}
                onClick={() => setDiagOpen(true)}
              >
                كشف الأشكال والرسوم (SVG)
              </button>
            </div>

            <input
              ref={file}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                const f = Array.from(e.target.files ?? []).slice(0, 8);
                e.target.value = '';
                if (f.length) upload(f);
              }}
            />
            {!auth.enabled && <p className="side-hint">قاعدة البيانات غير مفعّلة (أضف متغيرات Supabase).</p>}
            {needLogin && <p className="side-hint">سجّل الدخول (أعلاه) لاستخدام الاستخراج بالذكاء الاصطناعي.</p>}
            {error && <p className="err side-err">{error}</p>}
          </section>

          <ExamEditor exam={exam} onChange={setExam} />
        </aside>

        {/* Left Canvas: Exam Sheet */}
        <section className="exam-canvas-wrap">
          <Canvas exam={exam} setExam={setExam} />
        </section>
      </div>

      <DiagramModal
        open={diagOpen}
        initialImage={lastPhoto}
        exam={exam}
        onInsert={insertDiagram}
        onClose={() => setDiagOpen(false)}
      />

      <ConfirmDialog
        open={confirmNew}
        title="اختبار جديد"
        message="هل تريد البدء باختبار جديد؟ التغييرات غير المحفوظة ستضيع."
        confirmLabel="ابدأ جديدًا"
        danger
        onCancel={() => setConfirmNew(false)}
        onConfirm={() => { setConfirmNew(false); st.reset(); }}
      />

      <ConfirmDialog
        open={confirmOut}
        title="تسجيل الخروج"
        message="هل أنت متأكد من تسجيل الخروج من حسابك؟"
        confirmLabel="تسجيل الخروج"
        danger
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); supabase()!.auth.signOut(); }}
      />
    </div>
  );
}
