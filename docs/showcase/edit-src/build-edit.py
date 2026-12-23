#!/usr/bin/env python3
"""Edit the "change it in Word" video from the images shoot-edit.ps1 captured in the real Word.

  python build-edit.py en   -> ../edit-in-word-en.mp4 and its poster ../edit-in-word-en.jpg
  python build-edit.py fr   -> the same in French
  python build-edit.py listing -> ../before-after.png and ../edit-in-word.gif, for the store listings and READMEs,
                               from the English images and video (stores show no video)

Nothing in Word's images is redrawn: they are only cropped, scaled and timed. The ribbon is shown in the French
version only (Word on the filming PC is in French); the title bar, which names the account, never is.
"""
import glob, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
W, H, VH, FPS = 1920, 1080, 960, 30                      # the frame, and the height of the picture above the caption
BG, PANEL, INK, MUTED, ACC, GREEN = '#1E1B2E', '#2B2140', '#F4F1FB', '#BDB6D6', '#8B5CF6', '#22C55E'
FONTS = 'C:/Windows/Fonts/'
TEXT = {
    'en': dict(md='A diagram written in Markdown', word='The same diagram, in Word', edit='Click a box, change its text',
               move='Move it: its arrows follow', end='Diagrams you can edit in Word',
               free='Free · open source · converted on your device', url='md2nativedocx.com'),
    'fr': dict(md='Un diagramme écrit en Markdown', word='Le même diagramme, dans Word', edit='Cliquez une boîte, changez son texte',
               move='Déplacez-la : ses flèches suivent', end='Des diagrammes modifiables dans Word',
               free='Gratuit · open source · converti sur votre appareil', url='md2nativedocx.com/fr'),
}

def font(size, name='seguisb.ttf'): return ImageFont.truetype(FONTS + name, size)
def ease(x): x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)
def mix(a, b, e): return tuple(x + (y - x) * e for x, y in zip(a, b))
def centered(d, y, text, f, fill): d.text(((W - d.textlength(text, font=f)) / 2, y), text, font=f, fill=fill)

def icon(size): return Image.open(os.path.join(ROOT, 'packages/vscode-extension/icon.png')).convert('RGBA').resize((size, size), Image.LANCZOS)
ICON = icon(56)

def framed(picture, caption):
    im = Image.new('RGB', (W, H), BG); im.paste(picture, (0, 0))
    im.paste(ICON, (48, VH + 32), ICON)
    centered(ImageDraw.Draw(im), VH + 28, caption, font(46), INK)
    return im

def source_scene(lang, caption, secs=3.4):
    shown = shown_source(lang)
    total = sum(map(len, shown)); f = font(44, 'consola.ttf')
    for k in range(int(secs * FPS)):
        left = int(total * ease(k / FPS / 1.9))
        im = Image.new('RGB', (W, VH), BG); d = ImageDraw.Draw(im)
        d.rounded_rectangle([300, 60, W - 300, VH - 50], 28, fill=PANEL)
        for i, l in enumerate(shown):
            d.text((370, 95 + i * 62), l[:max(0, left)], font=f, fill=ACC if l.startswith(('#', '`')) else INK); left -= len(l)
        yield framed(im, caption)

def word_scene(lang, t):
    files = sorted(glob.glob(os.path.join(HERE, 'raw', lang, '*.png')))
    if not files: raise SystemExit(f'No images for {lang}: run shoot-edit.ps1 -Lang {lang} first.')
    kind = lambda p: os.path.basename(p)[4:-4]
    hold = {'open': 2.2, 'select': 1.1, 'text': .8, 'type': .13, 'typed': 1.0, 'move': 1 / 20, 'end': 2.0}
    top = 40 if lang == 'fr' else 215                      # below the title bar / below the ribbon
    wide = (1280, top + 640, 2560) if lang == 'fr' else (1280, 700, 1960)
    near, mid = (1640, 690, 1080), (1270, 660, 1900)
    goal = {'open': wide, 'select': near, 'text': near, 'type': near, 'typed': near, 'move': mid, 'end': mid}
    cap = {'open': t['word'], 'select': t['edit'], 'text': t['edit'], 'type': t['edit'], 'typed': t['edit'], 'move': t['move'], 'end': t['move']}
    cam, start, since = wide, wide, 0; target = wide; clock = 0.0; frame = 0
    for p in files:
        src = Image.open(p).convert('RGB'); k = kind(p)
        if goal[k] != target: start, target, since = cam, goal[k], frame
        clock += hold[k] + (.5 if p == files[-1] else 0)
        while frame < clock * FPS:
            cam = mix(start, target, ease((frame - since) / FPS / .9))
            cx, cy, cw = cam; ch = cw * VH / W
            x0 = min(max(cx - cw / 2, 0), src.width - cw); y0 = min(max(cy - ch / 2, top), src.height - ch)
            yield framed(src.resize((W, VH), Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch)), cap[k])
            frame += 1

def end_scene(t, secs=3.2):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im); big = icon(190)
    im.paste(big, ((W - 190) // 2, 190), big)
    centered(d, 430, t['end'], font(84, 'segoeuib.ttf'), INK)
    centered(d, 590, t['url'], font(66), '#A78BFA')
    centered(d, 740, t['free'], font(44), GREEN)
    black = Image.new('RGB', (W, H), BG)
    for k in range(int(secs * FPS)): yield Image.blend(black, im, ease(k / FPS / .4))

def build(lang):
    t = TEXT[lang]; out = os.path.join(HERE, '..', f'edit-in-word-{lang}')
    enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out + '.mp4'],
                           stdin=subprocess.PIPE)
    n = 0; last = None
    for scene in (source_scene(lang, t['md']), word_scene(lang, t), end_scene(t)):
        for im in scene: enc.stdin.write(im.tobytes()); n += 1; last = im if scene.__name__ == 'word_scene' else last
    enc.stdin.close()
    if enc.wait(): raise SystemExit('ffmpeg failed')
    last.save(out + '.jpg', quality=88)
    print(f'{lang}: {n / FPS:.1f} s, {os.path.getsize(out + ".mp4") // 1024} KB')

def shown_source(lang):
    lines = open(os.path.join(HERE, f'demo-{lang}.md'), encoding='utf-8').read().splitlines()
    shown = [l for l in lines if not l.strip().startswith(('classDef', 'class ', 'linkStyle'))]
    shown.insert(-1, '  …')                                # stands for the colour lines, left out: they do not fit
    return shown

def listing():
    out = os.path.join(HERE, '..'); w, pad, step = 1600, 40, 34
    src = Image.open(os.path.join(HERE, 'raw', 'en', '001-select.png')).convert('RGB')
    word = src.crop((320, 440, 2240, 800)).resize((w - 2 * pad, 285), Image.LANCZOS)     # the page around the diagram, no ribbon
    lines = shown_source('en'); code = step * len(lines) + 48; y = 84 + code + 28
    im = Image.new('RGB', (w, y + 60 + 285 + pad), BG); d = ImageDraw.Draw(im)
    label, mono = font(34), font(27, 'consola.ttf')
    d.text((pad, 24), 'Your Markdown', font=label, fill=MUTED)
    d.rounded_rectangle([pad, 80, w - pad, 80 + code], 16, fill=PANEL)
    for i, l in enumerate(lines): d.text((pad + 32, 104 + i * step), l, font=mono, fill=ACC if l.startswith(('#', '`')) else INK)
    d.text((pad, y), 'In Word: every box and arrow is a Word shape. One is selected here.', font=label, fill=MUTED)
    im.paste(word, (pad, y + 60))
    im.save(os.path.join(out, 'before-after.png'), optimize=True)
    # The video without its closing card, small enough for a README.
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(out, 'edit-in-word-en.mp4'), '-filter_complex',
                    '[0:v]trim=end=14.4,fps=12,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none',
                    os.path.join(out, 'edit-in-word.gif')], check=True)
    for f in ('before-after.png', 'edit-in-word.gif'): print(f, os.path.getsize(os.path.join(out, f)) // 1024, 'KB')

if __name__ == '__main__': listing() if sys.argv[1] == 'listing' else build(sys.argv[1])
