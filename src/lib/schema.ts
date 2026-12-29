import { z } from 'zod';
import { FIG_IDS } from './figures/meta';

/**
 * Single source of truth for an exam. AI extraction fills ExamAI; the app adds ids, template, images, page breaks.
 * All AI fields are required (no optionals) so it also works with strict structured outputs (OpenAI).
 * Math is LaTeX, French notation: decimal comma written as {,}  e.g. 0{,}0075
 */
export const TextBlock = z.object({ type: z.literal('text'), text: z.string().describe('Arabic text; inline math between $...$'), bold: z.boolean() });
export const EquationBlock = z.object({ type: z.literal('equation'), latex: z.string() });
export const FigureBlock = z.object({
  type: z.literal('figure'),
  template: z.enum(FIG_IDS),
  labels: z.array(z.string()).describe('point/vertex letters, in the order given by the figure guide'),
  values: z.array(z.string()).describe('measures or names, in the order given by the figure guide; "" when not written'),
});
export const TableBlock = z.object({
  type: z.literal('table'),
  rows: z.array(z.array(z.object({
    text: z.string().describe('cell content; math between $...$'),
    colspan: z.number().describe('1 if not merged'), rowspan: z.number().describe('1 if not merged'),
    header: z.boolean(),
  }))).describe('HTML-style: a merged cell appears once (anchor); the cells it covers are omitted'),
  widths: z.array(z.number()).describe('always []'),
  bordered: z.boolean().describe('true unless the table has no visible borders'),
});
export const AIBlock = z.discriminatedUnion('type', [TextBlock, EquationBlock, FigureBlock, TableBlock]);
export const ImageBlock = z.object({ type: z.literal('image'), src: z.string(), width: z.number(), align: z.enum(['left', 'center', 'right']), wrap: z.boolean() });
export const PageBreakBlock = z.object({ type: z.literal('pagebreak') });

/** Optional per-element typography; unset = inherit the page font. */
export type Style = { font?: string; size?: number; bold?: boolean };
export type Block = (z.infer<typeof AIBlock> | z.infer<typeof ImageBlock> | z.infer<typeof PageBreakBlock>) & { style?: Style };

export type HeaderKey = 'school' | 'directorate' | 'level' | 'duration' | 'day' | 'year' | 'calculator' | 'studentName' | 'group' | 'regNumber' | 'grade' | 'remark' | 'custom';
export type HeaderItem = { id: string; key: HeaderKey; label: string; value: string; visible: boolean; style?: Style };
export const STUDENT_KEYS = ['studentName', 'group', 'regNumber', 'grade', 'remark'] as const;
const HEADER_DEFAULTS: [Exclude<HeaderKey, 'custom' | 'calculator'>, string, string?][] = [
  ['school', 'متوسطة'],
  ['directorate', 'مديرية التربية لولاية'],
  ['level', 'المستوى'],
  ['duration', 'المدة'],
  ['day', 'يوم'],
  ['year', 'السنة الدراسية'],
  ['studentName', 'الاسم واللقب'],
  ['group', 'الفوج / القسم'],
  ['regNumber', 'رقم التسجيل'],
  ['grade', 'العلامة', '.... / 20'],
  ['remark', 'ملاحظة الأستاذ والتقدير'],
];
export const headerItems = (h?: z.infer<typeof ExamAI>['header']): HeaderItem[] => [
  ...HEADER_DEFAULTS.map(([key, label, defVal]) => {
    const isExtra = (STUDENT_KEYS as readonly string[]).includes(key);
    const val = isExtra ? (defVal ?? '') : (h?.[key as keyof z.infer<typeof ExamAI>['header']] as string | undefined) ?? '';
    const visible = isExtra ? false : (key === 'year' ? !!h?.year : true);
    return { id: key, key, label, value: val, visible };
  }),
  { id: 'calculator', key: 'calculator' as const, label: 'يُسمح استخدام الحاسبة', value: '', visible: !!h?.calculatorAllowed },
];

export const ExamAI = z.object({
  header: z.object({
    school: z.string().describe('School name only (after "متوسطة:")'),
    directorate: z.string().describe('Wilaya only (after "مديرية التربية لولاية:")'),
    level: z.string(), duration: z.string(), day: z.string(),
    year: z.string().describe('academic year in normal order, e.g. 2026/2027; empty if absent'),
    calculatorAllowed: z.boolean(),
  }),
  title: z.string(), subtitle: z.string(),
  sections: z.array(z.object({
    title: z.string().describe('e.g. "التمرين الأول" — WITHOUT the points'),
    points: z.number().describe('points of this exercise, 0 if not written'),
    blocks: z.array(AIBlock),
  })),
  footerRight: z.string(), footerLeft: z.string(),
});

export type Section = { id: string; title: string; points: number; breakAfter: boolean; style?: Style; blocks: Block[] };
export type Exam = Omit<z.infer<typeof ExamAI>, 'sections' | 'header'> & { republic: string; ministry: string; header: HeaderItem[]; hidden: string[]; styles: Record<string, Style>; templateId: string; fontFamily: string; fontSize: number; sections: Section[] };

export const DEFAULT_TEMPLATE = 'navy';
const REPUBLIC = 'الجمهورية الجزائرية الديمقراطية الشعبية', MINISTRY = 'وزارة التربية الوطنية';
export const toExam = (ai: z.infer<typeof ExamAI>, templateId = DEFAULT_TEMPLATE): Exam => ({
  ...ai, republic: REPUBLIC, ministry: MINISTRY, header: headerItems(ai.header), styles: {}, hidden: [], templateId, fontFamily: 'amiri', fontSize: 15,
  sections: ai.sections.map((s) => ({ ...s, id: crypto.randomUUID(), breakAfter: false })),
});
export const emptyExam = (): Exam => ({
  templateId: DEFAULT_TEMPLATE, fontFamily: 'amiri', fontSize: 15,
  republic: REPUBLIC, ministry: MINISTRY, header: headerItems(), hidden: [], styles: {},
  title: 'الفرض المحروس الأول', subtitle: '', sections: [], footerRight: '', footerLeft: 'بالتوفيق',
});
