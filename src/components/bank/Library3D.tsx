'use client';
import { useRef } from 'react';
import type { ExamRow } from '@/lib/exams';
import { normLevel, normYear } from '@/lib/levels';
import { bookLook } from './util';

type Props = { rows: ExamRow[]; levels: string[]; year: string; pulled: string | null; onPick: (r: ExamRow) => void };

/** One shelf per level; only the books of the selected year stand on it. The case tilts gently with the mouse. */
export function Library3D({ rows, levels, year, pulled, onPick }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const tilt = (e: React.MouseEvent) => {
    const el = ref.current; if (!el) return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    el.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`); el.style.setProperty('--rx', `${(5 - y * 4).toFixed(2)}deg`);
  };
  return (
    <div className="case-wrap" onMouseMove={tilt}>
      <div className="case" ref={ref} style={{ ['--rx' as string]: '5deg' }}>
        {levels.map((lv) => {
          const all = rows.filter((r) => normLevel(r.level) === lv), books = all.filter((r) => normYear(r.school_year) === year);
          return (
            <section className="shelf" key={lv || '—'} aria-label={lv || 'مستوى غير محدد'}>
              <div className="s-back" /><div className="s-wall l" /><div className="s-wall r" />
              <div className="plaque"><b>{lv || 'مستوى غير محدد'}</b><small>{books.length} / {all.length} اختبار</small></div>
              {books.length === 0 && <div className="empty-shelf">لا توجد اختبارات لهذا العام</div>}
              <div className="books">
                {books.map((r) => {
                  const k = bookLook(r.id);
                  return (
                    <button key={r.id} className={`book ${pulled === r.id ? 'pulled' : ''}`} style={{ ['--w' as string]: `${k.w}px`, ['--h' as string]: `${k.h}px`, ['--c' as string]: k.color }}
                      aria-label={`افتح ${r.name}`} onClick={() => onPick(r)}>
                      <i className="bk-top" /><i className="bk-l" /><i className="bk-r" />
                      <span className="spine"><em className="gold" /><b>{r.name}</b><small>{year ? year.slice(0, 4) : ''}</small><em className="gold" /></span>
                      <span className="tip">{r.name}</span>
                    </button>);
                })}
              </div>
              <div className="board"><i className="top" /><i className="front" /></div>
            </section>);
        })}
      </div>
    </div>
  );
}
