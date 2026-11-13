import glob, json, os
import numpy as np
from PIL import Image, ImageDraw

SRC = '/app/scripts/hero_sprites'
OUT = '/app/frontend/public/assets'
os.makedirs(OUT, exist_ok=True)
STAND_RATIO = 2390 / 2528  # standing hero height / canvas height (same across all source canvases)
FRAMES = [
    '01_idle/hero_idle_01', '01_idle/hero_idle_02',
    *[f'02_run/hero_run_0{i}' for i in range(1, 7)],
    '03_jump/hero_jump_01_rise', '03_jump/hero_jump_02_tuck', '03_jump/hero_jump_03_fall',
    '04_shoot/hero_shoot_01_windup', '04_shoot/hero_shoot_02_punch',
    *[f'05_run_shoot/hero_runshoot_0{i}' for i in range(1, 5)],
    '06_aim/hero_shoot_up', '06_aim/hero_shoot_diag',
    '07_crouch/hero_crouch', '07_crouch/hero_crouch_shoot',
    '08_climb/hero_climb_01', '08_climb/hero_climb_02',
    '09_hit/hero_hurt', '09_hit/hero_knockdown_01', '09_hit/hero_knockdown_02',
    '10_screens/hero_victory', '10_screens/hero_front', '10_screens/hero_front_point',
]
BIG = ['10_screens/hero_victory', '10_screens/hero_front', '10_screens/hero_front_point']


def remove_bg(im):
    a = np.array(im.convert('RGBA')).astype(np.int16)
    rgb = a[:, :, :3]
    near_white = (rgb.min(axis=2) > 222) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 30)
    near_white |= a[:, :, 3] < 30
    m = Image.fromarray((near_white * 255).astype(np.uint8), 'L')
    pad = Image.new('L', (m.width + 2, m.height + 2), 255)
    pad.paste(m, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    bg = np.array(pad)[1:-1, 1:-1] == 128
    a[:, :, 3] = np.where(bg, 0, 255)
    return a.astype(np.uint8)


def downscale(arr, scale):
    h, w = arr.shape[:2]
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    # nearest-neighbour sampling at block centres
    xs = np.clip(((np.arange(nw) + 0.5) / scale).astype(int), 0, w - 1)
    ys = np.clip(((np.arange(nh) + 0.5) / scale).astype(int), 0, h - 1)
    return arr[ys][:, xs]


def process(name, target_h):
    im = Image.open(f'{SRC}/{name}.png')
    scale = target_h / (im.height * STAND_RATIO)
    mid = downscale(np.array(im.convert('RGBA')), scale * 4)
    a = remove_bg(Image.fromarray(mid, 'RGBA'))
    s = downscale(a, 0.25)
    s[:, :, 3] = np.where(s[:, :, 3] > 127, 255, 0)
    ys, xs = np.where(s[:, :, 3] > 0)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    s = s[y0:y1 + 1, x0:x1 + 1]
    h = s.shape[0]
    alpha = s[:, :, 3] > 0
    band = alpha[int(h * 0.82):]
    cols = np.where(band.any(axis=0))[0]
    if 'knockdown' in name:
        ax = s.shape[1] / 2
    else:
        ax = (cols.min() + cols.max() + 1) / 2
    return s, ax


def main():
    items = []
    for n in FRAMES:
        items.append((n.split('/')[1], *process(n, 64)))
    for n in BIG:
        items.append((n.split('/')[1] + '_big', *process(n, 150)))
    # shared canvas per size class: feet baseline at bottom, anchor centred
    def cell(group):
        left = max(int(np.ceil(ax)) for _, s, ax in group)
        right = max(int(np.ceil(s.shape[1] - ax)) for _, s, ax in group)
        height = max(s.shape[0] for _, s, ax in group)
        return left, right, height
    small = [i for i in items if not i[0].endswith('_big')]
    big = [i for i in items if i[0].endswith('_big')]
    frames = {}
    cells = []
    for group in (small, big):
        L, R, H = cell(group)
        L = R = max(L, R)
        cw = L + R
        for nm, s, ax in group:
            c = np.zeros((H, cw, 4), np.uint8)
            ox = int(round(L - ax))
            oy = H - s.shape[0]
            c[oy:oy + s.shape[0], ox:ox + s.shape[1]] = s
            cells.append((nm, c))
    # pack in rows
    atlas_w = 1024
    x = y = rowh = 0
    pos = []
    for nm, c in cells:
        h, w = c.shape[:2]
        if x + w > atlas_w:
            x, y, rowh = 0, y + rowh + 1, 0
        pos.append((nm, x, y, w, h))
        x += w + 1
        rowh = max(rowh, h)
    atlas_h = y + rowh
    atlas = np.zeros((atlas_h, atlas_w, 4), np.uint8)
    for (nm, x, y, w, h), (_, c) in zip(pos, cells):
        atlas[y:y + h, x:x + w] = c
        frames[nm] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
                      'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}}
    img = Image.fromarray(atlas, 'RGBA')
    q = img.quantize(colors=255, method=Image.Quantize.FASTOCTREE)
    q.save(f'{OUT}/hero_atlas.png', optimize=True)
    json.dump({'frames': frames, 'meta': {'image': 'hero_atlas.png', 'size': {'w': atlas_w, 'h': atlas_h}, 'scale': 1}},
              open(f'{OUT}/hero_atlas.json', 'w'))
    print('atlas', atlas_w, atlas_h, os.path.getsize(f'{OUT}/hero_atlas.png'), 'bytes')
    for nm, c in cells:
        print(nm, c.shape[1], c.shape[0])


main()
