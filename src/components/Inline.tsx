'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Block, HeaderItem, Section, Style } from '@/lib/schema';
import { FONTS } from '@/lib/fonts';
import { renderFigure } from '@/lib/figures/registry';
import { FIG_GROUPS, FIG_LIST, FIG_META, retemplate } from '@/lib/figures/meta';
import { RichText } from './Tex';

/** Small window anchored to the clicked element; follows it on scroll, closes on Esc / outside click. */
export function Popover({ el, onClose, wide, children }: { el: HTMLElement; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      if (!el.isConnected) return onClose();
      const r = el.getBoundingClientRect(), h = ref.current?.offsetHeight ?? 300, w = wide ? 480 : 340;
      let top = r.bottom + 8; if (top + h > innerHeight) top = Math.max(8, r.top - h - 8);
      setPos({ top, left: Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8) });
    };
    place(); addEventListener('scroll', place, true); addEventListener('resize', place);
    return () => { removeEventListener('scroll', place, true); removeEventListener('resize', place); };
  }, [el, onClose]);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !el.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [el, onClose]);
  return <div ref={ref} className="pop" style={{ ...pos, width: wide ? 480 : 340 }} role="dialog" onClick={(e) => e.stopPropagation()}>{children}</div>;
}

export function StyleBar({ style, onChange, hideBold }: { style?: Style; onChange: (s: Style) => void; hideBold?: boolean }) {
  const s = style ?? {};
  return (
    <div className="stbar">
      <select aria-label="نوع الخط" value={s.font ?? ''} onChange={(e) => onChange({ ...s, font: e.target.value || undefined })}>
        <option value="">الخط: افتراضي</option>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
      <input type="number" aria-label="حجم الخط" min={8} max={40} placeholder="الحجم" value={s.size ?? ''} onChange={(e) => onChange({ ...s, size: e.target.value ? Number(e.target.value) : undefined })} />
      {!hideBold && <label className="chk"><input type="checkbox" checked={!!s.bold} onChange={(e) => onChange({ ...s, bold: e.target.checked || undefined })} /> غليظ</label>}
    </div>
  );
}

type TextBlock = Extract<Block, { type: 'text' }>;
export function TextPop({ b, onChange, onMath, onClose }: { b: TextBlock; onChange: (b: TextBlock) => void; onMath: (caret: number) => void; onClose: () => void }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const insert = (str: string) => {
    const el = ta.current; const s = el?.selectionStart ?? b.text.length, e = el?.selectionEnd ?? s;
    onChange({ ...b, text: b.text.slice(0, s) + str + b.text.slice(e) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + str.length, s + str.length); });
  };
  return (<>
    <textarea ref={ta} autoFocus rows={3} dir="auto" value={b.text} onChange={(e) => onChange({ ...b, text: e.target.value })} />
    <div className="row">
      <button onClick={() => insert('$\\quad$')}>␣ مساحة</button>
      <button onClick={() => onMath(ta.current?.selectionStart ?? b.text.length)}>∑ إدراج معادلة</button>
    </div>
    <div className="pmini">{b.text ? <RichText text={b.text} /> : <span className="ph">معاينة…</span>}</div>
    <label className="chk"><input type="checkbox" checked={b.bold} onChange={(e) => onChange({ ...b, bold: e.target.checked })} /> غليظ</label>
    <StyleBar hideBold style={b.style} onChange={(style) => onChange({ ...b, style })} />
    <div className="row"><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}

export function SectionPop({ s, onChange, onClose }: { s: Section; onChange: (s: Section) => void; onClose: () => void }) {
  return (<>
    <label>عنوان التمرين<input autoFocus value={s.title} onChange={(e) => onChange({ ...s, title: e.target.value })} /></label>
    <label>النقاط<input type="number" min={0} step={0.5} value={s.points} onChange={(e) => onChange({ ...s, points: Number(e.target.value) })} /></label>
    <label className="chk"><input type="checkbox" checked={s.breakAfter} onChange={(e) => onChange({ ...s, breakAfter: e.target.checked })} /> فاصل صفحة بعد التمرين</label>
    <StyleBar style={s.style} onChange={(style) => onChange({ ...s, style })} />
    <div className="row"><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}

export function HeaderPop({ it, onChange, onDelete, onClose }: { it: HeaderItem; onChange: (i: HeaderItem) => void; onDelete: () => void; onClose: () => void }) {
  return (<>
    <label>العنوان<input autoFocus value={it.label} onChange={(e) => onChange({ ...it, label: e.target.value })} /></label>
    {it.key !== 'calculator' && <label>القيمة<input value={it.value} onChange={(e) => onChange({ ...it, value: e.target.value })} /></label>}
    <StyleBar style={it.style} onChange={(style) => onChange({ ...it, style })} />
    <div className="row"><button className="danger" onClick={onDelete}>حذف</button><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}

export function FieldPop({ value, style, onValue, onStyle, onDelete, onClose }: { value: string; style?: Style; onValue: (v: string) => void; onStyle: (s: Style) => void; onDelete: () => void; onClose: () => void }) {
  return (<>
    <textarea autoFocus rows={2} dir="auto" value={value} onChange={(e) => onValue(e.target.value)} />
    <StyleBar style={style} onChange={onStyle} />
    <div className="row"><button className="danger" onClick={onDelete}>حذف</button><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}

type ImageBlock = Extract<Block, { type: 'image' }>;
export function ImagePop({ b, onChange, onClose }: { b: ImageBlock; onChange: (b: ImageBlock) => void; onClose: () => void }) {
  return (<>
    <label>العرض ({b.width}%)<input type="range" min={10} max={100} value={b.width} onChange={(e) => onChange({ ...b, width: Number(e.target.value) })} /></label>
    <label>النص<select value={b.wrap ? 'wrap' : 'push'} onChange={(e) => onChange({ ...b, wrap: e.target.value === 'wrap' })}>
      <option value="wrap">يلتف حول الصورة</option><option value="push">ينزل تحت الصورة</option></select></label>
    <label>الموضع<select value={b.align} onChange={(e) => onChange({ ...b, align: e.target.value as ImageBlock['align'] })}>
      <option value="left">يسار</option><option value="center">وسط</option><option value="right">يمين</option></select></label>
    <small className="hint">اسحب الصورة داخل الصفحة لتغيير مكانها، واسحب المقبض الأزرق لتغيير حجمها.</small>
    <div className="row"><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}

type FigureBlock = Extract<Block, { type: 'figure' }>;
/** Pick a figure from thumbnails, then fill its point letters and measures. */
export function FigurePop({ b, onChange, onClose }: { b: FigureBlock; onChange: (b: FigureBlock) => void; onClose: () => void }) {
  const m = FIG_META[b.template];
  const set = (key: 'labels' | 'values', i: number, v: string) => onChange({ ...b, [key]: m[key].map(([, d], k) => (k === i ? v : b[key][k] ?? d)) });
  const field = (key: 'labels' | 'values') => m[key].map(([n, d], i) => <label key={i}>{n}<input dir="auto" value={b[key][i] ?? d} onChange={(e) => set(key, i, e.target.value)} /></label>);
  return (<>
    <div className="figgrid-wrap">
      {FIG_GROUPS.map((g) => (<div key={g}><small className="hint">{g}</small>
        <div className="figgrid">
          {FIG_LIST.filter((x) => x.group === g).map((x) => (
            <button key={x.id} className={x.id === b.template ? 'on' : ''} title={x.name} onClick={() => onChange(retemplate(b, x.id))}>
              <span className="thumb">{renderFigure({ template: x.id, labels: x.labels.map((l) => l[1]), values: x.values.map((v) => v[1]) })}</span><small>{x.name}</small></button>))}
        </div></div>))}
    </div>
    {m.labels.length > 0 && <><small className="hint">أسماء النقاط</small><div className="grid2">{field('labels')}</div></>}
    {m.values.length > 0 && <><small className="hint">القياسات (اتركها فارغة لإخفائها)</small><div className="grid2">{field('values')}</div></>}
    <div className="row"><button className="primary" onClick={onClose}>تم</button></div>
  </>);
}
