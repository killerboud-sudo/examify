'use client';
import type { Exam } from '@/lib/schema';
import { TEMPLATES } from '@/lib/templates';
import type { FieldKey } from './ExamPreview';

const move = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; };
const FIELDS: [FieldKey, string][] = [['title', 'العنوان'], ['subtitle', 'العنوان الفرعي'], ['footerRight', 'التذييل (يمين)'], ['footerLeft', 'التذييل (يسار)'], ['republic', 'الجمهورية (أسود عصري)'], ['ministry', 'الوزارة (أسود عصري)']];
const scrollTo = (key: string) => document.querySelector(`[data-tgt="${key}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

/** Side panel = structure only. All content editing happens on the page itself. */
export function ExamEditor({ exam, onChange }: { exam: Exam; onChange: (e: Exam) => void }) {
  const setHeader = (id: string, patch: Partial<Exam['header'][number]>) => onChange({ ...exam, header: exam.header.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const setField = (f: FieldKey, show: boolean) => onChange({ ...exam, hidden: show ? exam.hidden.filter((x) => x !== f) : [...exam.hidden, f] });
  return (
    <div className="outline">
      <label>القالب
        <select value={exam.templateId} onChange={(e) => onChange({ ...exam, templateId: e.target.value })}>
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>

      <h3>عناصر الترويسة</h3>
      <ul className="checks">
        {exam.header.map((i) => (
          <li key={i.id}><label className="chk"><input type="checkbox" checked={i.visible} onChange={(e) => setHeader(i.id, { visible: e.target.checked })} /> {i.label}</label>
            {i.key === 'custom' && <button className="danger" aria-label="حذف" onClick={() => onChange({ ...exam, header: exam.header.filter((x) => x.id !== i.id) })}>×</button>}</li>))}
      </ul>
      <button onClick={() => onChange({ ...exam, header: [...exam.header, { id: crypto.randomUUID(), key: 'custom', label: 'عنصر جديد', value: '', visible: true }] })}>+ عنصر مخصص</button>

      <h3>العنوان والتذييل</h3>
      <ul className="checks">
        {FIELDS.filter(([f]) => (f !== 'republic' && f !== 'ministry') || exam.templateId === 'black').map(([f, l]) => <li key={f}><label className="chk"><input type="checkbox" checked={!exam.hidden.includes(f)} onChange={(e) => setField(f, e.target.checked)} /> {l}</label></li>)}
      </ul>

      <h3>التمارين</h3>
      <ul className="olist">
        {exam.sections.map((s, i) => (
          <li className="orow" key={s.id}>
            <button className="grow link" onClick={() => scrollTo(`s-${i}`)}>{s.title || 'تمرين'}</button>
            <button aria-label="أعلى" onClick={() => onChange({ ...exam, sections: move(exam.sections, i, -1) })}>↑</button>
            <button aria-label="أسفل" onClick={() => onChange({ ...exam, sections: move(exam.sections, i, 1) })}>↓</button>
            <button className="danger" aria-label="حذف" onClick={() => confirm('حذف هذا التمرين؟') && onChange({ ...exam, sections: exam.sections.filter((_, k) => k !== i) })}>×</button>
          </li>))}
      </ul>
      <button className="primary wide" onClick={() => onChange({ ...exam, sections: [...exam.sections, { id: crypto.randomUUID(), title: 'تمرين جديد', points: 0, breakAfter: false, blocks: [] }] })}>+ إضافة تمرين</button>
    </div>
  );
}
