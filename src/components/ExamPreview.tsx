import type { CSSProperties, MouseEvent, PointerEvent, ReactNode } from 'react';
import { createElement } from 'react';
import type { Exam, Block, Section, HeaderItem } from '@/lib/schema';
import { renderFigure } from '@/lib/figures/registry';
import { FIG_META, figWidth } from '@/lib/figures/meta';
import { fontStack } from '@/lib/fonts';
import { sty } from '@/lib/style';
import { Equation, RichText } from './Tex';
import { IconCal, IconCalc, IconCap, IconClock, IconMap, IconSchool } from './Icons';

export type FieldKey = 'title' | 'subtitle' | 'footerRight' | 'footerLeft' | 'republic' | 'ministry';
export type Target = { k: 'block'; si: number; bi: number } | { k: 'section'; si: number } | { k: 'hitem'; id: string } | { k: 'field'; f: FieldKey };
export type AddKind = 'text' | 'equation' | 'table' | 'image' | 'figure' | 'pagebreak';
/** Interactive layer. When absent, the preview is a plain page (print / export). */
export type Ctx = {
  sel: string | null;
  open: (t: Target, el: HTMLElement) => void;
  block: (si: number, bi: number, op: 'up' | 'down' | 'dup' | 'del' | 'brk') => void;
  section: (si: number, op: 'up' | 'down' | 'dup' | 'del') => void;
  add: (si: number, at: number, kind: AddKind) => void;
  addSection: () => void;
  drag: (e: PointerEvent<HTMLElement>, si: number, bi: number) => void;
  resize: (e: PointerEvent<HTMLElement>, si: number, bi: number) => void;
};
export const tkey = (t: Target) => t.k === 'block' ? `b-${t.si}-${t.bi}` : t.k === 'section' ? `s-${t.si}` : t.k === 'hitem' ? `h-${t.id}` : `f-${t.f}`;

function Ed({ ctx, tgt, label, tools, inline, className = '', style, onDown, children }: {
  ctx?: Ctx; tgt: Target; label: string; tools?: ReactNode; inline?: boolean; className?: string; style?: CSSProperties; onDown?: (e: PointerEvent<HTMLElement>) => void; children: ReactNode;
}) {
  const tag = inline ? 'span' : 'div';
  if (!ctx) return createElement(tag, { className, style }, children);
  const key = tkey(tgt);
  return createElement(tag, {
    className: `ed ${inline ? 'ed-i' : ''} ${ctx.sel === key ? 'on' : ''} ${className}`, style, 'data-tgt': key,
    onPointerDown: onDown,
    onClick: (e: MouseEvent<HTMLElement>) => { e.stopPropagation(); ctx.open(tgt, e.currentTarget); },
  }, createElement(tag, { className: 'etools', onClick: (e: MouseEvent) => e.stopPropagation() }, createElement('b', { className: 'etag' }, label), tools), children);
}

const BlockTools = ({ ctx, si, bi }: { ctx: Ctx; si: number; bi: number }) => (<>
  <button title="أعلى" onClick={() => ctx.block(si, bi, 'up')}>↑</button><button title="أسفل" onClick={() => ctx.block(si, bi, 'down')}>↓</button>
  <button title="تكرار" onClick={() => ctx.block(si, bi, 'dup')}>⧉</button><button title="فاصل صفحة بعده" onClick={() => ctx.block(si, bi, 'brk')}>⤓</button>
  <button title="حذف" onClick={() => ctx.block(si, bi, 'del')}>×</button></>);
const SecTools = ({ ctx, si }: { ctx: Ctx; si: number }) => (<>
  <button title="أعلى" onClick={() => ctx.section(si, 'up')}>↑</button><button title="أسفل" onClick={() => ctx.section(si, 'down')}>↓</button>
  <button title="تكرار" onClick={() => ctx.section(si, 'dup')}>⧉</button><button title="حذف" onClick={() => ctx.section(si, 'del')}>×</button></>);

const KINDS: [AddKind, string][] = [['text', 'نص'], ['equation', 'معادلة'], ['table', 'جدول'], ['image', 'صورة'], ['figure', 'شكل هندسي'], ['pagebreak', 'فاصل صفحة']];
function AddRow({ ctx, si, at }: { ctx: Ctx; si: number; at: number }) {
  return (
    <div className="addrow"><details className="addmenu"><summary aria-label="إضافة عنصر">+</summary>
      <div>{KINDS.map(([k, l]) => <button key={k} onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; ctx.add(si, at, k); }}>{l}</button>)}</div>
    </details></div>);
}

function Blocks({ blocks, si, off, navy, ctx }: { blocks: Block[]; si: number; off: number; navy: boolean; ctx?: Ctx }) {
  const out: ReactNode[] = []; let stopped = false;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], bi = off + i; const tgt: Target = { k: 'block', si, bi };
    const tools = ctx && <BlockTools ctx={ctx} si={si} bi={bi} />;
    if (ctx) out.push(<AddRow key={`a${bi}`} ctx={ctx} si={si} at={bi} />);
    if (b.type === 'figure') {
      if (FIG_META[b.template]?.wide) { out.push(<Ed key={bi} ctx={ctx} tgt={tgt} label="شكل" tools={tools} className="figwide">{renderFigure(b)}</Ed>); continue; }
      out.push(<div className="figrow" key={bi}>
        <div className="txt"><Blocks blocks={blocks.slice(i + 1)} si={si} off={bi + 1} navy={navy} ctx={ctx} /></div>
        <Ed ctx={ctx} tgt={tgt} label="شكل" tools={tools} className="fig" style={{ width: `${figWidth(b.template)}mm` }}>{renderFigure(b)}</Ed></div>);
      stopped = true; break; // the rest of the exercise sits beside the figure
    }
    if (b.type === 'text') {
      const m = navy ? /^\s*(\d+)\s*[)\-.]\s*([\s\S]*)$/.exec(b.text) : null; // "1) ..." -> circled number
      out.push(<Ed key={bi} ctx={ctx} tgt={tgt} label="نص" tools={tools}>
        {m ? <p className={`qi ${b.bold ? 'q' : ''}`} style={sty(b.style)}><span className="num">{m[1]}</span><span><RichText text={m[2]} /></span></p>
          : <p className={b.bold ? 'q' : ''} style={sty(b.style)}>{b.text ? <RichText text={b.text} /> : <span className="ph">نص جديد…</span>}</p>}</Ed>);
    } else if (b.type === 'equation') out.push(<Ed key={bi} ctx={ctx} tgt={tgt} label="معادلة" tools={tools}><Equation latex={b.latex} /></Ed>);
    else if (b.type === 'pagebreak') out.push(<Ed key={bi} ctx={ctx} tgt={tgt} label="فاصل صفحة" tools={tools}><div className="pagebreak" aria-hidden="true" /></Ed>);
    else if (b.type === 'table') out.push(
      <Ed key={bi} ctx={ctx} tgt={tgt} label="جدول" tools={tools}>
        <table className={`tbl ${b.bordered ? 'bd' : ''}`} style={b.widths.length ? { tableLayout: 'fixed', width: '100%' } : undefined}>
          {b.widths.length > 0 && <colgroup>{b.widths.map((w, k) => <col key={k} style={{ width: `${w}%` }} />)}</colgroup>}
          <tbody>{b.rows.map((row, ri) => <tr key={ri}>{row.map((c, ci) => { const T = c.header ? 'th' : 'td'; return <T key={ci} colSpan={c.colspan} rowSpan={c.rowspan}><RichText text={c.text} /></T>; })}</tr>)}</tbody>
        </table></Ed>);
    else if (b.type === 'image' && b.src) out.push(
      <Ed key={bi} ctx={ctx} tgt={tgt} label="صورة" tools={tools} className={`imgblk ${b.align} ${b.wrap ? 'wrap' : ''}`} style={{ width: `${b.width}%` }} onDown={(e) => ctx?.drag(e, si, bi)}>
        <img src={b.src} alt="" draggable={false} />
        {ctx && <span className={`rz ${b.align === 'right' ? 'l' : 'r'}`} onPointerDown={(e) => { e.stopPropagation(); ctx.resize(e, si, bi); }} />}</Ed>);
  }
  if (ctx && !stopped) out.push(<AddRow key="end" ctx={ctx} si={si} at={off + blocks.length} />);
  return <>{out}</>;
}

const ICON = {
  school: IconSchool,
  directorate: IconMap,
  duration: IconClock,
  calculator: IconCalc,
  level: IconCap,
  day: IconCal,
  year: IconCal,
} as const;

const SecIcon = ({ idx }: { idx: number }) => {
  const icons = [
    <svg key="a" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.3 1 2.3h6c0-1 .3-1.7 1-2.3A7 7 0 0 0 12 2z" /></svg>,
    <svg key="b" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h8M8 15h5" /></svg>,
    <svg key="c" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>,
    <svg key="d" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6" /><path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11" /></svg>,
  ];
  return icons[idx % icons.length];
};

const STUDENT_SET = new Set(['studentName', 'group', 'regNumber', 'grade', 'remark']);

function Header({ exam, ctx }: { exam: Exam; ctx?: Ctx }) {
  const shown = (f: FieldKey) => !exam.hidden.includes(f);
  const pick = (keys: string[]) => exam.header.filter((i) => i.visible && keys.includes(i.key));
  const byKey = (k: string) => exam.header.find((i) => i.visible && i.key === k);
  const item = (it: HeaderItem) => {
    const Ic = it.key === 'custom' || STUDENT_SET.has(it.key) ? null : ICON[it.key as keyof typeof ICON];
    return (
      <Ed key={it.id} ctx={ctx} tgt={{ k: 'hitem', id: it.id }} label="ترويسة" inline className="hrow">
        <span className="hi" style={sty(it.style)}>
          {Ic && <Ic />}
          {it.key === 'calculator' ? it.label : <><span className="hl">{it.label}:</span> {it.value || <span className="dotline" />}</>}
        </span>
      </Ed>
    );
  };
  const field = (f: FieldKey, cls: string, tag: 'h1' | 'div' = 'div') => {
    const el = createElement(tag, { className: cls, style: sty(exam.styles[f]) }, exam[f] || (ctx ? '…' : ''));
    return <Ed ctx={ctx} tgt={{ k: 'field', f }} label={f === 'title' ? 'العنوان' : 'نص'}>{el}</Ed>;
  };

  /** Reusable editable student/grade cell for the new templates. */
  const sField = (it: HeaderItem, cls: string) => (
    <Ed key={it.id} ctx={ctx} tgt={{ k: 'hitem', id: it.id }} label={it.label} className={cls}>
      <span className="s-lbl" style={sty(it.style)}>{it.label}:</span>
      <span className="s-val" style={sty(it.style)}>{it.value || <span className="s-dots" />}</span>
    </Ed>
  );

  const gradeBadge = (circle = true) => {
    const g = byKey('grade');
    if (!g) return null;
    return (
      <Ed ctx={ctx} tgt={{ k: 'hitem', id: g.id }} label={g.label} className={circle ? 'sc-circle' : 'sc-rect'}>
        <span className="sc-lbl" style={sty(g.style)}>{g.label}</span>
        <span className="sc-val" dir="ltr" style={sty(g.style)}>{g.value || '.... / 20'}</span>
      </Ed>
    );
  };

  const t = exam.templateId;

  /* ---- 1. teal-geo (Image 1) ---- */
  if (t === 'teal-geo') {
    const studentName = byKey('studentName');
    const group = byKey('group');
    const day = byKey('day');
    const reg = byKey('regNumber');
    const grade = byKey('grade');
    const hasStudentBox = !!(studentName || group || day || reg || grade);
    return (
      <header className="tg-h">
        <div className="tg-corner tg-tr" aria-hidden="true" />
        <div className="tg-corner tg-tl" aria-hidden="true" />
        <div className="tg-top">{pick(['school', 'directorate']).map(item)}</div>
        {shown('title') && field('title', 'tg-title', 'h1')}
        {shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'tg-sub')}
        <div className="tg-meta">{pick(['level', 'duration', 'year', 'calculator', 'custom']).map(item)}</div>
        <div className="tg-rule" />
        {hasStudentBox && (
          <div className="tg-student-wrap">
            {gradeBadge(true)}
            {(studentName || group || day || reg) && (
              <div className="tg-student">
                {studentName && sField(studentName, 'tg-pill tg-full')}
                <div className="tg-row2">
                  {group && sField(group, 'tg-pill')}
                  {day && sField(day, 'tg-pill')}
                  {reg && sField(reg, 'tg-pill')}
                </div>
              </div>
            )}
          </div>
        )}
      </header>
    );
  }

  /* ---- 2. olive-gold (Image 2) ---- */
  if (t === 'olive-gold') {
    const studentName = byKey('studentName');
    const group = byKey('group');
    const reg = byKey('regNumber');
    const day = byKey('day');
    const grade = byKey('grade');
    const hasStudentBox = !!(studentName || group || reg || day || grade);
    return (
      <header className="og-h">
        <div className="og-rep">
          {shown('republic') && field('republic', 'og-r')}
          {shown('ministry') && field('ministry', 'og-m')}
        </div>
        {shown('title') && field('title', 'og-title', 'h1')}
        {shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'og-sub')}
        <div className="og-meta">
          <div>{pick(['level', 'school', 'directorate']).map(item)}</div>
          <div>{pick(['duration', 'year', 'calculator', 'custom']).map(item)}</div>
        </div>
        {hasStudentBox && (
          <div className="og-student-wrap">
            {(studentName || group || reg || day) && (
              <div className="og-student">
                {studentName && sField(studentName, 'og-srow og-full')}
                <div className="og-srow2">
                  {group && sField(group, 'og-srow')}
                  {reg && sField(reg, 'og-srow')}
                  {day && sField(day, 'og-srow')}
                </div>
              </div>
            )}
            {gradeBadge(false)}
          </div>
        )}
      </header>
    );
  }

  /* ---- 3. slate-teal (Image 3) ---- */
  if (t === 'slate-teal') {
    const studentName = byKey('studentName');
    const group = byKey('group');
    const reg = byKey('regNumber');
    const day = byKey('day');
    const grade = byKey('grade');
    const hasStudentBox = !!(studentName || group || reg || day || grade);
    return (
      <header className="st-h">
        <div className="st-edge st-er" aria-hidden="true" />
        <div className="st-edge st-el" aria-hidden="true" />
        <div className="st-top">{pick(['school', 'directorate']).map(item)}</div>
        {shown('title') && field('title', 'st-title', 'h1')}
        {shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'st-sub')}
        <div className="st-meta">{pick(['level', 'duration', 'year', 'calculator', 'custom']).map(item)}</div>
        {hasStudentBox && (
          <div className="st-student-wrap">
            {gradeBadge(true)}
            {(studentName || group) && (
              <div className="st-card">
                {studentName && sField(studentName, 'st-srow')}
                {group && sField(group, 'st-srow')}
              </div>
            )}
            {(reg || day) && (
              <div className="st-card">
                {day && sField(day, 'st-srow')}
                {reg && sField(reg, 'st-srow')}
              </div>
            )}
          </div>
        )}
      </header>
    );
  }

  /* ---- 4. navy-exec (Image 4) ---- */
  if (t === 'navy-exec') {
    const studentName = byKey('studentName');
    const group = byKey('group');
    const reg = byKey('regNumber');
    const day = byKey('day');
    const grade = byKey('grade');
    const hasStudentBox = !!(studentName || group || reg || day || grade);
    return (
      <header className="ne-h">
        <div className="ne-topbar" aria-hidden="true" />
        <div className="ne-topmeta">{pick(['school', 'directorate', 'level', 'duration', 'year', 'calculator', 'custom']).map(item)}</div>
        {shown('title') && (
          <div className="ne-ribbon-wrap">
            <div className="ne-ribbon">{field('title', 'ne-title', 'h1')}</div>
          </div>
        )}
        {shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'ne-sub')}
        {hasStudentBox && (
          <div className="ne-table">
            <div className="ne-row">
              {studentName && sField(studentName, 'ne-cell ne-wide')}
              {day && sField(day, 'ne-cell')}
            </div>
            <div className="ne-row">
              {group && sField(group, 'ne-cell ne-wide')}
              {reg && sField(reg, 'ne-cell')}
              {grade && (
                <Ed ctx={ctx} tgt={{ k: 'hitem', id: grade.id }} label={grade.label} className="ne-cell ne-grade">
                  <span className="s-lbl" style={sty(grade.style)}>{grade.label}:</span>
                  <span className="s-val" dir="ltr" style={sty(grade.style)}>{grade.value || '.... / 20'}</span>
                </Ed>
              )}
            </div>
          </div>
        )}
      </header>
    );
  }

  /* ---- Existing templates: black, classic, navy ---- */
  if (t === 'black') {
    return (
      <header className="bh">
        <div className="bh-rep">{shown('republic') && field('republic', 'bh-r')}{shown('ministry') && <div className="bh-min">{field('ministry', 'bh-m')}</div>}</div>
        <div className="bh-info"><div>{pick(['school', 'directorate', 'level', 'studentName', 'group']).map(item)}</div><div>{pick(['year', 'duration', 'day', 'regNumber', 'grade', 'calculator', 'custom']).map(item)}</div></div>
        {shown('title') && field('title', 'bh-title')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
      </header>);
  }
  if (t === 'classic') {
    return (<>
      <div className="top"><div>{pick(['directorate', 'school', 'level', 'studentName', 'group']).map(item)}</div><div>{pick(['year', 'duration', 'day', 'regNumber', 'grade', 'calculator', 'custom']).map(item)}</div></div>
      {shown('title') && field('title', 'title')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
    </>);
  }
  return (
    <header className="nh">
      <div className="nh-top"><span>{pick(['school']).map(item)}</span><span>{pick(['directorate']).map(item)}</span></div>
      {shown('title') && field('title', 'nh-title', 'h1')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
      <div className="nh-info"><div>{pick(['duration', 'grade', 'calculator']).map(item)}</div><div>{pick(['level', 'day', 'year', 'studentName', 'group', 'regNumber', 'custom']).map(item)}</div></div>
    </header>
  );
}

function Frame({ s, si, tpl, ctx }: { s: Section; si: number; tpl: string; ctx?: Ctx }) {
  const pad = (tpl === 'black' || tpl === 'teal-geo' || tpl === 'olive-gold' || tpl === 'slate-teal' || tpl === 'navy-exec') && Number.isInteger(s.points);
  const ptsUnit = tpl === 'slate-teal' || tpl === 'navy-exec' ? 'ن' : 'نقاط';
  const pts = s.points > 0 ? `${pad ? String(s.points).padStart(2, '0') : s.points} ${ptsUnit}` : '';
  const title = <Ed ctx={ctx} tgt={{ k: 'section', si }} label="تمرين" inline tools={ctx && <SecTools ctx={ctx} si={si} />}><span className="stitle" style={sty(s.style)}>{s.title || 'تمرين'}</span></Ed>;

  if (tpl === 'teal-geo') return (
    <section className="tg-frame">
      <div className="tg-fhead"><span className="tg-ficon"><SecIcon idx={si} /></span><h2>{title}{pts && <small className="tg-pts"> ({pts})</small>}</h2></div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  );
  if (tpl === 'olive-gold') return (
    <section className="og-frame">
      <div className="og-fhead"><h2>{title}{pts && <span className="og-pts"> ({pts})</span>}</h2></div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  );
  if (tpl === 'slate-teal') return (
    <section className="st-frame">
      <div className="st-fhead"><h2>{title}{pts && <span className="st-pts"> ({pts})</span>}</h2></div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  );
  if (tpl === 'navy-exec') return (
    <section className="ne-frame">
      <div className="ne-fhead"><div className="ne-fbadge"><span className="ne-ficon"><SecIcon idx={si} /></span><h2>{title}{pts && <span className="ne-pts"> ({pts})</span>}</h2></div></div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  );
  if (tpl === 'black') return (
    <section className="bframe"><div className="bhead"><h2>{title}</h2>{pts && <b className="pts">{pts}</b>}</div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div></section>
  );
  return tpl !== 'classic' ? (
    <section className="nframe">
      <div className="nhead"><span className="ln" /><i>◆</i><h2>{title}</h2><i>◆</i><span className="ln" />{pts && <b className="pts">{pts}</b>}</div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  ) : (
    <section className="frame"><h2>{title}{pts && ` - ${pts}`}</h2><div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy={false} ctx={ctx} /></div></section>
  );
}

const KNOWN_TPLS = new Set(['navy', 'classic', 'black', 'teal-geo', 'olive-gold', 'slate-teal', 'navy-exec']);

export function ExamPreview({ exam, ctx }: { exam: Exam; ctx?: Ctx }) {
  const tpl = KNOWN_TPLS.has(exam.templateId) ? exam.templateId : 'navy';
  const remark = exam.header.find((i) => i.visible && i.key === 'remark');
  return (
    <div className={`page tpl-${tpl}`} id="exam-preview" style={{ fontFamily: fontStack(exam.fontFamily), fontSize: `${exam.fontSize}pt` }}>
      {tpl === 'olive-gold' && <div className="og-border" aria-hidden="true"><i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" /></div>}
      <Header exam={exam} ctx={ctx} />
      {exam.sections.map((s, si) => (<div key={s.id}><Frame s={s} si={si} tpl={tpl} ctx={ctx} />{s.breakAfter && <div className="pagebreak" aria-hidden="true" />}</div>))}
      {ctx && <button className="addsec primary" onClick={ctx.addSection}>+ إضافة تمرين</button>}
      {remark && (
        <Ed ctx={ctx} tgt={{ k: 'hitem', id: remark.id }} label={remark.label} className="remark-box">
          <div className="remark-tag" style={sty(remark.style)}>{remark.label}</div>
          <div className="remark-body" style={sty(remark.style)}>{remark.value || <span className="remark-lines" />}</div>
        </Ed>
      )}
      {(['footerRight', 'footerLeft'] as FieldKey[]).some((f) => !exam.hidden.includes(f)) && (exam.footerRight || exam.footerLeft || ctx) && <div className="foot">
        {(['footerRight', 'footerLeft'] as FieldKey[]).map((f) => (exam.hidden.includes(f) ? <span key={f} /> :
          <Ed key={f} ctx={ctx} tgt={{ k: 'field', f }} label="تذييل" inline><span style={sty(exam.styles[f])}>{exam[f] || (ctx ? '…' : '')}</span></Ed>))}</div>}
      {(tpl === 'teal-geo' || tpl === 'slate-teal') && <div className="btm-accent" aria-hidden="true" />}
      {tpl === 'navy-exec' && <div className="ne-btmbar" aria-hidden="true" />}
    </div>
  );
}
