export type Slice = { y0: number; h: number };

/**
 * Cuts a rendered exam (the `.page` element, laid out at its final width) into pages of at most `H` px,
 * only at element boundaries, so no line or block is ever sliced:
 *  - an exercise that does not fit in the space left moves whole to the next page;
 *  - an exercise taller than a page is split between its blocks (title, questions, equations, tables...);
 *  - explicit page breaks (`.pagebreak` blocks / "break after exercise") always start a new page.
 */
export function paginate(page: HTMLElement, H: number): Slice[] {
  const top = page.getBoundingClientRect().top;
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return { y: r.top - top, b: r.bottom - top }; };
  const total = page.getBoundingClientRect().height;
  const starts = [0]; let force = false;
  const cur = () => starts[starts.length - 1];

  /** One unbreakable atom [y, b). `split` = how to go inside it when it is taller than a page. */
  const atom = (y: number, b: number, split?: () => void) => {
    if (force) { if (y > cur()) starts.push(y); force = false; }
    if (b - cur() <= H) return;                                   // fits on the current page
    if (y > cur() && (b - y <= H || !split)) { starts.push(y); }  // move it whole to a new page
    if (b - cur() <= H) return;
    if (split && b - y > H) { split(); return; }                  // taller than a page: go inside
    while (b - cur() > H) starts.push(cur() + H);                 // last resort for a giant atom: hard cut, nothing is lost
  };
  const isBreak = (e: Element) => e.classList.contains('pagebreak') || !!e.querySelector('.pagebreak');

  for (const el of Array.from(page.children)) {
    const sec = el.querySelector(':scope > section');
    if (sec) {
      const r0 = box(sec), hd = sec.querySelector(':scope > .nhead');   // the title pill overhangs the frame's top edge
      const y = hd ? Math.min(r0.y, box(hd).y) : r0.y, b = r0.b;
      atom(y, b, () => {
        const parts: Element[] = [];
        for (const c of Array.from(sec.children)) { if (c.classList.contains('in')) parts.push(...Array.from(c.children)); else parts.push(c); }
        for (const p of parts) { if (isBreak(p)) { force = true; continue; } const r = box(p); atom(r.y, r.b); }
      });
      if (el.querySelector(':scope > .pagebreak')) force = true;   // "page break after this exercise"
    } else if (isBreak(el)) force = true;
    else { const { y, b } = box(el); atom(y, b); }
  }
  return starts.map((y0, i) => ({ y0, h: Math.max(1, Math.min(H, (starts[i + 1] ?? total) - y0)) }));
}
