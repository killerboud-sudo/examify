'use client';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { deleteExam, loadExam, type ExamRow } from '@/lib/exams';
import type { Exam } from '@/lib/schema';
import { ExamPreview } from '../ExamPreview';
import { paginate, type Slice } from '@/lib/paginate';
import { bookLook } from './util';
import { ConfirmDialog } from '../ConfirmDialog';

const PW = 794, PH = 1123;              // an A4 page in CSS px
const MT = 34, MB = 46;                  // book margins above / below the text
const H = PH - MT - MB;                  // text height available on one book page
const hv = (e: Exam, k: string) => e.header.find((i) => i.key === k)?.value.trim() ?? '';

/** One page of the book: a slice of the exam that starts and ends on element boundaries, inside paper margins. */
function Face({ exam, sl, n, total, s }: { exam: Exam; sl: Slice; n: number; total: number; s: number }) {
  return (
    <div className="pf"><div className="pclip" style={{ transform: `scale(${s})` }}>
      <div className="pcut" style={{ top: MT, height: sl.h }}><div style={{ transform: `translateY(${-sl.y0}px)` }}><ExamPreview exam={exam} /></div></div>
      <div className="pnum" style={{ top: PH - MB + 14 }}>{n} / {total}</div>
    </div></div>
  );
}

/** Opens as a closed book (cover) and turns leaf by leaf, Arabic style: cover hinged on the right, pages turn left -> right. */
export function BookReader({ row, onClose, onDeleted }: { row: ExamRow; onClose: () => void; onDeleted: () => void }) {
  const [exam, setExam] = useState<Exam | null>(null);
  const [error, setError] = useState('');
  const [slices, setSlices] = useState<Slice[]>([{ y0: 0, h: H }]);
  const pages = slices.length;
  const [f, setF] = useState(0);                       // number of leaves already turned
  const [pw, setPw] = useState(380);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const measure = useRef<HTMLDivElement>(null);
  const color = bookLook(row.id).color;

  useEffect(() => { loadExam(row.id).then((x) => setExam(x.exam)).catch((e) => setError(e instanceof Error ? e.message : 'تعذّر فتح الاختبار')); }, [row.id]);
  useEffect(() => {
    const size = () => setPw(Math.max(160, Math.min(420, (innerWidth - 60) / 2, (innerHeight - 190) / 1.4142)));
    size(); addEventListener('resize', size); return () => removeEventListener('resize', size);
  }, []);
  useLayoutEffect(() => {
    const el = measure.current; if (!el || !exam) return;
    let raf = 0;
    const calc = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const pg = el.querySelector<HTMLElement>('.page'); if (pg) setSlices(paginate(pg, H)); }); };
    calc(); const ro = new ResizeObserver(calc); ro.observe(el);
    document.fonts?.ready.then(calc);                 // fonts change line heights: measure again once they are loaded
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [exam]);

  const leaves = 1 + Math.ceil(pages / 2);             // leaf 0 = cover, leaf j>=1 = pages 2j-2 (front) and 2j-1 (back)
  const next = () => setF((v) => Math.min(leaves, v + 1)), prev = () => setF((v) => Math.max(0, v - 1));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (confirmDel) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') next();
      if (e.key === 'ArrowRight') prev();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const s = pw / PW;
  const shift = f === 0 ? pw / 2 : f === leaves ? -pw / 2 : 0;   // keep a closed / finished book centered
  const label = useMemo(() => {
    if (f === 0) return 'الغلاف';
    if (f === 1) return `صفحة 1 من ${pages}`;
    const a = 2 * f - 2, b = 2 * f - 1;                           // 1-based numbers of the visible pair
    return b > pages ? `صفحة ${a} من ${pages}` : `الصفحتان ${a}–${b} من ${pages}`;
  }, [f, pages]);

  return (
    <div className="reader" role="dialog" aria-modal="true" aria-label={row.name} style={{ ['--pw' as string]: `${pw}px`, ['--c' as string]: color }}>
      <div className="r-top">
        <h2>{row.name}</h2>
        <Link href={`/?id=${row.id}`} className="go">فتح في المحرر</Link>
        <button className="del" onClick={() => setConfirmDel(true)}>حذف</button>
        <button onClick={onClose}>إغلاق ✕</button>
      </div>
      {error && <p className="err">{error}</p>}
      {!exam && !error && <p className="lib-note">جارٍ فتح الكتاب…</p>}
      {exam && (<>
        <div className="r-measure" ref={measure}><ExamPreview exam={exam} /></div>
        <div className="r-stage">
          <div className="r-shift" style={{ transform: `translateX(${shift}px)` }}>
            <div className="r-book">
              <div className="r-mirror">
                {Array.from({ length: leaves }, (_, j) => {
                  const fl = j < f;
                  const front = j === 0
                    ? <div className="cover"><h3>{exam.title || row.name}</h3><div className="rule" /><small>{hv(exam, 'level') || row.level}</small><small>{hv(exam, 'year') || row.school_year}</small></div>
                    : <Face exam={exam} sl={slices[2 * j - 2]} n={2 * j - 1} total={pages} s={s} />;
                  const back = j === 0
                    ? <div className="inside"><h4>{row.name}</h4><p><b>المستوى:</b> {hv(exam, 'level') || '—'}</p><p><b>العام الدراسي:</b> {hv(exam, 'year') || '—'}</p><p><b>عدد الصفحات:</b> {pages}</p><p><b>آخر تعديل:</b> {new Date(row.updated_at).toLocaleDateString('ar-DZ')}</p><p>اضغط على الصفحة أو الأسهم لتقليبها.</p></div>
                    : 2 * j - 1 < pages ? <Face exam={exam} sl={slices[2 * j - 1]} n={2 * j} total={pages} s={s} /> : <div className="inside" />;
                  return (
                    <div key={j} className={`leaf ${fl ? 'fl' : ''}`} style={{ zIndex: fl ? j : leaves - j }}>
                      <div className="lf front">{front}<i className="sh" /></div>
                      <div className="lf back">{back}<i className="sh" /></div>
                    </div>);
                })}
              </div>
              <div className="r-shadow" />
              <button className="r-zone next" aria-label="الصفحة التالية" onClick={next} disabled={f >= leaves} />
              <button className="r-zone prev" aria-label="الصفحة السابقة" onClick={prev} disabled={f <= 0} />
            </div>
          </div>
        </div>
        <div className="r-bar">
          <button aria-label="التالي" onClick={next} disabled={f >= leaves}>‹</button>
          <span>{label}</span>
          <button aria-label="السابق" onClick={prev} disabled={f <= 0}>›</button>
        </div>
      </>)}
      <ConfirmDialog
        open={confirmDel}
        title="حذف الاختبار"
        message={`هل تريد حذف «${row.name}» نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف"
        danger
        dark
        busy={deleting}
        onCancel={() => setConfirmDel(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await deleteExam(row.id);
            setConfirmDel(false);
            onDeleted();
          } catch (e) {
            setConfirmDel(false);
            setError(e instanceof Error ? e.message : 'تعذّر الحذف');
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
