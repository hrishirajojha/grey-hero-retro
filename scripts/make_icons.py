import json, math, os
from PIL import Image

OUT = '/app/frontend/public'
M = (242, 167, 27, 255); K = (22, 17, 15, 255); BG = (22, 17, 15, 255)

ICON16 = [
    "......k..k......",
    "..k..kmkkmk..k..",
    "..kmkkmmmmkkmk..",
    "...kmmmmmmmmk...",
    ".kkmmkkkkkmmmkk.",
    "kmmmmkmmmkkmmmmk",
    ".kmmmkmmmmkmmmk.",
    "..kmmkmmmmkmmk..",
    "..kmmkmmmmkmmk..",
    ".kmmmkmmmmkmmmk.",
    "kmmmmkmmmkkmmmmk",
    ".kkmmkkkkkmmmkk.",
    "...kmmmmmmmmk...",
    "..kmkkmmmmkkmk..",
    "..k..kmkkmk..k..",
    "......k..k......",
]


def from_map(rows):
    im = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        assert len(r) == len(rows[0]), (y, r)
        for x, ch in enumerate(r):
            if ch != '.':
                im.putpixel((x, y), {'m': M, 'k': K}[ch])
    return im


def icon32():
    n = 32; c = 15.5
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    def r_of(a): return 13.0 + 2.4 * math.cos(a * 8)
    for y in range(n):
        for x in range(n):
            dx, dy = x - c, y - c; d = math.hypot(dx, dy); a = math.atan2(dy, dx)
            r = r_of(a)
            if d <= r - 2: im.putpixel((x, y), M)
            elif d <= r: im.putpixel((x, y), K)
    # bold pixel "D": 3px strokes, x 10..21, y 9..22
    for y in range(9, 23):
        for x in range(11, 21):
            inner = 14 <= x <= 17 and 12 <= y <= 19
            corner = (x >= 19 and (y <= 9 or y >= 22)) or (x == 20 and (y <= 10 or y >= 21))
            if not inner and not corner: im.putpixel((x, y), K)
    return im


def on_bg(icon, size, scale):
    big = icon.resize((icon.width * scale, icon.height * scale), Image.NEAREST)
    bg = Image.new('RGBA', (size, size), BG)
    o = (size - big.width) // 2
    bg.paste(big, (o, o), big)
    return bg.convert('RGB')


i16 = from_map(ICON16); i32 = icon32()
i16.save(f'{OUT}/favicon-16.png'); i32.save(f'{OUT}/favicon-32.png')
i32.save(f'{OUT}/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32)], append_images=[i16])
on_bg(i32, 180, 5).save(f'{OUT}/apple-touch-icon.png')
on_bg(i32, 192, 5).save(f'{OUT}/icon-192.png')
on_bg(i32, 512, 14).save(f'{OUT}/icon-512.png')
json.dump({
    'name': 'DHISHKYAON!', 'short_name': 'DHISHKYAON', 'start_url': '/', 'display': 'fullscreen', 'orientation': 'landscape',
    'theme_color': '#16110F', 'background_color': '#16110F',
    'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}],
}, open(f'{OUT}/manifest.json', 'w'), indent=2)
ico = Image.open(f'{OUT}/favicon.ico'); print('ico sizes', ico.info.get('sizes'))
prev = Image.new('RGBA', (16 * 12 + 32 * 6 + 20, 32 * 6), (200, 200, 200, 255))
prev.paste(i16.resize((192, 192), Image.NEAREST), (0, 0), i16.resize((192, 192), Image.NEAREST))
prev.paste(i32.resize((192, 192), Image.NEAREST), (212, 0), i32.resize((192, 192), Image.NEAREST))
prev.save('/tmp/icons_prev.png')
