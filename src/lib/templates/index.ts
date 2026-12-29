import type { HeaderKey } from '../schema';

export type TemplateId =
  | 'navy'
  | 'classic'
  | 'black'
  | 'teal-geo'
  | 'olive-gold'
  | 'slate-teal'
  | 'navy-exec';

export type TemplateDef = {
  id: TemplateId;
  label: string;
  /** New header items automatically enabled when switching to this template (if none are shown yet). */
  autoHeader?: HeaderKey[];
};

/** Add a template = add an entry here + its layout in components/ExamPreview.tsx + CSS under .tpl-<id>. */
export const TEMPLATES: readonly TemplateDef[] = [
  { id: 'navy', label: 'إطار كحلي (الافتراضي)' },
  { id: 'classic', label: 'أزرق وأسود' },
  { id: 'black', label: 'أسود عصري' },
  { id: 'teal-geo', label: 'هندسي بترولي (مع علامة دائرية)', autoHeader: ['studentName', 'group', 'day', 'grade'] },
  { id: 'olive-gold', label: 'رسمي زيتوني وذهبي', autoHeader: ['studentName', 'group', 'regNumber', 'grade'] },
  { id: 'slate-teal', label: 'رياضي عصري بترولي', autoHeader: ['studentName', 'group', 'regNumber', 'grade'] },
  { id: 'navy-exec', label: 'موحّد كحلي تنفيذي', autoHeader: ['studentName', 'group', 'day', 'grade', 'remark'] },
] as const;
