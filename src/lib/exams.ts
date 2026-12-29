import { supabase } from './supabase';
import { emptyExam, type Exam } from './schema';
import { upgradeFigure } from './figures/meta';

/** Bump when the stored shape changes incompatibly and add a step to migrate(). */
export const SCHEMA_VERSION = 1;
export type ExamRow = { id: string; name: string; updated_at: string; level: string; school_year: string };
const hv = (e: Exam, key: string) => e.header.find((i) => i.key === key)?.value.trim() ?? '';

const db = () => { const c = supabase(); if (!c) throw new Error('قاعدة البيانات غير مفعّلة'); return c; };
const fail = (e: { message: string }): never => { throw new Error(e.message); };

/** Old saved exams get new fields from the defaults, so adding features never breaks saved data. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const fixBlock = (b: any) => b?.type === 'figure' && 'vertexRight' in b
  ? { type: 'figure', template: 'right-triangle', points: [b.vertexRight, b.vertexBase, b.vertexTop], labels: [b.baseLabel, b.heightLabel, ''] } : b;
export const migrate = (data: Partial<Exam>): Exam => {
  const base = emptyExam();
  const e = { ...base, ...data };
  const existingKeys = new Set((e.header ?? []).map((h) => h.key));
  const missing = base.header.filter((h) => h.key !== 'custom' && !existingKeys.has(h.key)).map((h) => ({ ...h, visible: false }));
  return {
    ...e,
    header: [...(e.header ?? []), ...missing],
    sections: (e.sections ?? []).map((s) => ({ ...s, blocks: s.blocks.map(fixBlock) })),
  };
};

export async function listExams(): Promise<ExamRow[]> {
  const { data, error } = await db().from('exams').select('id,name,updated_at,level,school_year').order('updated_at', { ascending: false }).limit(200);
  if (error) fail(error);
  return data as ExamRow[];
}
export async function loadExam(id: string): Promise<{ id: string; name: string; exam: Exam }> {
  const { data, error } = await db().from('exams').select('id,name,data').eq('id', id).single();
  if (error) fail(error);
  return { id: data!.id, name: data!.name, exam: migrate(data!.data) };
}
/** Insert (no id) or update. Returns the row id. */
export async function saveExam(exam: Exam, name: string, id?: string): Promise<string> {
  const row = { name: name.trim() || exam.title || 'اختبار بدون اسم', data: exam, version: SCHEMA_VERSION, level: hv(exam, 'level'), school_year: hv(exam, 'year') };
  if (id) { const { error } = await db().from('exams').update(row).eq('id', id); if (error) fail(error); return id; }
  const { data, error } = await db().from('exams').insert(row).select('id').single();
  if (error) fail(error);
  return data!.id;
}
export async function deleteExam(id: string) { const { error } = await db().from('exams').delete().eq('id', id); if (error) fail(error); }
