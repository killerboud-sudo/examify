import type { CSSProperties } from 'react';
import { fontStack } from './fonts';
import type { Style } from './schema';
export const sty = (s?: Style): CSSProperties | undefined =>
  s ? { fontFamily: s.font ? fontStack(s.font) : undefined, fontSize: s.size ? `${s.size}pt` : undefined, fontWeight: s.bold ? 700 : undefined } : undefined;
