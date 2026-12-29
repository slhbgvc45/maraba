"""Adds the Latin Extended-A letters Caprasimo lacks (Turkish, Polish, Czech...), built from its own
shapes. Caprasimo is under the SIL Open Font License 1.1; so is this file's output."""
import math, unicodedata, sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.subset import Subsetter, Options
D = 'node_modules/@fontsource/caprasimo/files/caprasimo-%s-400-normal.woff2'
F = [TTFont(D % s) for s in ('latin', 'latin-ext', 'extra')]
base = F[0]
def src(cp):
    for f in F:
        n = f.getBestCmap().get(cp)
        if n: return f.getGlyphSet(), n
def box(cp):
    gs, n = src(cp); p = BoundsPen(gs); gs[n].draw(p); return p.bounds
MARK = {0x300: 0x60, 0x301: 0xB4, 0x302: 0x2C6, 0x303: 0x2DC, 0x304: 0x2C9, 0x306: 0x2D8, 0x307: 0x2D9, 0x308: 0xA8, 0x30A: 0x2DA, 0x30B: 0x2DD, 0x30C: 0x2C7, 0x327: 0xB8, 0x326: 0xB8, 0x328: 0x2DB}
capH, xH = box(ord('H'))[3], box(ord('x'))[3]
glyf, hmtx, order, new = base['glyf'], base['hmtx'], base.getGlyphOrder(), {}
def add(cp, parts, like):
    pen = TTGlyphPen(None)
    for c, m in parts:
        gs, n = src(c); r = DecomposingRecordingPen(gs); gs[n].draw(r); r.replay(TransformPen(pen, m))
    name = 'u%04X' % cp
    glyf[name] = pen.glyph(); g = glyf[name]; g.recalcBounds(glyf)
    hmtx[name] = (hmtx[src(like)[1]][0], g.xMin); new[cp] = name
I = (1, 0, 0, 1, 0, 0)
for cp in list(range(0x100, 0x180)) + [0x218, 0x219, 0x21A, 0x21B, 0x1E9E]:
    ch = chr(cp)
    if F[0].getBestCmap().get(cp): continue
    if F[1].getBestCmap().get(cp): continue
    if ch == 'Đ': add(cp, [(0xD0, I)], 0xD0); continue
    if ch in 'Łł':
        b = ord('L' if ch == 'Ł' else 'l'); x = box(b); h = box(ord('-')); a = math.radians(24); s = 2.1 if ch == 'Ł' else 1.75
        cx = x[0] + (x[2] - x[0]) * (.32 if ch == 'Ł' else .5); cy = capH * .5
        c, d, t = math.cos(a) * s, math.sin(a) * s, .75 / s; hx, hy = (h[0] + h[2]) / 2, (h[1] + h[3]) / 2
        add(cp, [(b, I), (ord('-'), (c, d, -d * t, c * t, cx - hx * c + hy * d * t, cy - hx * d - hy * c * t))], b); continue
    if ch == 'đ':
        x = box(ord('d')); h = box(ord('-')); add(cp, [(ord('d'), I), (ord('-'), (1.5, 0, 0, .6, x[2] - h[2] * 1.5 + 70, (capH + xH) / 2 - (h[1] + h[3]) * .3 + 25))], ord('d')); continue
    d = unicodedata.normalize('NFD', ch)
    if len(d) != 2 or ord(d[1]) not in MARK or ch in 'ďľťĽ': continue
    b, m = d[0], MARK[ord(d[1])]
    if b == 'i' and cp not in (0x12F,): b = 'ı'
    if b == 'j' or not src(ord(b)) or not src(m): continue
    x, k = box(ord(b)), box(m)
    dx = (x[0] + x[2]) / 2 - (k[0] + k[2]) / 2
    if m == 0x2DB: dx = x[2] - k[2] - 10
    dy = 0 if m in (0xB8, 0x2DB) else max(x[3], xH) - xH
    add(cp, [(ord(b), I), (m, (1, 0, 0, 1, dx, dy))], ord(b))
for t in base['cmap'].tables:
    if t.isUnicode(): t.cmap.update(new)
base.setGlyphOrder(list(dict.fromkeys(order + list(new.values()))))
base['maxp'].numGlyphs = len(base.getGlyphOrder())
o = Options(); o.flavor = 'woff2'; o.layout_features = []
s = Subsetter(o); s.populate(unicodes=list(new)); s.subset(base)
base.flavor = 'woff2'; base.save('public/fonts/caprasimo-more-400-normal.woff2')
print(len(new), ''.join(map(chr, new)))
