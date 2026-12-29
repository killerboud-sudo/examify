'use client';
import { useEffect, useRef, useState } from 'react';
import type { Block, Exam } from '@/lib/schema';
import type { BoundingBox, DetectedDiagram } from '@/lib/ai/diagrams';
import { compressImage } from '@/lib/image';
import { downloadSvg, downloadSvgAsPng } from '@/lib/svg';
import { supabase } from '@/lib/supabase';

type DrawnResult = { svg: string; dataUrl: string; cropUrl: string };
type InsertTarget = { sectionId: string; position: number; width: number; align: 'left' | 'center' | 'right'; wrap: boolean };

/** Crop a normalized [0..1000] bounding box from a data URL image with slight margin for cleaner redraw. */
async function cropBox(dataUrl: string, box: BoundingBox, pad = 20): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('تعذّر قراءة الصورة'));
    img.src = dataUrl;
  });
  const x0 = Math.max(0, Math.floor(((box.xmin - pad) / 1000) * img.naturalWidth));
  const y0 = Math.max(0, Math.floor(((box.ymin - pad) / 1000) * img.naturalHeight));
  const x1 = Math.min(img.naturalWidth, Math.ceil(((box.xmax + pad) / 1000) * img.naturalWidth));
  const y1 = Math.min(img.naturalHeight, Math.ceil(((box.ymax + pad) / 1000) * img.naturalHeight));
  const w = Math.max(24, x1 - x0);
  const h = Math.max(24, y1 - y0);
  const c = document.createElement('canvas');
  const scale = Math.min(1.5, 1100 / Math.max(w, h));
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, x0, y0, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

function blockLabel(b: Block, idx: number): string {
  if (b.type === 'text') return `${idx + 1}. نص: ${b.text.slice(0, 26)}${b.text.length > 26 ? '…' : ''}`;
  if (b.type === 'equation') return `${idx + 1}. معادلة`;
  if (b.type === 'table') return `${idx + 1}. جدول`;
  if (b.type === 'figure') return `${idx + 1}. شكل هندسي`;
  if (b.type === 'image') return `${idx + 1}. صورة/رسم`;
  return `${idx + 1}. فاصل صفحة`;
}

export function DiagramModal({
  open,
  initialImage,
  exam,
  onInsert,
  onClose,
}: {
  open: boolean;
  initialImage?: string | null;
  exam: Exam;
  onInsert: (svgDataUrl: string, opts: InsertTarget & { title: string }) => void;
  onClose: () => void;
}) {
  const [image, setImage] = useState<string | null>(initialImage ?? null);
  const [diagrams, setDiagrams] = useState<DetectedDiagram[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [crops, setCrops] = useState<Record<string, string>>({});
  const [drawn, setDrawn] = useState<Record<string, DrawnResult>>({});
  const [detecting, setDetecting] = useState(false);
  const [redrawingId, setRedrawingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Insertion controls
  const [sectionId, setSectionId] = useState<string>(exam.sections[0]?.id ?? '__new__');
  const [position, setPosition] = useState<number>(-1); // -1 = end of section
  const [width, setWidth] = useState<number>(50);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');
  const [wrap, setWrap] = useState<boolean>(false);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (initialImage && !image) setImage(initialImage);
    if (sectionId !== '__new__' && !exam.sections.some((s) => s.id === sectionId)) {
      setSectionId(exam.sections[0]?.id ?? '__new__');
    }
  }, [open, initialImage, image, exam.sections, sectionId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selected = diagrams.find((d) => d.id === selectedId) ?? diagrams[0] ?? null;
  const selectedDrawn = selected ? drawn[selected.id] : undefined;
  const selectedCrop = selected ? crops[selected.id] : undefined;
  const targetSection = exam.sections.find((s) => s.id === sectionId);

  async function authHeaders() {
    const token = (await supabase()?.auth.getSession())?.data.session?.access_token;
    return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  }

  async function pickFile(file: File) {
    setError('');
    setNotice('');
    try {
      const dataUrl = await compressImage(file, 1600);
      setImage(dataUrl);
      setDiagrams([]);
      setSelectedId(null);
      setCrops({});
      setDrawn({});
    } catch {
      setError('تعذّر قراءة الصورة');
    }
  }

  async function runDetect() {
    if (!image) return;
    setDetecting(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/diagrams', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ action: 'detect', image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل كشف الأشكال');
      const list = (data.diagrams ?? []) as DetectedDiagram[];
      setDiagrams(list);
      setDrawn({});
      setSelectedId(list[0]?.id ?? null);

      if (!list.length) {
        setCrops({});
        setNotice('لم يتم العثور على أشكال هندسية أو رسوم في هذه الصورة.');
        return;
      }

      const nextCrops: Record<string, string> = {};
      await Promise.all(list.map(async (d) => {
        try { nextCrops[d.id] = await cropBox(image, d.box); } catch { /* fallback to full image */ }
      }));
      setCrops(nextCrops);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'فشل كشف الأشكال');
    } finally {
      setDetecting(false);
    }
  }

  async function runRedraw(d: DetectedDiagram) {
    if (!image) return;
    setRedrawingId(d.id);
    setError('');
    setNotice('');
    try {
      const cropUrl = crops[d.id] ?? (await cropBox(image, d.box).catch(() => image));
      if (!crops[d.id]) setCrops((prev) => ({ ...prev, [d.id]: cropUrl }));
      const res = await fetch('/api/diagrams', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ action: 'redraw', image: cropUrl, diagram: d }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل إعادة رسم SVG');
      setDrawn((prev) => ({
        ...prev,
        [d.id]: { svg: data.svg, dataUrl: data.dataUrl, cropUrl },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'فشل إعادة رسم SVG');
    } finally {
      setRedrawingId(null);
    }
  }

  async function runRedrawAll() {
    for (const d of diagrams) {
      if (!drawn[d.id]) await runRedraw(d);
    }
  }

  function handleInsert() {
    if (!selected || !selectedDrawn) return;
    const pos = sectionId === '__new__' || position < 0
      ? (targetSection?.blocks.length ?? 0)
      : position;
    onInsert(selectedDrawn.dataUrl, {
      sectionId,
      position: pos,
      width,
      align,
      wrap,
      title: selected.title,
    });
    const dest = sectionId === '__new__' ? 'تمرين جديد' : (targetSection?.title || 'التمرين المحدد');
    setNotice(`تم إدراج «${selected.title}» داخل ${dest} ✓`);
  }

  return (
    <div className="overlay diag-overlay" role="dialog" aria-modal="true" aria-label="كشف وإعادة رسم الأشكال الهندسية" onClick={onClose}>
      <div className="modal diag-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mhead">
          <h3>كشف وإعادة رسم الأشكال والرسوم (gemini-helium)</h3>
          <button type="button" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>

        <div className="diag-toolbar">
          <button type="button" onClick={() => fileRef.current?.click()}>
            {image ? 'تغيير الصورة' : 'رفع صورة اختبار'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) pickFile(f);
            }}
          />
          {initialImage && image !== initialImage && (
            <button type="button" onClick={() => { setImage(initialImage); setDiagrams([]); setCrops({}); setDrawn({}); setSelectedId(null); }}>
              استخدام آخر صورة مرفوعة
            </button>
          )}
          <button type="button" className="primary" disabled={!image || detecting} onClick={runDetect}>
            {detecting ? 'جارٍ الكشف…' : '1. كشف الأشكال والإحداثيات'}
          </button>
          {diagrams.length > 0 && (
            <button type="button" disabled={!!redrawingId} onClick={runRedrawAll}>
              2. إعادة رسم الكل (SVG)
            </button>
          )}
        </div>

        {error && <p className="err">{error}</p>}
        {notice && <p className="diag-ok">{notice}</p>}

        {!image ? (
          <div className="diag-empty">
            <p>ارفع صورة صفحة الاختبار لاكتشاف الأشكال الهندسية والرسوم تلقائيًا، واستخراج إحداثياتها ووصفها البنيوي، ثم إعادة رسمها كـ SVG نظيف وإدراجها في المكان الذي تريده داخل الاختبار.</p>
          </div>
        ) : (
          <div className="diag-grid">
            {/* Left column: Source photo with detected bounding boxes + list */}
            <div className="diag-col">
              <div className="diag-stage">
                <img src={image} alt="صورة الاختبار" />
                {diagrams.map((d, i) => {
                  const active = selected?.id === d.id;
                  const done = !!drawn[d.id];
                  return (
                    <button
                      key={d.id}
                      type="button"
                      className={`diag-box ${active ? 'on' : ''} ${done ? 'done' : ''}`}
                      style={{
                        top: `${d.box.ymin / 10}%`,
                        left: `${d.box.xmin / 10}%`,
                        height: `${Math.max(2, (d.box.ymax - d.box.ymin) / 10)}%`,
                        width: `${Math.max(2, (d.box.xmax - d.box.xmin) / 10)}%`,
                      }}
                      title={d.title}
                      onClick={() => setSelectedId(d.id)}
                    >
                      <span>{i + 1}</span>
                    </button>
                  );
                })}
              </div>

              {diagrams.length > 0 && (
                <ul className="diag-list">
                  {diagrams.map((d, i) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        className={`diag-item ${selected?.id === d.id ? 'on' : ''}`}
                        onClick={() => { setSelectedId(d.id); setNotice(''); }}
                      >
                        <b className="diag-num">{i + 1}</b>
                        <span className="grow">{d.title}</span>
                        <small>{drawn[d.id] ? 'SVG جاهز ✓' : 'بانتظار الرسم'}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right column: Structured extraction details, SVG redraw preview, export & insert */}
            <div className="diag-col">
              {!selected ? (
                <div className="diag-empty">
                  <p>اضغط على <b>«1. كشف الأشكال والإحداثيات»</b> لتحليل الصورة بواسطة <code>gemini-helium</code>.</p>
                </div>
              ) : (
                <>
                  <div className="diag-card">
                    <div className="row">
                      <strong className="grow">{selected.title}</strong>
                      <code className="diag-coords" dir="ltr">
                        [{selected.box.ymin}, {selected.box.xmin}, {selected.box.ymax}, {selected.box.xmax}]
                      </code>
                    </div>
                    <p className="diag-desc">{selected.description}</p>
                    <div className="diag-meta">
                      <span>النقاط: {selected.vertices.length}</span>
                      <span>القطع: {selected.lines.length}</span>
                      <span>الدوائر: {selected.circles.length}</span>
                      <span>الزوايا: {selected.angles.length}</span>
                      <span>التسميات: {selected.labels.length}</span>
                    </div>
                    <details className="diag-details">
                      <summary>عرض الوصف البنيوي الكامل</summary>
                      <pre dir="ltr">{JSON.stringify({
                        box: selected.box,
                        vertices: selected.vertices,
                        lines: selected.lines,
                        circles: selected.circles,
                        angles: selected.angles,
                        labels: selected.labels,
                      }, null, 2)}</pre>
                    </details>
                  </div>

                  <div className="diag-compare">
                    <div className="diag-pane">
                      <small>الأصل المقصوص</small>
                      <div className="diag-preview">
                        {selectedCrop ? <img src={selectedCrop} alt={selected.title} /> : <span>—</span>}
                      </div>
                    </div>
                    <div className="diag-pane">
                      <small>الرسم النظيف (SVG)</small>
                      <div className="diag-preview">
                        {selectedDrawn ? (
                          <img src={selectedDrawn.dataUrl} alt={selected.title} />
                        ) : (
                          <button
                            type="button"
                            className="primary"
                            disabled={redrawingId === selected.id}
                            onClick={() => runRedraw(selected)}
                          >
                            {redrawingId === selected.id ? 'جارٍ الرسم…' : 'إعادة رسم نظيف (SVG)'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {selectedDrawn && (
                    <div className="row">
                      <button type="button" disabled={redrawingId === selected.id} onClick={() => runRedraw(selected)}>
                        {redrawingId === selected.id ? 'جارٍ إعادة الرسم…' : 'إعادة توليد SVG'}
                      </button>
                      <button type="button" onClick={() => downloadSvg(selectedDrawn.svg, selected.title)}>تحميل SVG</button>
                      <button type="button" onClick={() => downloadSvgAsPng(selectedDrawn.svg, selected.title).catch((e) => setError(e instanceof Error ? e.message : 'تعذّر تصدير PNG'))}>
                        تحميل PNG
                      </button>
                    </div>
                  )}

                  <div className="diag-card diag-insert">
                    <strong>3. مكان الإدراج في الاختبار</strong>
                    <div className="grid2">
                      <label>
                        التمرين
                        <select
                          value={sectionId}
                          onChange={(e) => { setSectionId(e.target.value); setPosition(-1); }}
                        >
                          {exam.sections.map((s, i) => (
                            <option key={s.id} value={s.id}>{s.title || `تمرين ${i + 1}`}</option>
                          ))}
                          <option value="__new__">+ إنشاء تمرين جديد</option>
                        </select>
                      </label>
                      <label>
                        الموضع
                        <select
                          value={position}
                          disabled={sectionId === '__new__'}
                          onChange={(e) => setPosition(Number(e.target.value))}
                        >
                          <option value={-1}>نهاية التمرين</option>
                          <option value={0}>بداية التمرين</option>
                          {(targetSection?.blocks ?? []).map((b, bi) => (
                            <option key={bi} value={bi + 1}>بعد: {blockLabel(b, bi)}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="row">
                      <label className="grow diag-w">
                        العرض: {width}%
                        <input type="range" min={25} max={100} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
                      </label>
                      <select aria-label="المحاذاة" value={align} style={{ width: 'auto' }} onChange={(e) => setAlign(e.target.value as 'left' | 'center' | 'right')}>
                        <option value="right">يمين</option>
                        <option value="center">وسط</option>
                        <option value="left">يسار</option>
                      </select>
                      <label className="chk"><input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} /> التفاف النص</label>
                    </div>
                    <button
                      type="button"
                      className="primary wide"
                      disabled={!selectedDrawn}
                      onClick={handleInsert}
                    >
                      {selectedDrawn ? 'إدراج الشكل في الاختبار' : 'أعد رسم الشكل أولًا لتتمكن من إدراجه'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
