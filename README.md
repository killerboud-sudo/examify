# منشئ الاختبارات (Examify)
Next.js 15 + Vercel AI SDK. صورة اختبار → JSON منظَّم → محرر + معاينة → طباعة PDF.

## تشغيل
```
npm install
cp .env.example .env.local   # أضف مفتاحًا واحدًا على الأقل
npm run dev
```
## النشر على Vercel
ارفع المستودع، ثم أضف متغيرات البيئة (نفس أسماء `.env.example`) من إعدادات المشروع.

## البنية (للتوسّع)
- `src/lib/schema.ts` — مصدر الحقيقة الوحيد لشكل الاختبار (Zod). كل الميزات تقرأ وتكتب هذا الشكل.
- `src/lib/ai/providers.ts` — مزوّد جديد = سطر واحد.
- `src/lib/ai/extract.ts` — تعليمات الاستخراج.
- `src/lib/figures/registry.tsx` — شكل هندسي جديد = عنصر واحد (دالة رسم + قيم افتراضية).
- `src/components/` — المحرر والمعاينة.
- الخطوات التالية المقترحة: تصدير Word (`/api/export/docx`)، حفظ الاختبارات (قاعدة بيانات)، حسابات المستخدمين، قوالب تصميم متعددة.

## قاعدة البيانات (Supabase)
1. أنشئ مشروعًا في supabase.com ثم افتح SQL Editor وشغّل `supabase/schema.sql` (جدول `exams` مع سياسات RLS: كل مستخدم يرى اختباراته فقط).
2. Project Settings > API: انسخ `Project URL` و`anon public key` إلى `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY` (محليًا في `.env.local` وعلى Vercel في Environment Variables).
3. Authentication > URL Configuration: ضع رابط Vercel في `Site URL` وأضف `http://localhost:3000` و`https://YOUR-APP.vercel.app` إلى `Redirect URLs`.
4. الدخول برابط يصل إلى البريد (Email OTP). البريد الافتراضي من Supabase محدود العدد في الساعة؛ للإنتاج اضبط SMTP خاصًا بك.

### الدخول بدون بريد في كل مرة
- بعد أول دخول يتذكّر المتصفح الجلسة، فلا يلزم دخول جديد في كل مرة.
- «دخول» بكلمة مرور: من «إنشاء حساب» مرة واحدة. في Supabase > Authentication > Providers > Email يمكنك إيقاف «Confirm email» إن لم تُرد رسالة تأكيد.
- «الدخول عبر Google» (اختياري): فعّل Google في Authentication > Providers وضع Client ID/Secret من Google Cloud.
- بعد تحديث جدول الاختبارات شغّل `supabase/schema.sql` مرة أخرى (يضيف عمودي المستوى والعام الدراسي).

### بنك الاختبارات (`/bank`)
مكتبة ثلاثية الأبعاد (CSS 3D بدون مكتبات إضافية): رف لكل مستوى، وكتب هي الاختبارات المحفوظة، وذراع جانبي لتغيير العام الدراسي. النقر على كتاب يسحبه ثم يفتحه في قارئ بقلب صفحات (الغلاف ثم صفحات الاختبار الحقيقية). تقسيم الصفحات في القارئ تقريبي (شرائح بحجم A4)، وقد يختلف عن الطباعة الفعلية.
