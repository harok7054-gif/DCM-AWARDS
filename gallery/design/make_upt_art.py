"""Generate the UPT stage's original letterboard and painted figure faces."""
from pathlib import Path
import os
from PIL import Image, ImageDraw, ImageFont

ASSETS = Path(__file__).resolve().parents[1] / 'web' / 'assets'
FONT_DIR = Path(os.environ.get('DCM_FONT_DIR', '/usr/share/fonts/opentype/noto'))

def make_sign():
    board = Image.new('RGB', (1024, 256), '#183f3e')
    draw = ImageDraw.Draw(board)
    draw.rounded_rectangle((7, 7, 1016, 248), radius=13, outline='#c8a878', width=5)
    draw.rounded_rectangle((18, 18, 1005, 237), radius=7, outline='#5c7668', width=2)
    left = ImageFont.truetype(str(FONT_DIR / 'NotoSerifCJK-Bold.ttc'), 145, index=1)
    right = ImageFont.truetype(str(FONT_DIR / 'NotoSansCJK-Bold.ttc'), 114, index=1)
    words = [('UPT', left, '#fae2a9'), ('공연장', right, '#fcf1d8')]
    sizes = [draw.textbbox((0, 0), word, font=font) for word, font, _ in words]
    gap = 36
    x = (board.width - sum(b[2]-b[0] for b in sizes) - gap)/2
    for (word,font,color), (l,t,r,b) in zip(words,sizes):
        y = (board.height - b + t) / 2 - t
        draw.text((x-l, y+2), word, font=font, fill='#122d2c', stroke_width=1)
        draw.text((x-l, y), word, font=font, fill=color)
        x += r-l+gap
    for x in (32, 992):
        for y in (32, 224):
            draw.ellipse((x-3, y-3, x+3, y+3), fill='#d1b583')
    board.save(ASSETS/'upt-marquee.webp', quality=94, method=6)

def make_face(style):
    # Draw facial paint on transparent material. The head beneath it supplies the skin tone.
    pic = Image.new('RGBA', (512, 512)); draw = ImageDraw.Draw(pic)
    dark = '#3b2b2b'; deep = '#55313a'
    for side in (-1,1):
        eye = 256 + side*98
        cheek = 256 + side*149
        draw.ellipse((cheek-41,264,cheek+41,300),fill=(217,126,112,150))
        for dx in (-12,0,12):
            draw.line((cheek+dx-3,285,cheek+dx+1,276),fill=(242,169,154,240),width=3)
        if style=='closed':
            draw.arc((eye-35,195,eye+35,248),196,347,fill=dark,width=12)
            draw.line((eye+side*26,213,eye+side*39,205),fill=dark,width=6)
        else:
            draw.ellipse((eye-27,179,eye+27,255),fill=dark)
            draw.ellipse((eye-20,203,eye+18,249),fill='#59403e')
            draw.arc((eye-20,207,eye+20,248),37,149,fill='#9e7058',width=5)
            draw.ellipse((eye-15,187,eye+2,207),fill='#fff9e9')
            draw.ellipse((eye+9,230,eye+16,238),fill='#ffe8cc')
        draw.arc((eye-35,141,eye+32,177),190,337,fill='#684b43',width=7)
    draw.arc((245,251,268,270),8,164,fill='#b97b67',width=6)
    if style=='glasses':
        for eye in (158,354):
            draw.rounded_rectangle((eye-60,171,eye+61,261),radius=33,outline='#574a3d',width=7)
        draw.arc((217,198,295,225),177,360,fill='#574a3d',width=7)
        draw.line((82,199,99,207),fill='#574a3d',width=7)
        draw.line((414,207,429,199),fill='#574a3d',width=7)
    if style=='closed':
        draw.ellipse((225,282,286,352), fill=deep)
        draw.pieslice((230,305,282,350),355,186,fill='#dd8c86')
    else:
        draw.chord((211,258,301,350),3,177,fill=deep)
        draw.arc((217,264,295,317),27,153,fill='#fbe5c9',width=6)
        draw.pieslice((225,313,289,347),355,185,fill='#d98781')
    pic.resize((256,256), Image.Resampling.LANCZOS).save(ASSETS/f'upt-face-{style}.webp',lossless=True,method=6)

if __name__=='__main__':
    ASSETS.mkdir(parents=True,exist_ok=True)
    make_sign()
    for style in ['bright','closed','glasses']:
        make_face(style)
