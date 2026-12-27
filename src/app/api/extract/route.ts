import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { extractExam } from '@/lib/ai/extract';
import { enabledProviders, type ProviderId } from '@/lib/ai/providers';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** When Supabase is configured, only signed-in users may spend AI credits. */
async function allowed(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return true;
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '');
  if (!token) return false;
  const { data, error } = await createClient(url, key).auth.getUser(token);
  return !error && !!data.user;
}

export async function GET() { return NextResponse.json({ providers: enabledProviders() }); }

export async function POST(req: Request) {
  if (!(await allowed(req))) return NextResponse.json({ error: 'سجّل الدخول أولًا' }, { status: 401 });
  const { images, provider } = (await req.json()) as { images?: string[]; provider?: ProviderId };
  if (!images?.length || images.length > 8 || !images.every((i) => i.startsWith('data:image/'))) return NextResponse.json({ error: 'الصورة غير صالحة' }, { status: 400 });
  if (!provider || !enabledProviders().includes(provider)) return NextResponse.json({ error: 'النموذج غير مفعّل' }, { status: 400 });
  try { return NextResponse.json({ exam: await extractExam(provider, images) }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'خطأ غير متوقع' }, { status: 500 }); }
}
