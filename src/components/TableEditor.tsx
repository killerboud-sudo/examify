'use client';
import { useState } from 'react';
import type { Block } from '@/lib/schema';
import * as T from '@/lib/table';

export type TB = Extract<Block, { type: 'table' }>;
export function TableEditor({ b, onChange }: { b: TB; onChange: (b: TB) => void }) {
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
