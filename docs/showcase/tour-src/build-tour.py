#!/usr/bin/env python3
"""Edit the site videos and the whole-document image from what shoot-site.mjs and shoot-word.ps1 captured.

  python build-tour.py site        -> ../site-offline-en.mp4 and .jpg: Markdown to Word on the site, network cut
  python build-tour.py round-trip  -> ../round-trip-en.mp4 and .jpg: changes tracked in Word come back as Markdown
  python build-tour.py document    -> ../whole-document.png: the Markdown and the page Word shows

The captures are only cropped, scaled, joined and timed. Left out of frame: Word's ribbon, title bar and comment card (in
the filming PC's language), and the picture below the site's headline.
"""
import glob, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..')
ICON_FILE = os.path.join(HERE, '..', '..', '..', 'packages', 'vscode-extension', 'icon.png')
W, H, VH, FPS = 1920, 1080, 960, 30                      # the frame, and the height of the picture above the caption
BG, PANEL, INK, ACC, GREEN = '#1E1B2E', '#2B2140', '#F4F1FB', '#8B5CF6', '#22C55E'

def font(size, name='seguisb.ttf'): return ImageFont.truetype('C:/Windows/Fonts/' + name, size)
def ease(x): x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)
def centered(d, y, text, f, fill): d.text(((W - d.textlength(text, font=f)) / 2, y), text, font=f, fill=fill)
def icon(size): return Image.open(ICON_FILE).convert('RGBA').resize((size, size), Image.LANCZOS)
ICON = icon(56)

def shots(folder, kind):
    files = sorted(glob.glob(os.path.join(HERE, 'raw', folder, f'*-{kind}.png')))
    if not files: raise SystemExit(f'No {kind} image in raw/{folder}: film it first (README.md).')
    return [Image.open(f).convert('RGB') for f in files]

def framed(picture, box, caption, offline):
    """The part of the picture at box = (left, top, width), as high as the frame asks, above its caption."""
    x, y, w = box
    im = Image.new('RGB', (W, H), BG)
    im.paste(picture.resize((W, VH), Image.LANCZOS, box=(x, y, x + w, y + w * VH / W)), (0, 0))
    im.paste(ICON, (48, VH + 32), ICON)
    d = ImageDraw.Draw(im); centered(d, VH + 28, caption, font(46), INK)
    if offline:
        f = font(30); left = W - 48 - d.textlength('Network off', font=f)
        d.text((left, VH + 39), 'Network off', font=f, fill=GREEN); d.ellipse([left - 32, VH + 52, left - 14, VH + 70], fill=GREEN)
    return im

def hold(picture, box, caption, secs, offline=False):
    frame = framed(picture, box, caption, offline)
    for _ in range(round(secs * FPS)): yield frame

def pan(picture, start, end, caption, secs, offline=False):
    n = round(secs * FPS)
    for k in range(n):
        e = ease((k + 1) / n)
        yield framed(picture, tuple(a + (b - a) * e for a, b in zip(start, end)), caption, offline)

def end_card(title, note, secs=3.2):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im); big = icon(190)
    im.paste(big, ((W - 190) // 2, 190), big)
    centered(d, 430, title, font(80, 'segoeuib.ttf'), INK)
    centered(d, 590, 'md2nativedocx.com', font(66), '#A78BFA')
    centered(d, 740, note, font(44), GREEN)
    dark = Image.new('RGB', (W, H), BG)
    for k in range(round(.4 * FPS)): yield Image.blend(dark, im, ease(k / FPS / .4))
    for _ in range(round((secs - .4) * FPS)): yield im

PAGE = (61, 180, 1283, 1058)                             # the page in Word's window: below the ribbon, above the status bar
STEP = 168                                               # what SmallScroll(7) moves at 150 %
def word_page():
    images = shots('page', 'top') + shots('page', 'scroll')
    left, top, right, bottom = PAGE
    page = Image.new('RGB', (right - left, bottom - top + STEP * (len(images) - 1)))
    for i, im in enumerate(images):
        part = im.crop(PAGE)
        if i:                                            # the overlap must be the same pixels, or the join is wrong
            over = (0, 0, part.width, part.height - STEP)
            if page.crop((0, i * STEP, part.width, i * STEP + over[3])).tobytes() != part.crop(over).tobytes():
                raise SystemExit(f'page image {i} does not join: STEP or PAGE no longer fits the window')
        page.paste(part, (0, i * STEP))
    return page

WHOLE = (0, 0, 1920)
def site():
    home, empty = shots('site-to-word', 'home')[0], shots('site-to-word', 'empty')[0]
    pasted, ready, done = shots('site-to-word', 'pasted'), shots('site-to-word', 'ready')[0], shots('site-to-word', 'done')[0]
    yield from hold(home, (230, 88, 1460), 'A Markdown to Word converter, in the browser', 2.4)
    yield from hold(empty, WHOLE, 'Once the page has loaded, the network is cut', 2.4, True)
    for im in pasted[:6]: yield from hold(im, WHOLE, 'Paste some Markdown', .25, True)
    yield from hold(ready, WHOLE, 'Paste some Markdown', 1.0, True)
    yield from pan(ready, WHOLE, (640, 160, 1280), 'Download it as Word', .9, True)
    yield from hold(ready, (640, 160, 1280), 'Download it as Word', .6, True)
    yield from hold(done, (640, 160, 1280), 'Converted, still with no network', 1.8, True)
    page = word_page(); low = page.height - page.width * VH / W
    yield from hold(page, (0, 90, page.width), 'The same file, in Word', 2.2)
    yield from pan(page, (0, 90, page.width), (0, low, page.width), 'Diagram, table, equation, footnote: all editable', 4.0)
    yield from hold(page, (0, low, page.width), 'Diagram, table, equation, footnote: all editable', 1.8)
    yield from end_card('Your text stays on your computer', 'Free · open source · no account')

def round_trip():
    view = (46, 270, 1544)
    note = 'In Word, a colleague changes the text, with Track Changes on'
    yield from hold(shots('review', 'open')[0], view, note, 2.4)
    yield from hold(shots('review', 'select')[0], view, note, .9)
    for im in shots('review', 'type'): yield from hold(im, view, note, .14)
    yield from hold(shots('review', 'typed')[0], view, note, 1.8)
    ask, done = shots('site-to-markdown', 'ask')[0], shots('site-to-markdown', 'done')[0]
    yield from hold(ask, (400, 20, 1100), 'Open the .docx on the site', 1.8)
    yield from hold(done, WHOLE, 'It is Markdown again', 1.8)
    near = (24, 380, 700)
    yield from pan(done, WHOLE, near, 'It is Markdown again', 1.0)
    yield from hold(done, near, 'The change and the comment are there, and so is the Mermaid source', 4.0)
    yield from end_card('From Markdown to Word, and back', 'Free · open source · converted on your device')

def build(name, scene, poster_at):
    out = os.path.join(OUT, name)
    enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-threads', '4', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out + '.mp4'],
                           stdin=subprocess.PIPE)
    n, last, data = 0, None, b''
    for im in scene():
        if im is not last: last, data = im, im.tobytes()   # a held image is converted once
        enc.stdin.write(data); n += 1
        if n == round(poster_at * FPS): im.save(out + '.jpg', quality=88)
    enc.stdin.close()
    if enc.wait(): raise SystemExit('ffmpeg failed')
    print(f'{name}: {n / FPS:.1f} s, {os.path.getsize(out + ".mp4") // 1024} KB')

def document():
    page = word_page(); pad, head, gap = 40, 84, 40
    lines = open(os.path.join(HERE, 'report-en.md'), encoding='utf-8').read().splitlines()
    step = (page.height - 48) / len(lines); mono = font(int(step * .8), 'consola.ttf')
    left = int(max(mono.getlength(l) for l in lines)) + 64
    im = Image.new('RGB', (pad * 2 + left + gap + page.width, head + page.height + pad), BG); d = ImageDraw.Draw(im)
    d.text((pad, 24), 'Your Markdown', font=font(36), fill=INK)
    d.text((pad + left + gap, 24), 'The same document, in Word', font=font(36), fill=INK)
    d.rounded_rectangle([pad, head, pad + left, head + page.height], 16, fill=PANEL)
    for i, l in enumerate(lines):
        d.text((pad + 32, head + 24 + i * step), l, font=mono, fill=ACC if l.startswith(('#', '`', '---')) else INK)
    im.paste(page, (pad + left + gap, head))
    im.save(os.path.join(OUT, 'whole-document.png'), optimize=True)
    print('whole-document.png', im.size)

if __name__ == '__main__':
    {'site': lambda: build('site-offline-en', site, 12), 'round-trip': lambda: build('round-trip-en', round_trip, 6),
     'document': document}[sys.argv[1]]()
