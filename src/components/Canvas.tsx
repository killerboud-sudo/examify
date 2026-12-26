'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Block, Exam, Section } from '@/lib/schema';
import { FIGURES } from '@/lib/figures/registry';
import { compressImage } from '@/lib/image';
import { newTable } from '@/lib/table';
import { ExamPreview, tkey, type AddKind, type Ctx, type Target } from './ExamPreview';
import { FieldPop, FigurePop, HeaderPop, ImagePop, Popover, SectionPop, TextPop } from './Inline';
import { TableEditor } from './TableEditor';
import { MathModal, type MathMode } from './MathModal';

type MathState = { kind: 'edit'; si: number; bi: number; fresh: boolean } | { kind: 'insert'; si: number; bi: number; caret: number };
const swap = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; };

/** The page itself is the editor: hover = tools, click = small editor next to the element. Every element type is edited in place. */
export function Canvas({ exam, setExam }: { exam: Exam; setExam: (e: Exam) => void }) {
  const [pop, setPop] = useState<{ t: Target; el: HTMLElement } | null>(null);
  const [math, setMath] = useState<MathState | null>(null);
  const pending = useRef<{ si: number; bi: number; fresh: boolean } | null>(null);
  const imgAt = useRef<{ si: number; at: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setPop(null), []);

  const setSec = (si: number, fn: (s: Section) => Section) => setExam({ ...exam, sections: exam.sections.map((s, i) => (i === si ? fn(s) : s)) });
  const putBlock = (si: number, at: number, b: Block) => setSec(si, (s) => { const bl = [...s.blocks]; bl.splice(at, 0, b); return { ...s, blocks: bl }; });
  const setBlock = (si: number, bi: number, b: Block) => setSec(si, (s) => ({ ...s, blocks: s.blocks.map((x, i) => (i === bi ? b : x)) }));
  const getBlock = (si: number, bi: number) => exam.sections[si]?.blocks[bi];

  const open = (t: Target, el: HTMLElement) => {
    if (t.k === 'block') {
      const b = getBlock(t.si, t.bi); if (!b) return;
      if (b.type === 'equation') { setPop(null); return setMath({ kind: 'edit', si: t.si, bi: t.bi, fresh: false }); }
      if (b.type === 'pagebreak') return;
    }
    setPop({ t, el });
  };

  // After "add", open the new element for editing as soon as it is in the DOM.
  useEffect(() => {
    const p = pending.current; if (!p) return; pending.current = null;
    const b = getBlock(p.si, p.bi);
    if (b?.type === 'equation') return setMath({ kind: 'edit', si: p.si, bi: p.bi, fresh: p.fresh });
    const el = root.current?.querySelector<HTMLElement>(`[data-tgt="b-${p.si}-${p.bi}"]`);
    if (el) open({ k: 'block', si: p.si, bi: p.bi }, el);
  });

  const ctx: Ctx = {
    sel: pop ? tkey(pop.t) : null, open,
    block: (si, bi, op) => {
      setPop(null);
      if (op === 'up' || op === 'down') return setSec(si, (s) => ({ ...s, blocks: swap(s.blocks, bi, op === 'up' ? -1 : 1) }));
      if (op === 'dup') return putBlock(si, bi + 1, structuredClone(exam.sections[si].blocks[bi]));
      if (op === 'brk') return putBlock(si, bi + 1, { type: 'pagebreak' });
      setSec(si, (s) => ({ ...s, blocks: s.blocks.filter((_, i) => i !== bi) }));
    },
    section: (si, op) => {
      setPop(null);
      if (op === 'del') return confirm('حذف هذا التمرين؟') && setExam({ ...exam, sections: exam.sections.filter((_, i) => i !== si) });
      if (op === 'dup') { const c = structuredClone(exam.sections[si]); c.id = crypto.randomUUID(); const a = [...exam.sections]; a.splice(si + 1, 0, c); return setExam({ ...exam, sections: a }); }
      setExam({ ...exam, sections: swap(exam.sections, si, op === 'up' ? -1 : 1) });
    },
    addSection: () => { const id = crypto.randomUUID(); pending.current = null; setExam({ ...exam, sections: [...exam.sections, { id, title: 'تمرين جديد', points: 0, breakAfter: false, blocks: [] }] }); },
    add: (si, at, kind: AddKind) => {
      if (kind === 'image') { imgAt.current = { si, at }; return fileRef.current?.click(); }
      const nb: Block = kind === 'text' ? { type: 'text', text: '', bold: false }
        : kind === 'equation' ? { type: 'equation', latex: '' }
        : kind === 'table' ? { type: 'table', rows: newTable(), widths: [], bordered: true }
        : kind === 'figure' ? { type: 'figure', ...FIGURES['right-triangle'].defaults }
        : { type: 'pagebreak' };
      if (kind === 'text' || kind === 'equation') pending.current = { si, bi: at, fresh: true };
      putBlock(si, at, nb);
    },
  };

  const submitMath = (latex: string, mode: MathMode) => {
    const m = math!; setMath(null);
    const b = getBlock(m.si, m.bi);
    if (m.kind === 'edit' && b?.type === 'equation') return setBlock(m.si, m.bi, { ...b, latex });
    if (m.kind === 'insert' && b?.type === 'text') {
      if (mode === 'display') return putBlock(m.si, m.bi + 1, { type: 'equation', latex });
      setBlock(m.si, m.bi, { ...b, text: b.text.slice(0, m.caret) + `$${latex}$` + b.text.slice(m.caret) });
    }
  };
  const closeMath = () => {
    const m = math; setMath(null);
    if (m?.kind === 'edit' && m.fresh) { const b = getBlock(m.si, m.bi); if (b?.type === 'equation' && !b.latex) setSec(m.si, (s) => ({ ...s, blocks: s.blocks.filter((_, i) => i !== m.bi) })); }
  };

  const mb = math ? getBlock(math.si, math.bi) : undefined;
  const t = pop?.t;
  const blk = t?.k === 'block' ? getBlock(t.si, t.bi) : undefined;
  const hit = t?.k === 'hitem' ? exam.header.find((i) => i.id === t.id) : undefined;
  return (
    <div ref={root}>
      <ExamPreview exam={exam} ctx={ctx} />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = ''; const at = imgAt.current; if (!f || !at) return;
        putBlock(at.si, at.at, { type: 'image', src: await compressImage(f), width: 35, align: 'left', wrap: true });
      }} />
      {pop && t && (
        <Popover el={pop.el} onClose={close} wide={blk?.type === 'table'}>
          {t.k === 'block' && blk?.type === 'text' && <TextPop b={blk} onChange={(b) => setBlock(t.si, t.bi, b)} onClose={close} onMath={(caret) => { setMath({ kind: 'insert', si: t.si, bi: t.bi, caret }); close(); }} />}
          {t.k === 'block' && blk?.type === 'table' && (<><TableEditor b={blk} onChange={(nb) => setBlock(t.si, t.bi, nb)} /><div className="row"><button className="primary" onClick={close}>تم</button></div></>)}
          {t.k === 'block' && blk?.type === 'image' && <ImagePop b={blk} onChange={(nb) => setBlock(t.si, t.bi, nb)} onClose={close} />}
          {t.k === 'block' && blk?.type === 'figure' && <FigurePop b={blk} onChange={(nb) => setBlock(t.si, t.bi, nb)} onClose={close} />}
          {t.k === 'section' && exam.sections[t.si] && <SectionPop s={exam.sections[t.si]} onChange={(s) => setSec(t.si, () => s)} onClose={close} />}
          {t.k === 'hitem' && hit && <HeaderPop it={hit} onClose={close}
            onChange={(i) => setExam({ ...exam, header: exam.header.map((x) => (x.id === i.id ? i : x)) })}
            onDelete={() => { setExam({ ...exam, header: hit.key === 'custom' ? exam.header.filter((x) => x.id !== hit.id) : exam.header.map((x) => (x.id === hit.id ? { ...x, visible: false } : x)) }); close(); }} />}
          {t.k === 'field' && <FieldPop value={exam[t.f]} style={exam.styles[t.f]} onClose={close}
            onDelete={() => { setExam({ ...exam, hidden: [...exam.hidden, t.f] }); close(); }}
            onValue={(v) => setExam({ ...exam, [t.f]: v })} onStyle={(s) => setExam({ ...exam, styles: { ...exam.styles, [t.f]: s } })} />}
        </Popover>)}
      <MathModal open={!!math} initial={math?.kind === 'edit' && mb?.type === 'equation' ? mb.latex : ''} allowModeToggle={math?.kind === 'insert'} onSubmit={submitMath} onClose={closeMath} />
    </div>
  );
}
