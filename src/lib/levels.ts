import type { ExamRow } from './exams';

const norm = (s: string) => s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const GRADES = [/اول/, /ثاني/, /ثالث/, /رابع/, /خامس/];

/** Sort key for a level text: stage (primary < middle < secondary < other < empty), then grade 1..5. */
export function levelRank(level: string): [number, number] {
  const t = norm(level.trim());
  if (!t) return [9, 0];
  const stage = /ثانوي/.test(t) ? 2 : /متوسط/.test(t) ? 1 : /ابتدائي/.test(t) ? 0 : 3;
  let g = GRADES.findIndex((r) => r.test(t));
  if (g < 0) { const d = /(\d)/.exec(t); g = d ? Number(d[1]) - 1 : 9; }
  return [stage, g];
}
/** Newest year first; "2026/2027" -> 2026; empty last. */
export const yearRank = (y: string) => { const m = /(\d{4})/.exec(norm(y)); return m ? Number(m[1]) : -1; };

export type Group = { level: string; years: { year: string; rows: ExamRow[] }[]; count: number };
export function groupExams(rows: ExamRow[]): Group[] {
  const by = new Map<string, Map<string, ExamRow[]>>();
  for (const r of rows) {
    const l = r.level.trim().replace(/\s+/g, ' '), y = r.school_year.trim().replace(/\s+/g, ' ');
    if (!by.has(l)) by.set(l, new Map());
    const ys = by.get(l)!; if (!ys.has(y)) ys.set(y, []);
    ys.get(y)!.push(r);
  }
  return [...by.entries()].map(([level, ys]) => ({
    level,
    count: [...ys.values()].reduce((n, a) => n + a.length, 0),
    years: [...ys.entries()].sort((a, b) => yearRank(b[0]) - yearRank(a[0]) || a[0].localeCompare(b[0]))
      .map(([year, rs]) => ({ year, rows: rs.sort((a, b) => b.updated_at.localeCompare(a.updated_at)) })),
  })).sort((a, b) => { const x = levelRank(a.level), y = levelRank(b.level); return x[0] - y[0] || x[1] - y[1] || a.level.localeCompare(b.level); });
}

export const normLevel = (l: string) => l.trim().replace(/\s+/g, ' ');
export const normYear = (y: string) => y.trim().replace(/\s+/g, ' ');
/** Distinct levels in teaching order and years newest-first (unknown last). */
export function shelfAxes(rows: ExamRow[]) {
  const levels = [...new Set(rows.map((r) => normLevel(r.level)))].sort((a, b) => { const x = levelRank(a), y = levelRank(b); return x[0] - y[0] || x[1] - y[1] || a.localeCompare(b); });
  const years = [...new Set(rows.map((r) => normYear(r.school_year)))].sort((a, b) => yearRank(b) - yearRank(a) || a.localeCompare(b));
  return { levels, years };
}
