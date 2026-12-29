import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { detectDiagrams, DetectedDiagramSchema, redrawDiagramSvg } from '@/lib/ai/diagrams';
import { enabledProviders } from '@/lib/ai/providers';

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

export async function GET() {
  return NextResponse.json({ enabled: enabledProviders().includes('gemini-helium') });
}

export async function POST(req: Request) {
  if (!(await allowed(req))) {
    return NextResponse.json({ error: 'سجّل الدخول أولًا' }, { status: 401 });
  }
  if (!enabledProviders().includes('gemini-helium')) {
    return NextResponse.json({ error: 'نموذج gemini-helium غير مفعّل (تحقق من مفتاح Gemini API).' }, { status: 400 });
  }

  let body: { action?: string; image?: string; diagram?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 });
  }

  if (!body.image || typeof body.image !== 'string' || !body.image.startsWith('data:image/')) {
    return NextResponse.json({ error: 'الصورة غير صالحة' }, { status: 400 });
  }

  try {
    if (body.action === 'detect') {
      const diagrams = await detectDiagrams(body.image);
      return NextResponse.json({ diagrams });
    }

    if (body.action === 'redraw') {
      const parsed = DetectedDiagramSchema.safeParse(body.diagram);
      if (!parsed.success) {
        return NextResponse.json({ error: 'بيانات الشكل غير مكتملة' }, { status: 400 });
      }
      const result = await redrawDiagramSvg(body.image, parsed.data);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'حدث خطأ أثناء معالجة الشكل' },
      { status: 500 }
    );
  }
}
