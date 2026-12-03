"""Render the Map's zone islands from tools/islands.json into assets/islands/NN.png.

Art: Isometric Fantasy Tiles by Raphael Hatencia (CC-BY 4.0), unpacked into isometric/ (gitignored).
Edit an island in islands.json, then run:  python tools/islands.py

rows: one string per grid row j, tokens per column i. "." = empty, "2g" = 2 blocks high, top tile g (from tiles).
side: tiles for the blocks under the top. props: [i, j, name] stand on that cell.
drips: [i, j, name] hang under that cell; without drips, every other front cell gets one from edge.
"""
import json
import pathlib
import re

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACK = ROOT / 'isometric'
OUT = ROOT / 'assets' / 'islands'
TILE = re.compile(r'^(Grass|Forest|Desert|Dirt|Ground|Water\d|Magma|Volcano|Industrial|Tabletop|Checkerboard|Crates|Cubes)')
cache = {}


def img(name):
    if name not in cache:
        cache[name] = Image.open(PACK / ('Tiles' if TILE.match(name) else 'Props') / f'{name}.png').convert('RGBA')
    return cache[name]


def render(z):
    cells = [{'i': i, 'j': j, 'h': int(t[0]), 'top': z['tiles'][t[1]]}
             for j, row in enumerate(z['rows']) for i, t in enumerate(row.split()) if t != '.']
    cells.sort(key=lambda c: (c['i'] + c['j'], c['i']))
    at = {(c['i'], c['j']): c for c in cells}
    canvas = Image.new('RGBA', (512, 512))
    ox, oy = 256, 200

    def pos(c, lvl):   # top-left of the 32x32 block image at that level
        return ox + (c['i'] - c['j']) * 16 - 16, oy + (c['i'] + c['j']) * 8 - lvl * 16

    def put(name, x, y):
        im = img(name)
        canvas.alpha_composite(im, (round(x), round(y)))

    front = [c for c in cells if (c['i'] + 1, c['j']) not in at or (c['i'], c['j'] + 1) not in at]
    drips = z.get('drips') or [[c['i'], c['j'], z['edge'][k % len(z['edge'])]] for k, c in enumerate(front[::2])]
    for i, j, name in drips:   # first, so the blocks cover their tops
        x, y = pos(at[(i, j)], 0)
        put(name, x, y + 22)
    props = {(i, j): n for i, j, n in z['props']}
    for c in cells:
        for lvl in range(c['h']):
            x, y = pos(c, lvl)
            put(c['top'] if lvl == c['h'] - 1 else z['side'][(c['i'] + c['j'] + lvl) % len(z['side'])], x, y)
        if (c['i'], c['j']) in props:
            im = img(props[(c['i'], c['j'])])
            x, y = pos(c, c['h'] - 1)
            put(props[(c['i'], c['j'])], x - (im.width - 32) / 2, y + 30 - im.height)
    return canvas.crop(canvas.getbbox())


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    zones = json.loads((ROOT / 'tools' / 'islands.json').read_text(encoding='utf8'))
    for n, z in enumerate(zones):
        im = render(z)
        im.save(OUT / f'{n:02d}.png', optimize=True)
        print(f'{n:02d} {z["name"]:<16} {im.size}')
