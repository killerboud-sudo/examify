'use client';
import { useState } from 'react';
import type { Exam } from '@/lib/schema';
import type { FieldKey } from './ExamPreview';
import { ConfirmDialog } from './ConfirmDialog';

const move = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; };
const FIELDS: [FieldKey, string][] = [
  ['title', 'العنوان'],
  ['subtitle', 'العنوان الفرعي'],
  ['footerRight', 'التذييل (يمين)'],
  ['footerLeft', 'التذييل (يسار)'],
  ['republic', 'الجمهورية (أسود عصري)'],
  ['ministry', 'الوزارة (أسود عصري)'],
];
const scrollTo = (key: string) => document.querySelector(`[data-tgt="${key}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

/** Side panel = sketch cards for title/footer visibility & exercise structure. Header chips live in the secondary toolbar. */
export function ExamEditor({ exam, onChange }: { exam: Exam; onChange: (e: Exam) => void }) {
  const [delIdx, setDelIdx] = useState<number | null>(null);
  const setField = (f: FieldKey, show: boolean) =>
    onChange({ ...exam, hidden: show ? exam.hidden.filter((x) => x !== f) : [...exam.hidden, f] });

  const delSection = delIdx !== null ? exam.sections[delIdx] : undefined;

  return (
    <>
      <section className="side-card sketch-border">
        <div className="side-title">العنوان والتذييل</div>
        <div className="check-grid">
          {FIELDS.filter(([f]) => (f !== 'republic' && f !== 'ministry') || exam.templateId === 'black').map(([f, l]) => (
            <label className="check-item" key={f}>
              <input
                type="checkbox"
                checked={!exam.hidden.includes(f)}
                onChange={(e) => setField(f, e.target.checked)}
              />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="side-card sketch-border">
        <div className="side-title">التمارين</div>
        <div className="ex-list">
          {exam.sections.length === 0 ? (
            <p className="side-desc" style={{ marginBottom: 0 }}>لا توجد تمارين بعد. ارفع صورة أو أضف تمرينًا جديدًا.</p>
          ) : (
            exam.sections.map((s, i) => (
              <div className="ex-row" key={s.id}>
                <button
                  type="button"
                  className="ex-row-title"
                  onClick={() => scrollTo(`s-${i}`)}
                >
                  {s.title || `تمرين ${i + 1}`}
                </button>
                <div className="ex-controls">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="أعلى"
                    title="أعلى"
                    onClick={() => onChange({ ...exam, sections: move(exam.sections, i, -1) })}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="أسفل"
                    title="أسفل"
                    onClick={() => onChange({ ...exam, sections: move(exam.sections, i, 1) })}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-btn del"
                    aria-label="حذف"
                    title="حذف"
                    onClick={() => setDelIdx(i)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <button
          type="button"
          className="btn-upload"
          onClick={() =>
            onChange({
              ...exam,
              sections: [
                ...exam.sections,
                { id: crypto.randomUUID(), title: 'تمرين جديد', points: 0, breakAfter: false, blocks: [] },
              ],
            })
          }
        >
          + إضافة تمرين
        </button>
      </section>

      <ConfirmDialog
        open={delIdx !== null}
        title="حذف التمرين"
        message={`هل تريد حذف «${delSection?.title || 'هذا التمرين'}»؟`}
        confirmLabel="حذف"
        danger
        onCancel={() => setDelIdx(null)}
        onConfirm={() => {
          if (delIdx !== null) {
            onChange({ ...exam, sections: exam.sections.filter((_, k) => k !== delIdx) });
          }
          setDelIdx(null);
        }}
      />
    </>
  );
}
