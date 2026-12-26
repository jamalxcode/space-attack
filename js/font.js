// 5x7 bitmap font (ASCII 32-90), column bytes, LSB on top.
const D = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43'.split(' ');
const cache = new Map();
function sheet(color) {
  let c = cache.get(color);
  if (c) return c;
  c = document.createElement('canvas'); c.width = D.length * 6; c.height = 8;
  const x = c.getContext('2d'); x.fillStyle = color;
  D.forEach((h, i) => { for (let k = 0; k < 5; k++) { const b = parseInt(h.substr(k * 2, 2), 16);
    for (let r = 0; r < 8; r++) if (b >> r & 1) x.fillRect(i * 6 + k, r, 1, 1); } });
  cache.set(color, c); return c;
}
export const textW = (s, size = 1) => (String(s).length * 6 - 1) * size;
export function text(ctx, s, x, y, color = '#fff', size = 1, align = 'left') {
  s = String(s).toUpperCase();
  if (align === 'center') x -= textW(s, size) / 2; else if (align === 'right') x -= textW(s, size);
  x = Math.round(x); y = Math.round(y);
  const sh = sheet(color);
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i) - 32;
    if (k > 0 && k < D.length) ctx.drawImage(sh, k * 6, 0, 5, 8, x + i * 6 * size, y, 5 * size, 8 * size);
  }
}
