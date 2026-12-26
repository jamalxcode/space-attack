// Lettering rendered in Blender (satin metal), tinted per colour. Cells are 5x8 units, 6 apart.
import { tinted } from './art.js';
export const textW = (s, size = 1) => (String(s).length * 6 - 1) * size;
export function text(ctx, s, x, y, color = '#fff', size = 1, align = 'left') {
  s = String(s).toUpperCase();
  if (align === 'center') x -= textW(s, size) / 2; else if (align === 'right') x -= textW(s, size);
  const px = size * ctx.getTransform().a, k = px > 6 ? 12 : px > 3 ? 6 : 3; // nearest pre-shrunk copy keeps small text crisp
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 32 && c < 91) { const gx = x + i * 6 * size, o = Math.max(.8, size * .45); ctx.drawImage(tinted('glyph_' + c, '#04030d', false, 5 * k, 8 * k), gx + o, y + o, 5 * size, 8 * size); ctx.drawImage(tinted('glyph_' + c, color, false, 5 * k, 8 * k), gx, y, 5 * size, 8 * size); } }
}
