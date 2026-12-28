"""
Turns the letters of the home page's two solid headlines into outlines and triangles for the 3D scene.
Run it when a headline, its typeface or its width changes. It needs fonttools, brotli, skia-pathops, mapbox_earcut and numpy:
  python scripts/site/letters.py
"""
import json
import math
from pathlib import Path

import mapbox_earcut as earcut
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen

APP = Path(__file__).parents[2] / 'apps/pwa/src'
HEADLINES = 'The WordPress file manager with an undo button Give WordPress an undo button'
# As in site.css: font-stretch 74%, font-weight 850.
font = instancer.instantiateVariableFont(TTFont(APP / 'fonts/anybody-latin.woff2'), {'wdth': 74, 'wght': 850}, overlap=instancer.OverlapMode.REMOVE)
names, glyphs = font.getBestCmap(), font.getGlyphSet()
# How far an outline may be off, in units of the typeface: a quarter of a pixel at 160 pixels.
TOLERANCE = 3

def flatten(name):
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    contours, at = [], None
    for op, args in pen.value:
        if op == 'moveTo':
            contours.append([args[0]]); at = args[0]
        elif op == 'lineTo':
            contours[-1].append(args[0]); at = args[0]
        elif op == 'qCurveTo':
            points = list(args)
            ends = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(points[:-1], points[1:-1])] + [points[-1]]
            for control, end in zip(points[:-1], ends):
                bend = math.hypot(at[0] - 2 * control[0] + end[0], at[1] - 2 * control[1] + end[1])
                steps = max(1, math.ceil(math.sqrt(bend / (4 * TOLERANCE))))
                for i in range(1, steps + 1):
                    t = i / steps
                    contours[-1].append(tuple((1 - t) ** 2 * at[k] + 2 * t * (1 - t) * control[k] + t * t * end[k] for k in (0, 1)))
                at = end
    clean = []
    for contour in contours:
        points = []
        for x, y in contour:
            p = (round(x), round(y))
            if not points or p != points[-1]: points.append(p)
        if points[0] == points[-1]: points.pop()
        clean.append(points)
    return clean

area = lambda c: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1])) / 2
result = {}
for char in sorted(set(HEADLINES) - {' '}):
    contours = flatten(names[ord(char)])
    inside = lambda p, c: sum((a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(c, c[1:] + c[:1])) % 2
    turned = lambda c, left: c if (area(c) > 0) == left else c[::-1]
    depth = [sum(inside(c[0], other) for other in contours if other is not c) for c in contours]
    # Outer contours run anticlockwise, holes clockwise, so the ink is always on the left.
    outers = [turned(c, True) for c, d in zip(contours, depth) if d % 2 == 0]
    holes = [turned(c, False) for c, d in zip(contours, depth) if d % 2]
    rings, triangles, offset = [], [], 0
    for outer in outers:
        group = [outer] + [h for h in holes if inside(h[0], outer)]
        points = np.array([p for c in group for p in c], dtype=np.float64)
        ends = np.cumsum([len(c) for c in group]).astype(np.uint32)
        triangles += [int(i) + offset for i in earcut.triangulate_float64(points, ends)]
        rings += group
        offset += len(points)
    result[char] = {'c': [[v for p in ring for v in p] for ring in rings], 't': triangles}
em = font['head'].unitsPerEm
with open(APP / 'app/letters.json', 'w') as out:
    json.dump({'em': em, 'ascent': font['hhea'].ascent / em, 'glyphs': result}, out, separators=(',', ':'))
print(len(result), 'letters,', sum(len(g['t']) // 3 for g in result.values()), 'triangles')
