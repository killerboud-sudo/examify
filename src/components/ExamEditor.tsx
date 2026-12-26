'use client';
import { useRef, useState } from 'react';
import type { Exam, Block, Section } from '@/lib/schema';
import { FIGURES } from '@/lib/figures/registry';
import { TEMPLATES } from '@/lib/templates';
import { compressImage } from '@/lib/image';
import * as T from '@/lib/table';
import { MathModal, type MathMode } from './MathModal';

export type Selection = null | 'header' | { section: string };
type Props = { exam: Exam; onChange: (e: Exam) => void; sel: Selection; setSel: (s: Selection) => void };
const move = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; };

/** Panel = outline (short list, one "edit" button per item) OR the form of the one selected item. No previews here: the page on the left is the preview. */
export function ExamEditor({ exam, onChange, sel, setSel }: Props) {
  if (sel === 'header') return <HeaderForm exam={exam} onChange={onChange} back={() => setSel(null)} />;
  if (sel) {
    const si = exam.sections.findIndex((s) => s.id === sel.section);
    if (si >= 0) return <SectionForm section={exam.sections[si]} onChange={(s) => onChange({ ...exam, sections: exam.sections.map((x, i) => (i === si ? s : x)) })} back={() => setSel(null)} />;
  }
  return (
    <ul className="outline">
      <li><label>القالب
        <select value={exam.templateId} onChange={(e) => onChange({ ...exam, templateId: e.target.value })}>
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select></label></li>
      <li className="orow"><span className="grow">الترويسة والعنوان</span><button onClick={() => setSel('header')}>تعديل</button></li>
      {exam.sections.map((s, i) => (
        <li className="orow" key={s.id}>
          <span className="grow">{s.title || 'تمرين بلا عنوان'}</span>
          <button aria-label="أعلى" onClick={() => onChange({ ...exam, sections: move(exam.sections, i, -1) })}>↑</button>
          <button aria-label="أسفل" onClick={() => onChange({ ...exam, sections: move(exam.sections, i, 1) })}>↓</button>
          <button onClick={() => setSel({ section: s.id })}>تعديل</button>
          <button className="danger" aria-label="حذف" onClick={() => confirm('حذف هذا التمرين؟') && onChange({ ...exam, sections: exam.sections.filter((_, k) => k !== i) })}>×</button>
        </li>))}
      <li><button className="primary wide" onClick={() => { const id = crypto.randomUUID(); onChange({ ...exam, sections: [...exam.sections, { id, title: 'تمرين جديد', points: 0, breakAfter: false, blocks: [] }] }); setSel({ section: id }); }}>+ إضافة تمرين</button></li>
    </ul>
  );
}

const Back = ({ back, title }: { back: () => void; title: string }) => <div className="ehead"><button onClick={back}>→ رجوع</button><h2>{title}</h2></div>;

function HeaderForm({ exam, onChange, back }: { exam: Exam; onChange: (e: Exam) => void; back: () => void }) {
  const set = (id: string, patch: Partial<Exam['header'][number]>) => onChange({ ...exam, header: exam.header.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  return (
    <div className="editor">
      <Back back={back} title="الترويسة والعنوان" />
      <label>العنوان<input value={exam.title} onChange={(e) => onChange({ ...exam, title: e.target.value })} /></label>
      <label>العنوان الفرعي<input value={exam.subtitle} onChange={(e) => onChange({ ...exam, subtitle: e.target.value })} /></label>
      {exam.header.map((i) => (
        <div className="blk" key={i.id}>
          <div className="row">
            <label className="chk grow"><input type="checkbox" checked={i.visible} onChange={(e) => set(i.id, { visible: e.target.checked })} /> ظاهر</label>
            <button className="danger" aria-label="حذف" onClick={() => onChange({ ...exam, header: exam.header.filter((x) => x.id !== i.id) })}>×</button>
          </div>
          <input aria-label="العنوان" value={i.label} onChange={(e) => set(i.id, { label: e.target.value })} />
          {i.key !== 'calculator' && <input aria-label="القيمة" value={i.value} onChange={(e) => set(i.id, { value: e.target.value })} />}
        </div>))}
      <button onClick={() => onChange({ ...exam, header: [...exam.header, { id: crypto.randomUUID(), key: 'custom', label: 'عنصر', value: '', visible: true }] })}>+ عنصر مخصص</button>
      <label>التذييل (يمين)<input value={exam.footerRight} onChange={(e) => onChange({ ...exam, footerRight: e.target.value })} /></label>
      <label>التذييل (يسار)<input value={exam.footerLeft} onChange={(e) => onChange({ ...exam, footerLeft: e.target.value })} /></label>
    </div>
  );
}

type Target = { kind: 'new' } | { kind: 'edit'; bi: number } | { kind: 'insert'; bi: number };
const LABEL = { text: 'نص', equation: 'معادلة', figure: 'شكل', image: 'صورة', table: 'جدول', pagebreak: 'فاصل صفحة' } as const;

function SectionForm({ section: s, onChange, back }: { section: Section; onChange: (s: Section) => void; back: () => void }) {
  const [target, setTarget] = useState<Target | null>(null);
  const carets = useRef<Record<number, number>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const setBlock = (bi: number, b: Block) => onChange({ ...s, blocks: s.blocks.map((x, i) => (i === bi ? b : x)) });
  const add = (b: Block) => onChange({ ...s, blocks: [...s.blocks, b] });

  function submit(latex: string, mode: MathMode) {
    const t = target!; setTarget(null);
    if (t.kind === 'new') return add({ type: 'equation', latex });
    const b = s.blocks[t.bi];
    if (t.kind === 'edit' && b.type === 'equation') return setBlock(t.bi, { ...b, latex });
    if (t.kind === 'insert' && b.type === 'text') {
      if (mode === 'display') { const blocks = [...s.blocks]; blocks.splice(t.bi + 1, 0, { type: 'equation', latex }); return onChange({ ...s, blocks }); }
      const at = carets.current[t.bi] ?? b.text.length;
      setBlock(t.bi, { ...b, text: b.text.slice(0, at) + `$${latex}$` + b.text.slice(at) });
    }
  }
  const cur = target?.kind === 'edit' ? s.blocks[target.bi] : null;

  return (
    <div className="editor">
      <Back back={back} title="تعديل التمرين" />
      <label>عنوان التمرين<input value={s.title} onChange={(e) => onChange({ ...s, title: e.target.value })} /></label>
      <div className="row">
        <label className="grow">النقاط<input type="number" min={0} step={0.5} value={s.points} onChange={(e) => onChange({ ...s, points: Number(e.target.value) })} /></label>
        <label className="chk"><input type="checkbox" checked={s.breakAfter} onChange={(e) => onChange({ ...s, breakAfter: e.target.checked })} /> فاصل صفحة بعد هذا التمرين</label>
      </div>
      {s.blocks.map((b, bi) => (
        <div className="blk" key={bi}>
          <div className="row">
            <span className="tag">{LABEL[b.type]}</span>
            <button aria-label="أعلى" onClick={() => onChange({ ...s, blocks: move(s.blocks, bi, -1) })}>↑</button>
            <button aria-label="أسفل" onClick={() => onChange({ ...s, blocks: move(s.blocks, bi, 1) })}>↓</button>
            <button className="danger" aria-label="حذف" onClick={() => onChange({ ...s, blocks: s.blocks.filter((_, i) => i !== bi) })}>×</button>
          </div>
          {b.type === 'text' && (<>
            <textarea rows={2} value={b.text} onChange={(e) => setBlock(bi, { ...b, text: e.target.value })}
              onSelect={(e) => (carets.current[bi] = e.currentTarget.selectionStart)} onBlur={(e) => (carets.current[bi] = e.currentTarget.selectionStart)} />
            <div className="row"><label className="chk"><input type="checkbox" checked={b.bold} onChange={(e) => setBlock(bi, { ...b, bold: e.target.checked })} /> غليظ</label>
              <button onClick={() => setTarget({ kind: 'insert', bi })}>∑ إدراج معادلة</button></div></>)}
          {b.type === 'equation' && (<>
            <code className="eqcode" dir="ltr">{b.latex || '—'}</code>
            <button onClick={() => setTarget({ kind: 'edit', bi })}>تعديل المعادلة</button></>)}
          {b.type === 'figure' && (
            <div className="grid2" dir="ltr">
              {(['vertexTop', 'vertexRight', 'vertexBase', 'heightLabel', 'baseLabel'] as const).map((k) => (
                <label key={k}>{k}<input value={b[k]} onChange={(e) => setBlock(bi, { ...b, [k]: e.target.value })} /></label>))}
            </div>)}
          {b.type === 'image' && (
            <>
              <label>العرض ({b.width}%)<input type="range" min={10} max={100} value={b.width} onChange={(e) => setBlock(bi, { ...b, width: Number(e.target.value) })} /></label>
              <div className="row">
                <select value={b.align} onChange={(e) => setBlock(bi, { ...b, align: e.target.value as 'left' | 'center' | 'right' })}>
                  <option value="left">يسار التمرين</option><option value="center">وسط</option><option value="right">يمين التمرين</option></select>
                <label className="chk"><input type="checkbox" checked={b.wrap} onChange={(e) => setBlock(bi, { ...b, wrap: e.target.checked })} /> التفاف النص حول الصورة</label>
              </div>
            </>)}
          {b.type === 'table' && <TableEditor b={b} onChange={(nb) => setBlock(bi, nb)} />}
        </div>))}
      <div className="row">
        <button onClick={() => add({ type: 'text', text: '', bold: true })}>+ نص</button>
        <button onClick={() => setTarget({ kind: 'new' })}>+ معادلة</button>
        <button onClick={() => fileRef.current?.click()}>+ صورة</button>
        <button onClick={() => add({ type: 'table', rows: T.newTable(), widths: [], bordered: true })}>+ جدول</button>
        <button onClick={() => add({ type: 'pagebreak' })}>+ فاصل صفحة</button>
        {Object.entries(FIGURES).map(([k, f]) => <button key={k} onClick={() => add({ type: 'figure', ...f.defaults })}>+ {f.label}</button>)}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (f) add({ type: 'image', src: await compressImage(f), width: 35, align: 'left', wrap: true });
      }} />
      <MathModal open={!!target} initial={cur?.type === 'equation' ? cur.latex : ''} allowModeToggle={target?.kind === 'insert'} onSubmit={submit} onClose={() => setTarget(null)} />
    </div>
  );
}

type TB = Extract<Block, { type: 'table' }>;
function TableEditor({ b, onChange }: { b: TB; onChange: (b: TB) => void }) {
  const [sel, setSel] = useState<[number, number]>([0, 0]);
  const L = T.layout(b.rows);
  const r = Math.min(sel[0], L.height - 1), c = Math.min(sel[1], L.width - 1);
  const rows = (nr: T.Rows, resetW = false) => onChange({ ...b, rows: nr, widths: resetW ? [] : b.widths });
  const w = Array.from({ length: L.width }, (_, i) => b.widths[i] ?? 0);
  return (
    <div className="tedit">
      <div className="row">
        <button onClick={() => rows(T.addRow(b.rows, r))}>+ صف</button>
        <button onClick={() => rows(T.addCol(b.rows, c), true)}>+ عمود</button>
        <button className="danger" onClick={() => rows(T.delRow(b.rows, r))}>حذف الصف</button>
        <button className="danger" onClick={() => rows(T.delCol(b.rows, c), true)}>حذف العمود</button>
      </div>
      <div className="row">
        <button onClick={() => rows(T.mergeRight(b.rows, r, c))}>دمج مع اليسار</button>
        <button onClick={() => rows(T.mergeDown(b.rows, r, c))}>دمج مع الأسفل</button>
        <button onClick={() => rows(T.split(b.rows, r, c))}>تقسيم</button>
        <button onClick={() => rows(T.toggleHeader(b.rows, r, c))}>رأس/عادي</button>
      </div>
      <table className="tgrid"><tbody>
        {Array.from({ length: L.height }, (_, ri) => (
          <tr key={ri}>{L.anchors.filter((a) => a.r === ri).map((a) => (
            <td key={a.c} colSpan={a.cell.colspan} rowSpan={a.cell.rowspan} className={a.r === r && a.c === c ? 'sel' : a.cell.header ? 'hd' : ''}>
              <input dir="auto" value={a.cell.text} onFocus={() => setSel([a.r, a.c])} onChange={(e) => rows(T.setText(b.rows, a.r, a.c, e.target.value))} />
            </td>))}</tr>))}
      </tbody></table>
      <div className="row">
        <label className="chk"><input type="checkbox" checked={b.bordered} onChange={(e) => onChange({ ...b, bordered: e.target.checked })} /> حدود</label>
        <button onClick={() => onChange({ ...b, widths: Array.from({ length: L.width }, () => Math.round(100 / L.width)) })}>أعمدة متساوية</button>
        <button onClick={() => onChange({ ...b, widths: [] })}>عرض تلقائي</button>
      </div>
      {b.widths.length > 0 && <div className="row" aria-label="عرض الأعمدة %">{w.map((v, i) => (
        <input key={i} type="number" min={5} max={95} className="wcol" value={v} onChange={(e) => onChange({ ...b, widths: w.map((x, k) => (k === i ? Number(e.target.value) : x)) })} />))}</div>}
    </div>
  );
}
