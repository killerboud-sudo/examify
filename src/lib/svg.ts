/** Sanitize LLM-generated SVG so it is safe to preview, download, and render on canvas. */
export function sanitizeSvg(raw: string): string {
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) {
    throw new Error('لم يُنتج النموذج رسم SVG صالحًا.');
  }
  let svg = match[0];

  // Remove dangerous elements completely
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|applet|link|meta|base)\b[\s\S]*?<\/\1>/gi, '');
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|applet|link|meta|base)\b[^>]*\/?>/gi, '');

  // Strip event handlers (onclick, onload, etc.)
  svg = svg.replace(/\s+on[a-z-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip unsafe URL protocols in href / xlink:href / src
  svg = svg.replace(/\s+(xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (full, _attr, _val, d, s, u) => {
    const target = (d ?? s ?? u ?? '').trim();
    if (target.startsWith('#')) return full; // allow internal <defs> references
    return '';
  });

  // Strip javascript: / @import / external url(...) inside inline style tags
  svg = svg.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, css: string) => {
    const cleaned = css
      .replace(/@import[^;]*;/gi, '')
      .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
    return `<style>${cleaned}</style>`;
  });

  // Ensure XML namespace exists for standalone rendering in <img> and downloads
  svg = svg.replace(/^<svg\b([^>]*)>/i, (_m, attrs: string) => {
    let next = attrs;
    if (!/\bxmlns\s*=/i.test(next)) next += ' xmlns="http://www.w3.org/2000/svg"';
    if (!/\bviewBox\s*=/i.test(next)) {
      const w = next.match(/\bwidth\s*=\s*["']?([\d.]+)/i)?.[1] ?? '400';
      const h = next.match(/\bheight\s*=\s*["']?([\d.]+)/i)?.[1] ?? '300';
      next += ` viewBox="0 0 ${w} ${h}"`;
    }
    return `<svg${next}>`;
  });

  return svg.trim();
}

/** Convert an SVG string to a UTF-8 safe data URL suitable for <img> tags and exam storage. */
export function svgToDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** Extract the intrinsic aspect dimensions of an SVG string. */
export function svgDimensions(svg: string): { width: number; height: number } {
  const vb = svg.match(/\bviewBox\s*=\s*["']\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (vb) {
    const w = parseFloat(vb[1]);
    const h = parseFloat(vb[2]);
    if (w > 0 && h > 0) return { width: w, height: h };
  }
  const w = parseFloat(svg.match(/\bwidth\s*=\s*["']?([\d.]+)/i)?.[1] ?? '400');
  const h = parseFloat(svg.match(/\bheight\s*=\s*["']?([\d.]+)/i)?.[1] ?? '300');
  return { width: w > 0 ? w : 400, height: h > 0 ? h : 300 };
}

/** Safe filename helper for downloads. */
function cleanFileName(name: string, ext: string): string {
  const base = name.trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'diagram';
  return `${base}.${ext}`;
}

export function downloadSvg(svg: string, name: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanFileName(name, 'svg');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Rasterize a standalone SVG to a crisp white-background PNG and download it. */
export async function downloadSvgAsPng(svg: string, name: string, scale = 3): Promise<void> {
  const { width, height } = svgDimensions(svg);
  const maxSide = 2400;
  const factor = Math.min(scale, maxSide / Math.max(width, height));
  const cw = Math.max(1, Math.round(width * factor));
  const ch = Math.max(1, Math.round(height * factor));

  const img = new Image();
  img.decoding = 'async';
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('تعذّر تحويل SVG إلى PNG'));
  });
  img.src = svgToDataUrl(svg);
  await loaded;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذّر إنشاء صورة PNG');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('تعذّر تصدير PNG');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanFileName(name, 'png');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
