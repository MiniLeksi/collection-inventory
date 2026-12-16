import sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
fonts, iconsrc, out = sys.argv[1], sys.argv[2], sys.argv[3]
S = 2                      # draw at 2x, shrink at the end for smooth edges
W, H = 1600*S, 400*S
BG, STONE, BONE, BLOOD, GLOW, SOFT = '#0f0d10', (74,70,80), '#cfc5b4', (110,26,31), (217,138,58), '#a39a8c'

def cinzel(px, w='Bold'):
    f = ImageFont.truetype(f'{fonts}/Cinzel.ttf', px*S); f.set_variation_by_name(w); return f
def spaced(d, xy, text, font, fill, track):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill); x += d.textlength(ch, font=font) + track*S
    return x
def width(d, text, font, track): return sum(d.textlength(c, font=font) for c in text) + track*S*(len(text)-1)

# the transparent icon: right half of the generated pair, cropped to what is not see-through
src = Image.open(iconsrc).convert('RGBA')
icon = src.crop(src.getchannel('A').getbbox())

def banner(name, tagline, path):
    im = Image.new('RGBA', (W, H), BG)
    # a faint arcade of pointed arches, the room the app lives in
    arc = Image.new('RGBA', (W, H), (0,0,0,0)); a = ImageDraw.Draw(arc)
    aw, top = 150*S, 150*S
    for i in range(-1, W//aw + 2):
        x0, x1 = i*aw + 20*S, (i+1)*aw - 20*S; w = x1 - x0
        pts = [(x0, H)] + [(x1 + w*math.cos(math.radians(t)), top - w*math.sin(math.radians(t))) for t in range(180, 119, -3)]
        pts += [(x0 + w*math.cos(math.radians(t)), top - w*math.sin(math.radians(t))) for t in range(60, -1, -3)] + [(x1, H)]
        a.line(pts, fill=STONE + (60,), width=3*S, joint='curve')
    im.alpha_composite(arc)
    # candle glow behind the icon, and darkness behind the words so they stay easy to read
    glow = Image.new('RGBA', (W, H), (0,0,0,0)); g = ImageDraw.Draw(glow)
    g.ellipse((60*S, 20*S, 460*S, 400*S), fill=GLOW + (70,)); g.ellipse((560*S, 60*S, 1560*S, 340*S), fill=(15,13,16,215))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(70*S)))
    # vignette
    v = Image.new('L', (W, H), 0); ImageDraw.Draw(v).rectangle((0,0,W,H), outline=255, width=40*S)
    im = Image.composite(Image.new('RGBA', (W, H), (5,4,6,255)), im, v.filter(ImageFilter.GaussianBlur(45*S)))
    # icon
    ih = 330*S; ic = icon.resize((int(icon.width*ih/icon.height), ih), Image.LANCZOS)
    im.alpha_composite(ic, (110*S, (H - ih)//2))
    d = ImageDraw.Draw(im); tx = 110*S + ic.width + 80*S
    big = cinzel(122)
    # a letter with a tail (the Q) pushes the rule and the lines under it down; the block stays centred
    low = d.textbbox((tx, 70*S), name, font=big)[3]; sh = max(0, low + 14*S - 222*S)
    spaced(d, (tx, 70*S - sh//2), name, big, BONE, 8)
    nw = width(d, name, big, 8)
    # an oxblood rule with a small diamond in the middle
    ry = 222*S + sh//2; mid = tx + nw/2
    d.line((tx, ry, tx + nw, ry), fill=BLOOD, width=3*S)
    d.polygon([(mid, ry-11*S), (mid+11*S, ry), (mid, ry+11*S), (mid-11*S, ry)], fill=BLOOD)
    it = ImageFont.truetype(f'{fonts}/AlegreyaSans-MediumItalic.ttf', 44*S)
    d.text((tx, 245*S + sh//2), tagline, font=it, fill=SOFT)
    small = cinzel(23)
    spaced(d, (tx, 315*S + sh//2), 'MANGA  ·  BOOKS  ·  CDS  ·  FIGURES', small, (138,131,145), 5)
    im.convert('RGB').resize((W//S, H//S), Image.LANCZOS).save(path, optimize=True)

banner('NEVERMORE', 'Never buy the same thing twice.', f'{out}/banner-nevermore.png')
banner('RELIQUARY', 'Every treasure you keep, and every one you still want.', f'{out}/banner-reliquary.png')
print('ok')
