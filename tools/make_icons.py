#!/usr/bin/env python3
"""Generate Lumen app icons: warm parchment ground, radiant gold cross."""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "icons")
os.makedirs(OUT, exist_ok=True)

BG_TOP = (46, 38, 26)      # deep warm umber
BG_BOT = (24, 20, 14)
GOLD = (212, 175, 106)
GLOW = (212, 175, 106)

def make(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    # vertical gradient
    for y in range(size):
        t = y / size
        c = tuple(round(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3))
        d.line([(0, y), (size, y)], fill=c)

    cx, cy = size / 2, size / 2
    # soft radial glow behind the cross
    glow = Image.new("L", (size, size), 0)
    gd = ImageDraw.Draw(glow)
    for r in range(int(size * 0.46), 0, -2):
        alpha = round(70 * (1 - r / (size * 0.46)) ** 2)
        gd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=alpha)
    img.paste(Image.new("RGB", (size, size), GLOW), (0, 0), glow)

    # cross: slender, slightly flared arms
    w = size * 0.055           # arm half-thickness
    vh = size * 0.30           # vertical half-length
    hw = size * 0.20           # horizontal half-length
    hy = cy - size * 0.055     # crossing point sits a little high
    d = ImageDraw.Draw(img)
    d.rectangle([cx - w, cy - vh, cx + w, cy + vh], fill=GOLD)
    d.rectangle([cx - hw, hy - w, cx + hw, hy + w], fill=GOLD)
    # small nimbus ring around the crossing
    rr = size * 0.115
    d.ellipse([cx - rr, hy - rr, cx + rr, hy + rr], outline=GOLD, width=max(2, round(size * 0.012)))
    return img

for size, name in [(180, "icon-180.png"), (192, "icon-192.png"), (512, "icon-512.png"),
                   (512, "icon-maskable-512.png")]:
    img = make(size)
    img.save(os.path.join(OUT, name))
    print(name, size)
