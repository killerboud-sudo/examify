const PALETTE = ['#7a2e2e', '#2f4a6b', '#3d5c3a', '#6b4a2a', '#4b3a63', '#8a6a2b', '#2b5a5a', '#5c2f4a'];
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return Math.abs(h); };
/** Stable look of a book from its id: color, width, height. */
export function bookLook(id: string) {
  const h = hash(id);
  return { color: PALETTE[h % PALETTE.length], w: 38 + (h >> 3) % 20, h: 150 + (h >> 7) % 42 };
}
