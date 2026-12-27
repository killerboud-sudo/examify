'use client';
/** Brass lever on the side: moves between the school years that exist (top = newest). */
export function YearLever({ years, value, onChange }: { years: string[]; value: string; onChange: (y: string) => void }) {
  const idx = Math.max(0, years.indexOf(value)), n = years.length;
  const go = (i: number) => onChange(years[Math.min(n - 1, Math.max(0, i))]);
  return (
    <aside className="lever" aria-label="العام الدراسي">
      <div className="lbl">العام الدراسي</div>
      <button className="arrow" aria-label="عام أحدث" disabled={idx <= 0} onClick={() => go(idx - 1)}>▲</button>
      <div className="ltrack">
        <input type="range" min={0} max={Math.max(0, n - 1)} step={1} value={n - 1 - idx} disabled={n < 2} aria-label="اختيار العام الدراسي"
          onChange={(e) => go(n - 1 - Number(e.target.value))} />
      </div>
      <div className="val">{value || 'غير محدد'}</div>
      <button className="arrow" aria-label="عام أقدم" disabled={idx >= n - 1} onClick={() => go(idx + 1)}>▼</button>
      <div className="help">حرّك الذراع<br />لتغيير العام</div>
    </aside>
  );
}
