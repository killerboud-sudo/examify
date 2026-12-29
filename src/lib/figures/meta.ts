/**
 * Pure data about every figure template (no React): used by the schema (zod enum), the AI prompt, the picker and the edit popover.
 * Add a figure = one entry here + one renderer in registry.tsx.
 */
export const FIG_IDS = [
  'triangle', 'right-triangle', 'isosceles', 'equilateral',
  'rectangle', 'square', 'parallelogram', 'rhombus', 'trapezoid',
  'circle', 'circle-diameter', 'circle-chord', 'inscribed-angle',
  'angle', 'supplementary-angles', 'crossing-lines', 'parallels', 'thales', 'thales-butterfly',
  'number-line', 'coord-plane',
  'cube', 'cuboid', 'prism', 'pyramid', 'cylinder', 'cone', 'sphere',
] as const;
export type FigId = (typeof FIG_IDS)[number];
type F = [name: string, def: string];
export type FigMeta = { id: FigId; name: string; group: string; wide?: boolean; labels: F[]; values: F[] };

const pts = (...l: string[]): F[] => l.map((x) => [`النقطة ${x}`, x]);
const val = (...v: [string, string?][]): F[] => v.map(([n, d]) => [n, d ?? '']);
export const FIG_GROUPS = ['مثلثات', 'رباعيات', 'دوائر', 'زوايا ومستقيمات', 'محاور', 'مجسمات'] as const;

const M = (id: FigId, name: string, group: (typeof FIG_GROUPS)[number], labels: F[], values: F[], wide = false): FigMeta => ({ id, name, group, labels, values, wide });
export const FIG_LIST: FigMeta[] = [
  M('triangle', 'مثلث', 'مثلثات', pts('A', 'B', 'C'), val(['طول AB'], ['طول BC'], ['طول AC'])),
  M('right-triangle', 'مثلث قائم', 'مثلثات', [['الرأس العلوي', 'T'], ['رأس الزاوية القائمة', 'R'], ['رأس القاعدة', 'S']], val(['الارتفاع (RT)', '4 cm'], ['القاعدة (RS)', '3 cm'], ['الوتر (ST)'])),
  M('isosceles', 'مثلث متساوي الساقين', 'مثلثات', pts('A', 'B', 'C'), val(['الساقان AB = AC'], ['القاعدة BC'])),
  M('equilateral', 'مثلث متساوي الأضلاع', 'مثلثات', pts('A', 'B', 'C'), val(['طول الضلع'])),
  M('rectangle', 'مستطيل', 'رباعيات', pts('A', 'B', 'C', 'D'), val(['الطول AB'], ['العرض BC'])),
  M('square', 'مربع', 'رباعيات', pts('A', 'B', 'C', 'D'), val(['طول الضلع'])),
  M('parallelogram', 'متوازي أضلاع', 'رباعيات', pts('A', 'B', 'C', 'D'), val(['طول AB'], ['طول AD'])),
  M('rhombus', 'معين', 'رباعيات', pts('A', 'B', 'C', 'D'), val(['طول الضلع'])),
  M('trapezoid', 'شبه منحرف', 'رباعيات', pts('A', 'B', 'C', 'D'), val(['القاعدة الكبرى AB'], ['القاعدة الصغرى DC'], ['الارتفاع'])),
  M('circle', 'دائرة ونصف قطر', 'دوائر', pts('O', 'A'), val(['نصف القطر', 'r'])),
  M('circle-diameter', 'دائرة وقطر', 'دوائر', pts('A', 'B', 'O'), val(['طول القطر'])),
  M('circle-chord', 'دائرة ووتر', 'دوائر', pts('O', 'A', 'B', 'M'), val(['طول الوتر AB'], ['طول OM'])),
  M('inscribed-angle', 'زاوية مركزية ومحيطية', 'دوائر', pts('O', 'A', 'B', 'C'), val(['الزاوية المركزية', '80°'], ['الزاوية المحيطية', '40°'])),
  M('angle', 'زاوية', 'زوايا ومستقيمات', pts('O', 'A', 'B'), val(['قيس الزاوية', '55°'])),
  M('supplementary-angles', 'زاويتان متجاورتان على مستقيم', 'زوايا ومستقيمات', pts('A', 'O', 'B', 'C'), val(['الزاوية على اليمين', '60°'], ['الزاوية على اليسار'])),
  M('crossing-lines', 'زاويتان متقابلتان بالرأس', 'زوايا ومستقيمات', pts('A', 'B', 'C', 'D', 'O'), val(['الزاوية AOB', '60°'], ['الزاوية COD'])),
  M('parallels', 'مستقيمان متوازيان وقاطع', 'زوايا ومستقيمات', pts('P', 'Q'), val(['اسم المستقيم الأول', '(d₁)'], ['اسم المستقيم الثاني', '(d₂)'], ['اسم القاطع', '(Δ)'], ['الزاوية عند P'], ['الزاوية عند Q'])),
  M('thales', 'طالس (مستقيمان متوازيان في مثلث)', 'زوايا ومستقيمات', pts('A', 'B', 'C', 'M', 'N'), val(['AM'], ['MB'], ['AN'], ['NC'], ['MN'], ['BC'])),
  M('thales-butterfly', 'طالس (شكل الفراشة)', 'زوايا ومستقيمات', pts('A', 'B', 'C', 'M', 'N'), val(['AB'], ['AM'], ['AC'], ['AN'], ['BC'], ['MN'])),
  M('number-line', 'محور الأعداد', 'محاور', [], val(['أصغر عدد', '-5'], ['أكبر عدد', '5'], ['النقاط: اسم:عدد ; ...', 'A:-2;B:3']), true),
  M('coord-plane', 'معلم متعامد ومتجانس', 'محاور', [], val(['المدى (أكبر قيمة مطلقة)', '5'], ['النقاط: A(2;3) B(-1;-2)', 'A(2;3) B(-3;1)'], ['مستقيم: y=2x+1'])),
  M('cube', 'مكعب', 'مجسمات', pts('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'), val(['طول الحرف'])),
  M('cuboid', 'متوازي مستطيلات', 'مجسمات', pts('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'), val(['الطول AB'], ['العرض BC'], ['الارتفاع AE'])),
  M('prism', 'موشور قائم', 'مجسمات', pts('A', 'B', 'C', 'D', 'E', 'F'), val(['طول AB'], ['ارتفاع الموشور BE'])),
  M('pyramid', 'هرم', 'مجسمات', pts('S', 'A', 'B', 'C', 'D', 'O'), val(['الارتفاع SO'], ['طول AB'])),
  M('cylinder', 'أسطوانة', 'مجسمات', pts('O', "O'"), val(['نصف القطر', 'r'], ['الارتفاع', 'h'])),
  M('cone', 'مخروط', 'مجسمات', pts('S', 'O'), val(['نصف القطر', 'r'], ['الارتفاع', 'h'])),
  M('sphere', 'كرة', 'مجسمات', pts('O', 'A'), val(['نصف القطر', 'r'])),
];
export const FIG_META = Object.fromEntries(FIG_LIST.map((m) => [m.id, m])) as Record<FigId, FigMeta>;

export const newFigure = (id: FigId) => ({ type: 'figure' as const, template: id, labels: FIG_META[id].labels.map((l) => l[1]), values: FIG_META[id].values.map((v) => v[1]) });
/** Same shape, new template: keeps the letters already typed, resets the measures. */
export const retemplate = (b: { labels: string[] }, id: FigId) => ({ type: 'figure' as const, template: id, labels: FIG_META[id].labels.map((l, i) => b.labels[i] ?? l[1]), values: FIG_META[id].values.map((v) => v[1]) });
/** Old saved exams stored the right triangle as 5 named fields. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const upgradeFigure = (b: any) => (b?.type === 'figure' && 'vertexTop' in b ? { type: 'figure', template: 'right-triangle', labels: [b.vertexTop, b.vertexRight, b.vertexBase], values: [b.heightLabel, b.baseLabel, ''] } : b);
/** Text for the AI prompt: what each template expects, in order. */
export const figureGuide = () => FIG_LIST.map((m) => `- ${m.id} (${m.name}): labels=[${m.labels.map((l) => l[1]).join(', ')}] values=[${m.values.map((v) => v[0]).join(' | ')}]`).join('\n');

/** Width (mm) of the column a figure takes beside the text; wide figures (number line) span the page instead. */
const MM: Partial<Record<FigId, number>> = { 'coord-plane': 66, cube: 52, cuboid: 56, prism: 56, pyramid: 56, thales: 52, 'thales-butterfly': 52, 'inscribed-angle': 52, parallels: 54 };
export const figWidth = (id: FigId) => MM[id] ?? 46;
