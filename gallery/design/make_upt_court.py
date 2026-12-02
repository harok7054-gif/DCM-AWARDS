"""Bake the original UPT theatre masonry, turned seat and fan pavement into small POT tiles.

Metres in the fan texture use the same stage-local +Z direction as web/upt-stage.js.
The paving is transparent outside its boundary and belongs to the horizontal ground plane.
"""
from pathlib import Path

import numpy as np
from PIL import Image

DEST = Path(__file__).resolve().parents[1] / 'web' / 'assets'
DEST.mkdir(parents=True, exist_ok=True)
RNG = np.random.default_rng(1202)


def soften(x):
    return np.clip(x, 0, 1)


def noise(shape, amplitude):
    return RNG.normal(0, amplitude, shape)


def block_value(row, column, key):
    return np.mod(np.sin(row * 27.14 + column * 68.21 + key) * 19053.74, 1) - .5


def rgba(rgb, alpha):
    values = np.clip(rgb, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack((values, np.rint(255 * soften(alpha)).astype(np.uint8))))


def masonry():
    height, width = 256, 512
    v, u = np.mgrid[0:height, 0:width]
    y = (v + .5) / height * 12
    row = np.floor(y)
    x = (u + .5) / width * 9 + .5 * (row % 2)
    column = np.floor(x) % 9
    x_seam = np.minimum(x % 1, 1 - x % 1) / 9 * 2.2
    y_seam = np.minimum(y % 1, 1 - y % 1) / 12 * 1.1
    joint = np.minimum(x_seam, y_seam)
    coat = soften((joint - .0028) / .0048)
    red = np.array([159, 98, 76]) + block_value(row, column, 2)[..., None] * [24, 19, 15]
    red += block_value(row, column, 29)[..., None] * [9, -2, -5]
    mottling = (noise((height, width), 3.0) + 1.9 * np.sin(u * .33 + np.sin(v * .14) * 2) +
                1.6 * np.cos(v * .51 + np.sin(u * .12)))
    red += (mottling + 6 * np.exp(-((y % 1) - .09) ** 2 / .004))[..., None]
    mortar = np.array([181, 164, 141]) + noise((height, width), 2)[..., None]
    tile = mortar * (1 - coat[..., None]) + red * coat[..., None]
    Image.fromarray(np.uint8(np.clip(tile, 0, 255))).save(DEST / 'upt-masonry.webp', quality=84, method=6)


def seat():
    size = 256
    v, u = np.mgrid[0:size, 0:size]
    x, z = (u + .5 - size / 2) / (size / 2), (v + .5 - size / 2) / (size / 2)
    radius = np.hypot(x, z)
    board = np.floor((x + 1.22) / .52)
    seam = np.abs(((x + 1.22) / .52 + .5) % 1 - .5) * .52
    fibres = np.sin(z * .13 + x * 94 + np.sin(z * 3 + board) * 2.4)
    grain = 2.5 * fibres + 1.6 * np.sin(x * 201 + z * 1.7 + np.cos(z * 6)) + noise((size, size), 1.4)
    shade = grain + 3 * np.sin(board * 7.2) - 34 * np.exp(-seam / .006)
    shade -= 30 * soften((radius - .947) / .068)
    shade += 7 * np.exp(-((radius - .940) / .009) ** 2)
    wood = np.array([202, 155, 89]) + shade[..., None] * [1.12, .88, .67]
    # Two pairs of flush fasteners are just visible at close range.
    for sx in [-.63, .63]:
        for sz in [-.49, .49]:
            n = np.hypot(x - sx, z - sz)
            shade_color = np.array([143, 112, 80])
            mask = soften((.017 - n) / .008)[..., None]
            wood = wood * (1 - mask) + shade_color * mask
    rgba(wood, soften((1 - radius) * 100)).save(DEST / 'upt-seat-top.webp', quality=87, method=6)


def paving():
    height, width = 512, 1024
    v, u = np.mgrid[0:height, 0:width]
    x = ((u + .5) / width - .5) * 14.5
    z = (v + .5) / height * 7.94 - .28
    r = np.hypot(x, z)
    angle = np.arctan2(x, z)
    opening = np.deg2rad(69)
    # The rectangle joins the fan to the full width of the straight stage apron.
    fan_inside = np.minimum(7.39 - r, (opening - np.abs(angle)) * r)
    apron_inside = np.minimum(4.45 - np.abs(x), 2.02 - z)
    boundary = np.minimum(z - .87, np.maximum(fan_inside, apron_inside))
    course_height = .375
    row = np.floor(r / course_height)
    row_radius = course_height * (row + .5)
    per_turn = np.maximum(16, np.rint(2 * np.pi * row_radius / .67 / 2) * 2)
    links = angle / (2 * np.pi) * per_turn + .5 * (row % 2)
    block = np.floor(links)
    across = np.minimum(links % 1, 1 - links % 1) * row_radius * 2 * np.pi / per_turn
    along = np.abs(((r / course_height + .5) % 1) - .5) * course_height
    joint = np.minimum(across, along)
    faces = soften((joint - .0035) / .012)
    varying = block_value(row, block, 8) * 12 + noise((height, width), 1.5) + 1.3 * np.sin(x * 31) * np.sin(z * 44)
    warm = np.array([184, 177, 158]) + varying[..., None] * [1, .91, .72]
    # Slender clay and limestone courses repeat the stage's brick and light coping.
    for radius in [3.08, 5.01, 7.18]:
        distance = np.abs(r - radius)
        thick = .11 if radius > 7 else .064
        border = soften((thick - distance) / .014)[..., None]
        terra = np.array([158, 118, 91]) + varying[..., None] * [1, .88, .73]
        warm = warm * (1 - border) + terra * border
        line = (.65 * np.exp(-((distance - thick - .014) / .010) ** 2))[..., None]
        warm = warm * (1 - line) + np.array([207, 197, 173]) * line
    center_aisle = soften((.44 - np.abs(x)) / .10)
    warm += center_aisle[..., None] * [4.0, 3.7, 2.0]
    base = np.array([151, 146, 131]) + noise((height, width), 2)[..., None]
    tile = base * (1 - faces[..., None]) + warm * faces[..., None]
    rim = soften((.15 - boundary) / .13)
    frost = .40 * rim * (.65 + .22 * np.cos(x * 3 + z) + .08 * np.sin(z * 22))
    tile = tile * (1 - frost[..., None]) + np.array([217, 223, 218]) * frost[..., None]
    rgba(tile, (boundary + .004) / .014).save(DEST / 'upt-fan-paving.webp', quality=83, method=6)


if __name__ == '__main__':
    masonry()
    seat()
    paving()
