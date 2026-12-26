// Pixel art: only the left half is drawn, the right half is mirrored.
const ART = {
  ship: [`
.......W
.......W
......WW
......WC
......WC
.....WWC
A....WCC
A...WWCC
W...WWWW
W..BWWAW
WW.BWAAW
WWBWWAWW
WWWWWWWW
WW.WW.AA
W...A.AO
....A..O`],
  drone: [`
...A....
....A...
.....ABB
....BBBB
....BWKB
CC..BBBB
CCC.AAAA
CCCCBBBB
.CCCAAAA
..CCBBBB
.C..AAAA
C....BBB
.....AAA
.......A`, `
..A.....
...A....
....AABB
....BBBB
....BWKB
....BBBB
...CAAAA
..CCBBBB
.CCCAAAA
CCCCBBBB
CCC.AAAA
CC...BBB
C....AAA
.......A`],
  moth: [`
.....A..
......A.
A.....AA
AA..AWKA
AAA.AAAA
ABAAAAAA
ABBAACCC
ABBBACCC
.ABBACCC
..AAACCC
.AAAA.CC
ABBA..CC
ABA....C
AA......`, `
......A.
......A.
......AA
.A..AWKA
.AA.AAAA
.ABAAAAA
.ABBACCC
.ABBACCC
.ABBACCC
..AAACCC
..AAA.CC
.ABA..CC
.AA....C
.A......`],
  warden: [`
..A.....
.AA...BB
.A...BBB
AA..BBBB
A..BBWWB
AA.BBKWB
AAABBBBB
AACCBBBB
ACCCCAAA
ACCC.CAA
AAC..CCA
.AA..CCC
.AAA..CC
..AA..AC
...A..A.
......A.`, `
.A......
.A....BB
AA...BBB
A...BBBB
AA.BBWWB
AA.BBWKB
AAABBBBB
.ACCBBBB
.ACCCAAA
.ACC.CAA
.AAC.CCA
..AA.CCC
..AA..CC
...A..AC
..AA.A..
.....A..`],
  mini: [`
...A
..AB
CABW
CCAB
.CAA
C..A`, `
...A
C.AB
CABW
.CAB
.CAA
...A`],
  ufo: [`
......WW
....WWCC
...WCCCC
..AAAAAA
.ABBABBA
AAAAAAAA
.OOAAOOA
...WW...`],
  mother: [`
.............AAA
...........AAABB
..........AABBBB
.A.......AABBCCC
.A......AABBCWWW
AA.....AABBBCWKK
AA...AAABBBBCWKK
AAAAAABBBBBBCWWW
ABBBBBBBCBBBBCCC
ABBCCBBBCCBBBBBB
ABBCCBBBBCCBBBBB
AABBBBAABBBCCCCC
.AAAAAAAABBBBBBB
..OO..OAAAABBAAB
..OO..OO.AAAAWWA
...O...O..AA.WWA
...........A..OO
..............OO`],
};
export const PALETTES = [
  { A: '#ffd23f', B: '#3b7cff', C: '#7ff6ff' }, { A: '#ff4d6d', B: '#ffffff', C: '#4d6bff' },
  { A: '#35e58c', B: '#ffe14d', C: '#ff7a3d' }, { A: '#c77dff', B: '#4cf0ff', C: '#ff5fd2' },
  { A: '#ff9f1c', B: '#e71d36', C: '#fff3b0' }, { A: '#7cff6b', B: '#1e8a5a', C: '#d7ffd0' },
  { A: '#ff70a6', B: '#7030ff', C: '#ffd670' }, { A: '#9ad7ff', B: '#5468ff', C: '#ffffff' },
];
const SHIP = { A: '#ff3b5c', B: '#4d7dff', C: '#59e3ff' };
const CAPTIVE = { A: '#ffffff', B: '#8a0022', C: '#ffb3c1', W: '#ff3b5c' };
const cache = new Map();
export function sprite(name, pal = 0, frame = 0, flash = false) {
  const fr = ART[name === 'captive' ? 'ship' : name], f = frame % fr.length, key = `${name}|${pal}|${f}|${flash}`;
  let s = cache.get(key);
  if (s) return s;
  const P = { W: '#ffffff', K: '#160a2c', O: '#ffa62b',
    ...(name === 'ship' ? SHIP : name === 'captive' ? CAPTIVE : PALETTES[pal % PALETTES.length]) };
  const rows = fr[f].trim().split('\n').map(r => r + [...r].reverse().join(''));
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d'), px = [];
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '.') return;
    const col = flash ? '#ffffff' : P[ch]; x.fillStyle = col; x.fillRect(i, j, 1, 1);
    px.push([i - c.width / 2 + .5, j - c.height / 2 + .5, col]); }));
  s = { c, px, w: c.width, h: c.height }; cache.set(key, s); return s;
}
export function draw(ctx, s, x, y, scale = 2, ang = 0) {
  const w = s.w * scale, h = s.h * scale;
  if (Math.abs(ang) < .02) { ctx.drawImage(s.c, Math.round(x - w / 2), Math.round(y - h / 2), w, h); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(s.c, -w / 2, -h / 2, w, h); ctx.restore();
}
