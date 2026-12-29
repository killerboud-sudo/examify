import type { ReactElement, ReactNode } from 'react';
import { FIG_META, type FigId } from './meta';

/* ---------- tiny SVG toolkit (all figures are drawn with these) ---------- */
type P = [number, number];
const INK = '#111827', FILL = '#EAF1FB', FILL2 = '#DCE7F7', FILL3 = '#F4F8FE', BLUE = '#1F4E9C', SW = 2.2;
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const mul = (a: P, k: number): P => [a[0] * k, a[1] * k];
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const norm = (v: P): P => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const cen = (ps: P[]): P => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
const pol = (o: P, deg: number, len: number): P => [o[0] + len * Math.cos((deg * Math.PI) / 180), o[1] - len * Math.sin((deg * Math.PI) / 180)];
const fmt = (p: P) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const num = (s: string, d: number) => { const n = parseFloat(s.replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : d; };
const show = (n: number) => String(Math.round(n * 100) / 100).replace('-', '−').replace('.', ',');

function Svg({ vb, children }: { vb: string; children: ReactNode }) {
  return <svg viewBox={vb} width="100%" direction="ltr" style={{ direction: 'ltr', unicodeBidi: 'isolate' }} role="img"><g fontFamily="Amiri, serif" fontSize={21} fill={INK}>{children}</g></svg>;
}
const Poly = ({ p, fill = FILL }: { p: P[]; fill?: string }) => <polygon points={p.map(fmt).join(' ')} fill={fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />;
const Seg = ({ a, b, dash, w = SW, c = INK }: { a: P; b: P; dash?: boolean; w?: number; c?: string }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeDasharray={dash ? '6 5' : undefined} strokeLinecap="round" />;
const Txt = ({ p, t, pt, anchor = 'middle', size }: { p: P; t: string; pt?: boolean; anchor?: 'start' | 'middle' | 'end'; size?: number }) =>
  t ? <text x={p[0]} y={p[1] + 7} textAnchor={anchor} fontStyle={pt ? 'italic' : undefined} fontWeight={pt ? 700 : undefined} fill={pt ? BLUE : INK} fontSize={size}>{t}</text> : null;
/** Point letter, pushed away from `c` (usually the figure's center). */
const Lab = ({ p, c, t, d = 18 }: { p: P; c: P; t: string; d?: number }) => <Txt p={add(p, mul(norm(sub(p, c)), d))} t={t} pt />;
/** Length written next to a side, on the outer side. */
const Side = ({ a, b, c, t }: { a: P; b: P; c: P; t: string }) => {
  if (!t) return null; const m = mid(a, b), u = norm(sub(m, c)); const d = 13 + 24 * Math.abs(u[0]);
  return <Txt p={add(m, mul(u, d))} t={t} />;
};
const Dot = ({ p, r = 3.2 }: { p: P; r?: number }) => <circle cx={p[0]} cy={p[1]} r={r} fill={INK} />;
const Tick = ({ a, b, n = 1 }: { a: P; b: P; n?: number }) => {
  const m = mid(a, b), u = norm(sub(b, a)), v: P = [-u[1], u[0]];
  return <>{Array.from({ length: n }, (_, i) => { const c = add(m, mul(u, (i - (n - 1) / 2) * 6)); return <Seg key={i} a={add(c, mul(v, 6))} b={sub(c, mul(v, 6))} w={2} />; })}</>;
};
const Par = ({ a, b, n = 1 }: { a: P; b: P; n?: number }) => {
  const m = mid(a, b), u = norm(sub(b, a)), v: P = [-u[1], u[0]];
  return <>{Array.from({ length: n }, (_, i) => { const c = add(m, mul(u, (i - (n - 1) / 2) * 8)); return <polyline key={i} points={[add(sub(c, mul(u, 5)), mul(v, 5)), c, sub(sub(c, mul(u, 5)), mul(v, 5))].map(fmt).join(' ')} fill="none" stroke={INK} strokeWidth={2} />; })}</>;
};
const Right = ({ v, a, b, s = 12 }: { v: P; a: P; b: P; s?: number }) => {
  const u = mul(norm(sub(a, v)), s), w = mul(norm(sub(b, v)), s);
  return <polyline points={[add(v, u), add(add(v, u), w), add(v, w)].map(fmt).join(' ')} fill="none" stroke={INK} strokeWidth={1.8} />;
};
const Arc = ({ v, a, b, r = 26, label, lr = 42 }: { v: P; a: P; b: P; r?: number; label?: string; lr?: number }) => {
  const u = norm(sub(a, v)), w = norm(sub(b, v)), cr = u[0] * w[1] - u[1] * w[0], bis = norm(add(u, w));
  return <><path d={`M${fmt(add(v, mul(u, r)))} A${r} ${r} 0 0 ${cr > 0 ? 1 : 0} ${fmt(add(v, mul(w, r)))}`} fill="none" stroke={INK} strokeWidth={1.8} />
    {label && <Txt p={add(v, mul(bis, lr))} t={label} size={17} />}</>;
};
type R = (l: string[], v: string[]) => ReactElement;

/* ---------- triangles ---------- */
const triangle: R = (l, v) => { const A: P = [150, 28], B: P = [28, 190], C: P = [232, 190], c = cen([A, B, C]);
  return <Svg vb="0 -12 260 247"><Poly p={[A, B, C]} /><Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} />
    <Side a={A} b={B} c={c} t={v[0]} /><Side a={B} b={C} c={c} t={v[1]} /><Side a={A} b={C} c={c} t={v[2]} /></Svg>; };
const rightTriangle: R = (l, v) => { const T: P = [80, 60], Rr: P = [80, 280], S: P = [245, 280], c = cen([T, Rr, S]);
  return <Svg vb="0 0 290 335"><Poly p={[T, Rr, S]} /><Right v={Rr} a={T} b={S} />
    <Txt p={[80, 40]} t={l[0]} pt /><Txt p={[56, 304]} t={l[1]} pt /><Txt p={[256, 304]} t={l[2]} pt />
    <Side a={T} b={Rr} c={c} t={v[0]} /><Side a={Rr} b={S} c={c} t={v[1]} /><Side a={T} b={S} c={c} t={v[2]} /></Svg>; };
const isosceles: R = (l, v) => { const A: P = [130, 28], B: P = [40, 190], C: P = [220, 190], c = cen([A, B, C]);
  return <Svg vb="0 -12 260 247"><Poly p={[A, B, C]} /><Tick a={A} b={B} /><Tick a={A} b={C} /><Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} />
    <Side a={A} b={B} c={c} t={v[0]} /><Side a={B} b={C} c={c} t={v[1]} /></Svg>; };
const equilateral: R = (l, v) => { const B: P = [35, 190], C: P = [225, 190], A: P = [130, 25.4], c = cen([A, B, C]);
  return <Svg vb="0 -12 260 247"><Poly p={[A, B, C]} /><Tick a={A} b={B} /><Tick a={B} b={C} /><Tick a={A} b={C} /><Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} />
    <Side a={B} b={C} c={c} t={v[0]} /></Svg>; };

/* ---------- quadrilaterals ---------- */
const rectangle: R = (l, v) => { const A: P = [50, 170], B: P = [230, 170], C: P = [230, 50], D: P = [50, 50], c = cen([A, B, C, D]);
  return <Svg vb="0 0 300 225"><Poly p={[A, B, C, D]} /><Right v={A} a={B} b={D} /><Right v={B} a={A} b={C} /><Right v={C} a={B} b={D} /><Right v={D} a={A} b={C} />
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} /><Lab p={D} c={c} t={l[3]} /><Side a={A} b={B} c={c} t={v[0]} /><Side a={B} b={C} c={c} t={v[1]} /></Svg>; };
const square: R = (l, v) => { const A: P = [70, 180], B: P = [210, 180], C: P = [210, 40], D: P = [70, 40], c = cen([A, B, C, D]);
  return <Svg vb="0 0 280 230"><Poly p={[A, B, C, D]} /><Right v={A} a={B} b={D} /><Right v={B} a={A} b={C} /><Right v={C} a={B} b={D} /><Right v={D} a={A} b={C} />
    <Tick a={A} b={B} /><Tick a={B} b={C} /><Tick a={C} b={D} /><Tick a={D} b={A} />
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} /><Lab p={D} c={c} t={l[3]} /><Side a={A} b={B} c={c} t={v[0]} /></Svg>; };
const parallelogram: R = (l, v) => { const A: P = [30, 180], B: P = [190, 180], C: P = [240, 50], D: P = [80, 50], c = cen([A, B, C, D]);
  return <Svg vb="0 0 290 230"><Poly p={[A, B, C, D]} /><Par a={A} b={B} /><Par a={D} b={C} /><Par a={A} b={D} n={2} /><Par a={B} b={C} n={2} />
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} /><Lab p={D} c={c} t={l[3]} /><Side a={A} b={B} c={c} t={v[0]} /><Side a={A} b={D} c={c} t={v[1]} /></Svg>; };
const rhombus: R = (l, v) => { const A: P = [130, 32], B: P = [235, 118], C: P = [130, 204], D: P = [25, 118], c = cen([A, B, C, D]);
  return <Svg vb="0 0 270 235"><Poly p={[A, B, C, D]} /><Tick a={A} b={B} /><Tick a={B} b={C} /><Tick a={C} b={D} /><Tick a={D} b={A} />
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} d={20} /><Lab p={C} c={c} t={l[2]} /><Lab p={D} c={c} t={l[3]} d={20} /><Side a={A} b={B} c={c} t={v[0]} /></Svg>; };
const trapezoid: R = (l, v) => { const A: P = [30, 180], B: P = [240, 180], C: P = [190, 50], D: P = [80, 50], c = cen([A, B, C, D]), H: P = [80, 180];
  return <Svg vb="0 0 280 230"><Poly p={[A, B, C, D]} /><Par a={A} b={B} /><Par a={D} b={C} />
    {v[2] && <><Seg a={D} b={H} dash w={1.8} /><Right v={H} a={A} b={D} s={10} /><Txt p={[96, 115]} t={v[2]} anchor="start" /></>}
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} /><Lab p={D} c={c} t={l[3]} /><Side a={A} b={B} c={c} t={v[0]} /><Side a={D} b={C} c={c} t={v[1]} /></Svg>; };

/* ---------- circles ---------- */
const O: P = [130, 112], RR = 85;
const circle: R = (l, v) => { const A = pol(O, 30, RR);
  return <Svg vb="0 0 260 225"><circle cx={O[0]} cy={O[1]} r={RR} fill={FILL} stroke={INK} strokeWidth={SW} /><Seg a={O} b={A} /><Dot p={O} /><Dot p={A} />
    <Lab p={O} c={A} t={l[0]} d={16} /><Lab p={A} c={O} t={l[1]} /><Txt p={add(mid(O, A), [0, -15])} t={v[0]} /></Svg>; };
const circleDiameter: R = (l, v) => { const A: P = [O[0] - RR, O[1]], B: P = [O[0] + RR, O[1]];
  return <Svg vb="0 0 260 225"><circle cx={O[0]} cy={O[1]} r={RR} fill={FILL} stroke={INK} strokeWidth={SW} /><Seg a={A} b={B} /><Dot p={O} /><Dot p={A} /><Dot p={B} />
    <Lab p={A} c={O} t={l[0]} /><Lab p={B} c={O} t={l[1]} /><Txt p={[O[0] + 12, O[1] + 18]} t={l[2]} pt /><Txt p={[O[0], O[1] - 16]} t={v[0]} /></Svg>; };
const circleChord: R = (l, v) => { const A = pol(O, 200, RR), B = pol(O, -20, RR), M: P = [O[0], A[1]];
  return <Svg vb="0 0 260 225"><circle cx={O[0]} cy={O[1]} r={RR} fill={FILL} stroke={INK} strokeWidth={SW} /><Seg a={A} b={B} /><Seg a={O} b={M} dash w={1.8} /><Right v={M} a={B} b={O} s={10} /><Dot p={O} /><Dot p={A} /><Dot p={B} /><Dot p={M} />
    <Lab p={A} c={O} t={l[1]} /><Lab p={B} c={O} t={l[2]} /><Txt p={[O[0] + 14, O[1] - 8]} t={l[0]} pt /><Txt p={[M[0] + 14, M[1] + 18]} t={l[3]} pt />
    <Txt p={[O[0] - 40, A[1] + 22]} t={v[0]} /><Txt p={[O[0] - 18, mid(O, M)[1]]} t={v[1]} anchor="end" /></Svg>; };
const inscribed: R = (l, v) => { const A = pol(O, 140, RR), B = pol(O, 220, RR), Cc: P = [O[0] + RR, O[1]];
  return <Svg vb="0 0 260 225"><circle cx={O[0]} cy={O[1]} r={RR} fill={FILL} stroke={INK} strokeWidth={SW} />
    <Seg a={O} b={A} /><Seg a={O} b={B} /><Seg a={Cc} b={A} /><Seg a={Cc} b={B} /><Dot p={O} /><Dot p={A} /><Dot p={B} /><Dot p={Cc} />
    <Arc v={O} a={A} b={B} r={22} label={v[0]} lr={42} /><Arc v={Cc} a={A} b={B} r={30} label={v[1]} lr={54} />
    <Txt p={[O[0] + 12, O[1] + 18]} t={l[0]} pt /><Lab p={A} c={O} t={l[1]} /><Lab p={B} c={O} t={l[2]} /><Lab p={Cc} c={O} t={l[3]} /></Svg>; };

/* ---------- angles and lines ---------- */
const angle: R = (l, v) => { const Vx: P = [60, 175], A: P = [235, 175], th = num(v[0], 55), B = pol(Vx, th, 175);
  return <Svg vb="0 0 270 230"><Seg a={Vx} b={A} /><Seg a={Vx} b={B} /><Dot p={Vx} /><Arc v={Vx} a={A} b={B} r={34} label={v[0]} lr={58} />
    <Txt p={[Vx[0] - 4, Vx[1] + 22]} t={l[0]} pt /><Txt p={add(A, [4, 22])} t={l[1]} pt /><Lab p={B} c={Vx} t={l[2]} /></Svg>; };
const supplementary: R = (l, v) => { const Oo: P = [130, 170], A: P = [20, 170], B: P = [240, 170], th = num(v[0], 60), C = pol(Oo, th, 130);
  return <Svg vb="0 0 260 225"><Seg a={A} b={B} /><Seg a={Oo} b={C} /><Dot p={Oo} /><Arc v={Oo} a={B} b={C} r={34} label={v[0]} lr={58} /><Arc v={Oo} a={A} b={C} r={34} label={v[1]} lr={58} />
    <Txt p={[A[0], 196]} t={l[0]} pt /><Txt p={[Oo[0], 200]} t={l[1]} pt /><Txt p={[B[0], 196]} t={l[2]} pt /><Lab p={C} c={Oo} t={l[3]} /></Svg>; };
const crossing: R = (l, v) => { const Oo: P = [130, 112], A = pol(Oo, 200, 105), C = pol(Oo, 20, 105), B = pol(Oo, 140, 105), D = pol(Oo, -40, 105);
  return <Svg vb="0 0 260 225"><Seg a={A} b={C} /><Seg a={B} b={D} /><Dot p={Oo} />
    <Arc v={Oo} a={A} b={B} r={30} label={v[0]} lr={52} /><Arc v={Oo} a={C} b={D} r={30} label={v[1]} lr={52} />
    <Lab p={A} c={Oo} t={l[0]} /><Lab p={B} c={Oo} t={l[1]} /><Lab p={C} c={Oo} t={l[2]} /><Lab p={D} c={Oo} t={l[3]} /><Txt p={[Oo[0] + 6, Oo[1] + 24]} t={l[4]} pt /></Svg>; };
const parallels: R = (l, v) => { const P1: P = [110, 70], Q: P = [170, 160], T0 = sub(P1, mul(sub(Q, P1), 0.45)), T1 = add(Q, mul(sub(Q, P1), 0.45));
  return <Svg vb="0 0 270 235"><Seg a={[20, 70]} b={[240, 70]} /><Seg a={[20, 160]} b={[240, 160]} /><Seg a={T0} b={T1} /><Par a={[20, 70]} b={[240, 70]} /><Par a={[20, 160]} b={[240, 160]} />
    <Dot p={P1} /><Dot p={Q} /><Txt p={[256, 70]} t={v[0]} size={17} /><Txt p={[256, 160]} t={v[1]} size={17} /><Txt p={add(T0, [-6, -13])} t={v[2]} size={17} />
    <Txt p={[P1[0] - 16, P1[1] - 16]} t={l[0]} pt /><Txt p={[Q[0] - 16, Q[1] - 16]} t={l[1]} pt />
    {v[3] && <Arc v={P1} a={add(P1, [1, 0])} b={Q} r={26} label={v[3]} lr={44} />}{v[4] && <Arc v={Q} a={add(Q, [1, 0])} b={T1} r={26} label={v[4]} lr={44} />}</Svg>; };
const thales: R = (l, v) => { const A: P = [130, 22], B: P = [28, 195], C: P = [232, 195], M = lerp(A, B, 0.42), N = lerp(A, C, 0.42), c = cen([A, B, C]);
  return <Svg vb="0 -10 262 250"><Poly p={[A, B, C]} /><Seg a={M} b={N} /><Par a={M} b={N} /><Par a={B} b={C} /><Dot p={M} /><Dot p={N} />
    <Lab p={A} c={c} t={l[0]} /><Lab p={B} c={c} t={l[1]} /><Lab p={C} c={c} t={l[2]} /><Txt p={add(M, [-16, -4])} t={l[3]} pt /><Txt p={add(N, [16, -4])} t={l[4]} pt />
    <Side a={A} b={M} c={c} t={v[0]} /><Side a={M} b={B} c={c} t={v[1]} /><Side a={A} b={N} c={c} t={v[2]} /><Side a={N} b={C} c={c} t={v[3]} />
    <Txt p={add(mid(M, N), [0, 17])} t={v[4]} /><Side a={B} b={C} c={c} t={v[5]} /></Svg>; };
const butterfly: R = (l, v) => { const A: P = [130, 108], B: P = [55, 40], C: P = [205, 40], M = add(A, mul(sub(A, B), 0.65)), N = add(A, mul(sub(A, C), 0.65)), t1 = cen([A, B, C]), t2 = cen([A, M, N]);
  return <Svg vb="0 0 262 215"><Poly p={[A, B, C]} fill={FILL} /><Poly p={[A, M, N]} fill={FILL2} /><Par a={B} b={C} /><Par a={N} b={M} /><Dot p={A} />
    <Txt p={[A[0], A[1] - 14]} t={l[0]} pt /><Lab p={B} c={t1} t={l[1]} /><Lab p={C} c={t1} t={l[2]} /><Lab p={M} c={t2} t={l[3]} /><Lab p={N} c={t2} t={l[4]} />
    <Side a={B} b={A} c={t1} t={v[0]} /><Side a={A} b={M} c={t2} t={v[1]} /><Side a={C} b={A} c={t1} t={v[2]} /><Side a={A} b={N} c={t2} t={v[3]} /><Side a={B} b={C} c={t1} t={v[4]} /><Side a={N} b={M} c={t2} t={v[5]} /></Svg>; };

/* ---------- axes ---------- */
const numberLine: R = (_l, v) => {
  let lo = Math.floor(num(v[0], -5)), hi = Math.ceil(num(v[1], 5)); if (hi <= lo) hi = lo + 1; if (hi - lo > 30) hi = lo + 30;
  const x0 = 34, x1 = 478, sx = (n: number) => x0 + ((n - lo) / (hi - lo)) * (x1 - x0), every = hi - lo > 14 ? 2 : 1;
  const pts = [...v[2].matchAll(/([^\s:;]+)\s*:\s*(-?[\d.,−]+)/g)].map((m) => ({ name: m[1], n: num(m[2], 0) }));
  return <Svg vb="0 0 520 100"><Seg a={[18, 56]} b={[500, 56]} /><polyline points="490,48 502,56 490,64" fill="none" stroke={INK} strokeWidth={2} />
    {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => <g key={n}><Seg a={[sx(n), 49]} b={[sx(n), 63]} w={1.8} />{(n - lo) % every === 0 && <Txt p={[sx(n), 80]} t={show(n)} size={17} />}</g>)}
    {pts.map((p, i) => <g key={i}><circle cx={sx(Math.min(hi, Math.max(lo, p.n)))} cy={56} r={4.5} fill={BLUE} /><Txt p={[sx(Math.min(hi, Math.max(lo, p.n))), 28]} t={p.name} pt /></g>)}</Svg>;
};
const coordPlane: R = (_l, v) => {
  const Rn = Math.max(1, Math.min(12, Math.round(num(v[0], 5)))), u = 120 / Rn, o = 150, X = (x: number) => o + x * u, Y = (y: number) => o - y * u, step = Math.ceil(Rn / 6);
  const pts = [...v[1].matchAll(/([^\s(),;]+)\(\s*(-?[\d.,−]+)\s*;\s*(-?[\d.,−]+)\s*\)/g)].map((m) => ({ n: m[1], x: num(m[2], 0), y: num(m[3], 0) }));
  const ln = /y\s*=\s*(-?[\d.,]*)\s*x\s*(?:([+-])\s*([\d.,]+))?/.exec(v[2].replace('−', '-')); let line: [P, P] | null = null;
  if (ln) { const a = ln[1] === '' ? 1 : ln[1] === '-' ? -1 : num(ln[1], 1), b = ln[3] ? (ln[2] === '-' ? -1 : 1) * num(ln[3], 0) : 0; line = [[X(-Rn), Y(-a * Rn + b)], [X(Rn), Y(a * Rn + b)]]; }
  return <Svg vb="0 0 300 300"><defs><clipPath id="cp"><rect x={o - 120} y={o - 120} width={240} height={240} /></clipPath></defs>
    {Array.from({ length: 2 * Rn + 1 }, (_, i) => i - Rn).map((n) => <g key={n}><Seg a={[X(n), o - 120]} b={[X(n), o + 120]} w={0.7} c="#B9C6DA" /><Seg a={[o - 120, Y(n)]} b={[o + 120, Y(n)]} w={0.7} c="#B9C6DA" /></g>)}
    <Seg a={[o - 132, o]} b={[o + 132, o]} /><Seg a={[o, o + 132]} b={[o, o - 132]} /><polyline points="270,142 284,150 270,158" fill="none" stroke={INK} strokeWidth={2} /><polyline points="142,30 150,16 158,30" fill="none" stroke={INK} strokeWidth={2} />
    {Array.from({ length: 2 * Rn + 1 }, (_, i) => i - Rn).filter((n) => n !== 0 && n % step === 0).map((n) => <g key={n}><Txt p={[X(n), o + 14]} t={show(n)} size={13} /><Txt p={[o - 14, Y(n)]} t={show(n)} size={13} anchor="end" /></g>)}
    <Txt p={[o - 9, o + 14]} t="O" size={14} pt /><Txt p={[290, 168]} t="x" size={16} pt /><Txt p={[166, 14]} t="y" size={16} pt />
    {line && <g clipPath="url(#cp)"><Seg a={line[0]} b={line[1]} c={BLUE} w={2.4} /></g>}
    {pts.map((p, i) => <g key={i}><circle cx={X(p.x)} cy={Y(p.y)} r={4.5} fill={BLUE} /><Txt p={[X(p.x) + 14, Y(p.y) - 12]} t={p.n} pt /></g>)}</Svg>;
};

/* ---------- solids (cavalier perspective, hidden edges dashed) ---------- */
const box = (A: P, B: P, d: P, hgt: number, l: string[], v: string[], vb: string): ReactElement => {
  const D = add(A, d), Cc = add(B, d), E = add(A, [0, -hgt]), F = add(B, [0, -hgt]), G = add(Cc, [0, -hgt]), H = add(D, [0, -hgt]), c = cen([A, B, Cc, D, E, F, G, H]);
  return <Svg vb={vb}><Poly p={[E, F, G, H]} fill={FILL3} /><Poly p={[B, Cc, G, F]} fill={FILL2} /><Poly p={[A, B, F, E]} fill={FILL} />
    <Seg a={A} b={D} dash w={1.8} /><Seg a={D} b={Cc} dash w={1.8} /><Seg a={D} b={H} dash w={1.8} />
    {[[A, B], [B, Cc], [Cc, G], [B, F], [A, E], [E, F], [F, G], [G, H], [H, E]].map(([a, b], i) => <Seg key={i} a={a as P} b={b as P} />)}
    {[A, B, Cc, D, E, F, G, H].map((p, i) => <Lab key={i} p={p} c={c} t={l[i]} d={16} />)}
    <Txt p={add(mid(A, B), [0, 34])} t={v[0]} /><Txt p={add(mid(B, Cc), [26, 18])} t={v[1]} anchor="start" /><Txt p={add(mid(A, E), [-26, 0])} t={v[2]} anchor="end" /></Svg>;
};
const cube: R = (l, v) => box([40, 190], [165, 190], [60, -40], 125, l, [v[0], '', ''], '0 0 290 240');
const cuboid: R = (l, v) => box([30, 195], [190, 195], [55, -40], 100, l, v, '0 0 300 240');
const prism: R = (l, v) => { const A: P = [30, 190], B: P = [150, 190], C: P = [90, 100], d: P = [75, -45], D = add(A, d), E = add(B, d), F = add(C, d), c = cen([A, B, C, D, E, F]);
  return <Svg vb="0 0 300 245"><Poly p={[A, C, F, D]} fill={FILL3} /><Poly p={[B, E, F, C]} fill={FILL2} /><Poly p={[A, B, C]} fill={FILL} />
    <Seg a={A} b={D} dash w={1.8} /><Seg a={D} b={E} dash w={1.8} />{[[A, B], [B, C], [C, A], [B, E], [C, F], [E, F], [D, F]].map(([a, b], i) => <Seg key={i} a={a as P} b={b as P} />)}
    {[A, B, C, D, E, F].map((p, i) => <Lab key={i} p={p} c={c} t={l[i]} d={16} />)}<Txt p={add(mid(A, B), [0, 34])} t={v[0]} /><Txt p={add(mid(B, E), [24, 14])} t={v[1]} anchor="start" /></Svg>; };
const pyramid: R = (l, v) => { const A: P = [40, 180], B: P = [170, 180], C: P = [230, 145], D: P = [100, 145], S: P = [135, 22], Oo = mid(A, C), c = cen([A, B, C, D, S]);
  return <Svg vb="0 0 300 240"><Poly p={[S, B, C]} fill={FILL2} /><Poly p={[S, A, B]} fill={FILL} />
    <Seg a={S} b={D} dash w={1.8} /><Seg a={A} b={D} dash w={1.8} /><Seg a={D} b={C} dash w={1.8} /><Seg a={S} b={Oo} dash w={1.8} /><Dot p={Oo} r={2.6} />
    {[[S, A], [S, B], [S, C], [A, B], [B, C]].map(([a, b], i) => <Seg key={i} a={a as P} b={b as P} />)}
    <Txt p={[S[0], S[1] - 16]} t={l[0]} pt /><Lab p={A} c={c} t={l[1]} /><Lab p={B} c={c} t={l[2]} /><Lab p={C} c={c} t={l[3]} /><Lab p={D} c={c} t={l[4]} /><Txt p={[Oo[0] + 14, Oo[1] + 14]} t={l[5]} pt />
    <Txt p={[Oo[0] - 10, mid(S, Oo)[1]]} t={v[0]} anchor="end" /><Txt p={add(mid(A, B), [0, 30])} t={v[1]} /></Svg>; };
const cylinder: R = (l, v) => {
  return <Svg vb="0 0 270 240"><path d="M60 52 L60 178 A70 22 0 0 0 200 178 L200 52 Z" fill={FILL} stroke={INK} strokeWidth={SW} /><ellipse cx={130} cy={52} rx={70} ry={22} fill={FILL3} stroke={INK} strokeWidth={SW} />
    <path d="M60 178 A70 22 0 0 1 200 178" fill="none" stroke={INK} strokeWidth={1.8} strokeDasharray="6 5" />
    <Seg a={[130, 52]} b={[200, 52]} dash w={1.8} /><Seg a={[130, 52]} b={[130, 178]} dash w={1.8} /><Dot p={[130, 52]} /><Dot p={[130, 178]} />
    <Txt p={[158, 38]} t={v[0]} /><Txt p={[116, 118]} t={v[1]} anchor="end" /><Txt p={[130, 36]} t={l[0]} pt anchor="end" /><Txt p={[142, 196]} t={l[1]} pt anchor="start" /></Svg>; };
const cone: R = (l, v) => {
  return <Svg vb="0 0 270 240"><path d="M130 28 L55 178 A75 23 0 0 0 205 178 Z" fill={FILL} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M55 178 A75 23 0 0 1 205 178" fill="none" stroke={INK} strokeWidth={1.8} strokeDasharray="6 5" />
    <Seg a={[130, 28]} b={[130, 178]} dash w={1.8} /><Seg a={[130, 178]} b={[205, 178]} dash w={1.8} /><Dot p={[130, 28]} /><Dot p={[130, 178]} />
    <Txt p={[166, 166]} t={v[0]} /><Txt p={[116, 110]} t={v[1]} anchor="end" /><Txt p={[130, 12]} t={l[0]} pt /><Txt p={[116, 196]} t={l[1]} pt anchor="end" /></Svg>; };
const sphere: R = (l, v) => { const Oo: P = [130, 115], A = pol(Oo, 35, 88);
  return <Svg vb="0 0 260 235"><circle cx={Oo[0]} cy={Oo[1]} r={88} fill={FILL} stroke={INK} strokeWidth={SW} /><path d="M42 115 A88 24 0 0 0 218 115" fill="none" stroke={INK} strokeWidth={1.8} />
    <path d="M42 115 A88 24 0 0 1 218 115" fill="none" stroke={INK} strokeWidth={1.8} strokeDasharray="6 5" /><Seg a={Oo} b={A} dash w={1.8} /><Dot p={Oo} /><Dot p={A} />
    <Txt p={[Oo[0] - 14, Oo[1] + 18]} t={l[0]} pt /><Lab p={A} c={Oo} t={l[1]} /><Txt p={add(mid(Oo, A), [4, -16])} t={v[0]} /></Svg>; };

const RENDER: Record<FigId, R> = {
  triangle, 'right-triangle': rightTriangle, isosceles, equilateral, rectangle, square, parallelogram, rhombus, trapezoid,
  circle, 'circle-diameter': circleDiameter, 'circle-chord': circleChord, 'inscribed-angle': inscribed,
  angle, 'supplementary-angles': supplementary, 'crossing-lines': crossing, parallels, thales, 'thales-butterfly': butterfly,
  'number-line': numberLine, 'coord-plane': coordPlane, cube, cuboid, prism, pyramid, cylinder, cone, sphere,
};

/** Draws any figure block; missing letters/measures fall back to the template defaults. */
export function renderFigure(b: { template: FigId; labels: string[]; values: string[] }): ReactElement {
  const m = FIG_META[b.template] ?? FIG_META.triangle;
  return RENDER[m.id](m.labels.map(([, d], i) => b.labels?.[i] ?? d), m.values.map(([, d], i) => b.values?.[i] ?? d));
}
