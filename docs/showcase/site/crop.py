"""Crops the raw captures of shoot.ps1 into the home page's images (packages/web/assets/showcase/*.webp).

Plain crops and a resize, nothing painted over: the page says the captures are untouched. Every box starts
below the window's title bar, which shows the Office account. Boxes are in the raw pixels (1936 x 1048 for a
maximised window on a 1920 x 1080 screen; 2550 x 3300 for the Word page render).
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
RAW = HERE / "out" / "raw"
DEST = HERE.parent.parent.parent / "packages" / "web" / "assets" / "showcase"

# name: (raw file, (left, top, right, bottom), width of the output)
CROPS = {
    "word-shapes": ("word-formes.png", (14, 56, 1700, 700), 1400),
    "word-smartart": ("word-smartart.png", (14, 56, 1480, 910), 1200),
    "word-chart": ("word-graphiques.png", (14, 56, 1440, 715), 1200),
    "word-revisions": ("word-revisions.png", (14, 56, 1500, 1015), 1200),
    "word-figure-lists": ("word-tables-figures.png", (14, 56, 1500, 620), 1200),
    "powerpoint-slide": ("pptx-formes.png", (14, 56, 1800, 960), 1400),
    "libreoffice-shapes": ("lo-formes.png", (8, 30, 1340, 1015), 1100),
    # Pieces of the Word page Pandoc wrote (pandoc.md), for the section that credits it.
    "pandoc-equation": ("pandoc-page1.png", (1000, 800, 1500, 990), 500),
    "pandoc-table": ("pandoc-page1.png", (280, 1000, 1180, 1460), 600),
    "pandoc-citations": ("pandoc-page1.png", (280, 1660, 1960, 1900), 840),
    "pandoc-footnote": ("pandoc-page1.png", (280, 2860, 1780, 2980), 750),
}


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
