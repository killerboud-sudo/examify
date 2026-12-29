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

const ICON = { school: IconSchool, directorate: IconMap, duration: IconClock, calculator: IconCalc, level: IconCap, day: IconCal, year: IconCal } as const;
function Header({ exam, ctx }: { exam: Exam; ctx?: Ctx }) {
  const shown = (f: FieldKey) => !exam.hidden.includes(f);
  const pick = (keys: string[]) => exam.header.filter((i) => i.visible && keys.includes(i.key));
  const item = (it: HeaderItem) => {
    const Ic = it.key === 'custom' ? null : ICON[it.key];
    return (<Ed key={it.id} ctx={ctx} tgt={{ k: 'hitem', id: it.id }} label="ترويسة" inline className="hrow">
      <span className="hi" style={sty(it.style)}>{Ic && <Ic />}{it.key === 'calculator' ? it.label : <><span className="hl">{it.label}:</span> {it.value}</>}</span></Ed>);
  };
  const field = (f: FieldKey, cls: string, tag: 'h1' | 'div' = 'div') => {
    const el = createElement(tag, { className: cls, style: sty(exam.styles[f]) }, exam[f] || (ctx ? '…' : ''));
    return <Ed ctx={ctx} tgt={{ k: 'field', f }} label={f === 'title' ? 'العنوان' : 'نص'}>{el}</Ed>;
  };
  if (exam.templateId === 'black') {
    return (
      <header className="bh">
        <div className="bh-rep">{shown('republic') && field('republic', 'bh-r')}{shown('ministry') && <div className="bh-min">{field('ministry', 'bh-m')}</div>}</div>
        <div className="bh-info"><div>{pick(['school', 'directorate', 'level']).map(item)}</div><div>{pick(['year', 'duration', 'day', 'calculator', 'custom']).map(item)}</div></div>
        {shown('title') && field('title', 'bh-title')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
      </header>);
  }
  if (exam.templateId === 'classic') {
    return (<>
      <div className="top"><div>{pick(['directorate', 'school', 'level']).map(item)}</div><div>{pick(['year', 'duration', 'day', 'calculator', 'custom']).map(item)}</div></div>
      {shown('title') && field('title', 'title')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
    </>);
  }
  return (
    <header className="nh">
      <div className="nh-top"><span>{pick(['school']).map(item)}</span><span>{pick(['directorate']).map(item)}</span></div>
      {shown('title') && field('title', 'nh-title', 'h1')}{shown('subtitle') && (exam.subtitle || ctx) && field('subtitle', 'sub')}
      <div className="nh-info"><div>{pick(['duration', 'calculator']).map(item)}</div><div>{pick(['level', 'day', 'year', 'custom']).map(item)}</div></div>
    </header>
  );
}

function Frame({ s, si, navy, black, ctx }: { s: Section; si: number; navy: boolean; black?: boolean; ctx?: Ctx }) {
  const pts = s.points > 0 ? `${black && Number.isInteger(s.points) ? String(s.points).padStart(2, '0') : s.points} نقاط` : '';
  const title = <Ed ctx={ctx} tgt={{ k: 'section', si }} label="تمرين" inline tools={ctx && <SecTools ctx={ctx} si={si} />}><span className="stitle" style={sty(s.style)}>{s.title || 'تمرين'}</span></Ed>;
  if (black) return (
    <section className="bframe"><div className="bhead"><h2>{title}</h2>{pts && <b className="pts">{pts}</b>}</div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div></section>);
  return navy ? (
    <section className="nframe">
      <div className="nhead"><span className="ln" /><i>◆</i><h2>{title}</h2><i>◆</i><span className="ln" />{pts && <b className="pts">{pts}</b>}</div>
      <div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy ctx={ctx} /></div>
    </section>
  ) : (
    <section className="frame"><h2>{title}{pts && ` - ${pts}`}</h2><div className="in" data-si={si}><Blocks blocks={s.blocks} si={si} off={0} navy={false} ctx={ctx} /></div></section>
  );
}

export function ExamPreview({ exam, ctx }: { exam: Exam; ctx?: Ctx }) {
  const black = exam.templateId === 'black', navy = exam.templateId !== 'classic';
  return (
    <div className={`page tpl-${black ? 'black' : navy ? 'navy' : 'classic'}`} id="exam-preview" style={{ fontFamily: fontStack(exam.fontFamily), fontSize: `${exam.fontSize}pt` }}>
      <Header exam={exam} ctx={ctx} />
      {exam.sections.map((s, si) => (<div key={s.id}><Frame s={s} si={si} navy={navy} black={black} ctx={ctx} />{s.breakAfter && <div className="pagebreak" aria-hidden="true" />}</div>))}
      {ctx && <button className="addsec primary" onClick={ctx.addSection}>+ إضافة تمرين</button>}
      {(['footerRight', 'footerLeft'] as FieldKey[]).some((f) => !exam.hidden.includes(f)) && (exam.footerRight || exam.footerLeft || ctx) && <div className="foot">
        {(['footerRight', 'footerLeft'] as FieldKey[]).map((f) => (exam.hidden.includes(f) ? <span key={f} /> :
          <Ed key={f} ctx={ctx} tgt={{ k: 'field', f }} label="تذييل" inline><span style={sty(exam.styles[f])}>{exam[f] || (ctx ? '…' : '')}</span></Ed>))}</div>}
    </div>
  );
}
