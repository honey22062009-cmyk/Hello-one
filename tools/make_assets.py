#!/usr/bin/env python3
"""Generate original Strataforge logo + app icon (pure voxel art)."""
import math
import random
from PIL import Image, ImageDraw, ImageFont

random.seed(7)


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def draw_cube(d, cx, cy, s, top, left, right):
    """Isometric cube centred-ish at (cx, cy), half-width s."""
    h = s * 0.5
    # top face
    d.polygon(
        [(cx, cy - h), (cx + s, cy), (cx, cy + h), (cx - s, cy)],
        fill=top,
    )
    # left face
    d.polygon(
        [(cx - s, cy), (cx, cy + h), (cx, cy + h + s), (cx - s, cy + s)],
        fill=left,
    )
    # right face
    d.polygon(
        [(cx + s, cy), (cx, cy + h), (cx, cy + h + s), (cx + s, cy + s)],
        fill=right,
    )


def draw_tree(d, cx, cy, s, rng):
    """A small voxel tree. cy = ground level."""
    trunk = (94, 66, 40)
    wood_d = (70, 50, 32)
    leaves = (58, 148, 84)
    leaves_d = (38, 110, 62)
    trunk_h = 2
    for i in range(trunk_h):
        draw_cube(d, cx, cy - s - i * s, int(s * 0.62), trunk, wood_d, wood_d)
    # canopy blob
    r = s * 1.6
    for y in range(2):
        for dx in range(-2, 3):
            for dz in range(-2, 3):
                if abs(dx) + abs(dz) + y <= 4 - y:
                    px = cx + dx * s * 0.85
                    py = cy - s - trunk_h * s - y * s * 0.9
                    if rng.random() < 0.88:
                        draw_cube(d, px, py, int(s * 0.72), leaves, shade(leaves, 0.72), leaves_d)


def make_logo(path, w=960, h=480):
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    rng = random.Random(11)

    # background: vertical gradient + glow horizon
    top = (9, 16, 30)
    mid = (18, 42, 66)
    glow = (34, 74, 108)
    for y in range(h):
        t = y / h
        if t < 0.55:
            k = t / 0.55
            col = tuple(int(top[i] + (mid[i] - top[i]) * k) for i in range(3))
        else:
            k = (t - 0.55) / 0.45
            col = tuple(int(mid[i] + (glow[i] - mid[i]) * k) for i in range(3))
        d.line([(0, y), (w, y)], fill=col)

    # stars
    for _ in range(70):
        x = rng.randint(0, w)
        y = rng.randint(0, int(h * 0.4))
        a = rng.randint(120, 230)
        d.point((x, y), fill=(a, a, a + 18))

    # sun with glow
    sun_x, sun_y, sun_r = int(w * 0.78), int(h * 0.28), 34
    for rad, alpha in [(90, 14), (66, 26), (46, 60)]:
        d.ellipse(
            [sun_x - rad, sun_y - rad, sun_x + rad, sun_y + rad],
            fill=(255, 190, 90, alpha),
        )
    d.ellipse([sun_x - sun_r, sun_y - sun_r, sun_x + sun_r, sun_y + sun_r], fill=(255, 226, 150))
    d.ellipse([sun_x - sun_r + 6, sun_y - sun_r + 6, sun_x + sun_r + 6, sun_y + sun_r + 6], fill=(255, 210, 120))

    # ground hill of voxel cubes
    s = 26
    base_y = int(h * 0.72)
    for row in range(5):
        spread = 9 + row * 2
        for i in range(-spread, spread + 1):
            x = w // 2 + i * s * 0.98 + (rng.random() - 0.5) * 4
            y = base_y + row * s * 0.78
            if abs(i) > 8 and rng.random() < 0.2:
                continue
            depth = min(5, 5 - row + abs(i) // 4)
            top_c = (86, 156, 92) if row == 0 else shade((86, 156, 92), 0.82)
            left_c = (60, 112, 68)
            right_c = (44, 84, 52)
            if rng.random() < 0.12 and row == 0:
                top_c = (198, 168, 108)  # sand patches
                left_c = (150, 122, 78)
                right_c = (116, 92, 58)
            draw_cube(d, x, y, s, top_c, left_c, right_c)

    # water strip in front
    for i in range(-14, 15):
        x = w // 2 + i * s * 0.98
        y = base_y + 5 * s * 0.78 - s * 0.5
        draw_cube(d, x, y, int(s * 0.82), (52, 128, 172), (30, 86, 124), (24, 64, 96))

    # trees on the hill
    draw_tree(d, int(w * 0.36), base_y - s * 0.6, int(s * 0.72), rng)
    draw_tree(d, int(w * 0.62), base_y - s * 0.9, int(s * 0.9), rng)

    # text
    try:
        font_big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 64)
        font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    except Exception:
        font_big = font_small = ImageFont.load_default()
    label = "STRATAFORGE"
    bb = d.textbbox((0, 0), label, font=font_big)
    tw = bb[2] - bb[0]
    tx = (w - tw) // 2
    ty = int(h * 0.1)
    d.text((tx + 3, ty + 3), label, font=font_big, fill=(0, 0, 0))
    d.text((tx, ty), label, font=font_big, fill=(232, 246, 255))
    sub = "HELLO ONE · OPEN VOXEL SANDBOX"
    bb2 = d.textbbox((0, 0), sub, font=font_small)
    d.text(((w - (bb2[2] - bb2[0])) // 2, ty + 78), sub, font=font_small, fill=(150, 200, 220))

    img.save(path, "PNG")
    print("wrote", path)


def make_icon(path, size=512):
    img = Image.new("RGB", (size, size), (10, 15, 26))
    d = ImageDraw.Draw(img)
    # soft vignette
    for i in range(60):
        a = int(10 * (1 - i / 60))
        d.ellipse([i * 2, i * 2, size - i * 2, size - i * 2], outline=(20, 30, 48, 0))
    # glow behind cube
    cx = cy = size // 2
    d.ellipse([cx - size * 0.42, cy - size * 0.42, cx + size * 0.42, cy + size * 0.42], fill=(24, 70, 96))
    # big grass cube
    s = int(size * 0.2)
    draw_cube(d, cx, cy - s * 0.4, s, (92, 168, 96), (58, 116, 66), (42, 88, 50))
    # small cubes around (little world)
    draw_cube(d, cx - s * 1.9, cy + s * 1.1, int(s * 0.8), (70, 120, 190), (46, 84, 140), (34, 62, 106))
    draw_cube(d, cx + s * 2.0, cy + s * 1.3, int(s * 0.66), (198, 168, 108), (150, 122, 78), (116, 92, 58))
    # glowing core inside top cube
    r = int(s * 0.34)
    d.ellipse([cx - r, cy - s * 0.4 - r, cx + r, cy - s * 0.4 + r], fill=(110, 255, 235))
    # stars
    rng = random.Random(3)
    for _ in range(26):
        x = rng.randint(0, size)
        y = rng.randint(0, size)
        a = rng.randint(110, 200)
        d.point((x, y), fill=(a, a, a + 14))
    img.save(path, "PNG")
    print("wrote", path)


make_logo("assets/logo.png")
make_icon("icons/icon-512.png")
