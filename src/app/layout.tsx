import type { Metadata } from 'next';
import { Amiri, Noto_Naskh_Arabic, Scheherazade_New, Cairo, Tajawal, Reem_Kufi } from 'next/font/google';
import localFont from 'next/font/local';
import 'katex/dist/katex.min.css';
import './globals.css';

// next/font needs literal options (no spread / shared variables), so each font is spelled out.
const amiri = Amiri({ subsets: ['arabic', 'latin'], weight: ['400', '700'], display: 'swap', variable: '--f-amiri' });
const naskh = Noto_Naskh_Arabic({ subsets: ['arabic', 'latin'], display: 'swap', variable: '--f-naskh' });
const sch = Scheherazade_New({ subsets: ['arabic', 'latin'], weight: ['400', '700'], display: 'swap', variable: '--f-sch' });
const cairo = Cairo({ subsets: ['arabic', 'latin'], display: 'swap', variable: '--f-cairo' });
const tajawal = Tajawal({ subsets: ['arabic', 'latin'], weight: ['400', '500', '700'], display: 'swap', variable: '--f-tajawal' });
const reem = Reem_Kufi({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap', variable: '--f-reem' });
const kitab = localFont({ src: '../fonts/tashkeel-kitab.ttf', weight: '400', display: 'swap', variable: '--f-kitab' }); // OFL, see src/fonts/OFL.txt

export const metadata: Metadata = {
  title: 'منشئ الاختبارات (Examify)',
  description: 'حوّل صورة الاختبار إلى وثيقة منسقة قابلة للتعديل',
  openGraph: {
    title: 'منشئ الاختبارات (Examify)',
    description: 'حوّل صورة الاختبار إلى وثيقة منسقة قابلة للتعديل',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const vars = [amiri, naskh, sch, cairo, tajawal, reem, kitab].map((f) => f.variable).join(' ');
  return <html lang="ar" dir="rtl" className={vars}><body>{children}</body></html>;
}
