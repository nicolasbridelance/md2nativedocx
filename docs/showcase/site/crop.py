"""Crops the raw captures of shoot.ps1 into the home page's images (packages/web/assets/showcase/*.webp;
showcase/en/*.webp for the English set, with "en").

Plain crops and a resize, nothing painted over: the page says the captures are untouched. Every box starts
below the window's title bar, which shows the Office account. Boxes are in the raw pixels (1936 x 1048 for a
maximised window on a 1920 x 1080 screen; 2550 x 3300 for the Word page render).
"""
import sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ENGLISH = sys.argv[1:] == ["en"]
RAW = HERE / "out" / ("en/raw" if ENGLISH else "raw")
DEST = HERE.parent.parent.parent / "packages" / "web" / "assets" / "showcase" / ("en" if ENGLISH else "")

# name: (raw file, (left, top, right, bottom), width of the output). Each box frames the document's content
# only, without Word's ribbon: the page says under each picture which application and which tab it shows.
CROPS = {
    "word-shapes": ("word-formes.png", (240, 335, 1680, 700), 1400),
    "word-smartart": ("word-smartart.png", (560, 330, 1300, 910), 740),
    "word-chart": ("word-graphiques.png", (620, 330, 1250, 1015), 630),
    "word-revisions": ("word-revisions.png", (480, 585, 1505, 1012), 1025),
    "word-figure-lists": ("word-tables-figures.png", (480, 370, 1160, 860), 680),
    "powerpoint-slide": ("pptx-formes.png", (446, 202, 1780, 952), 1200),
    "libreoffice-shapes": ("lo-formes.png", (600, 280, 1000, 975), 400),
    # The Word page Pandoc wrote (pandoc.md), rendered at 300 dpi: its first half, for the section that credits it.
    "pandoc-page": ("pandoc-page1.png", (240, 330, 2100, 1920), 930),
}

if ENGLISH:
    # The English texts wrap differently, and their tables take the full width (--columns=1, since 2026-12-18).
    CROPS["word-revisions"] = ("word-revisions.png", (480, 593, 1505, 1020), 1025)
    CROPS["pandoc-page"] = ("pandoc-page1.png", (240, 330, 2310, 1920), 930)


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for name, (raw, box, width) in CROPS.items():
        image = Image.open(RAW / raw).convert("RGB").crop(box)
        if image.width > width:
            image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
        out = DEST / f"{name}.webp"
        image.save(out, "WEBP", quality=84, method=6)
        print(f"{out.name}: {image.width}x{image.height}, {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
