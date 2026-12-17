"""Builds the site's fonts (packages/web/assets/fonts/) from IBM Plex, as published in google/fonts.

The site serves its own fonts (font-src 'self', nothing fetched from another site): IBM Plex Sans for Latin and
Cyrillic, IBM Plex Sans Arabic for the Arabic pages, IBM Plex Mono for the editor. Chinese stays in the system's
font (a Chinese font weighs several MB). Choice and measures: docs/specs/audit-site-2026-12.md, section 6.

Each font is cut into one WOFF2 per script, so that a page downloads only the script it shows (the @font-face
rules of src/styles.css give each file its unicode-range, which must match the ranges below).

The fonts are under the SIL Open Font License 1.1 with the Reserved Font Name "Plex": a cut font is a Modified
Version (OFL section 3), so it may not carry that name. The files written here are renamed "md2n Sans",
"md2n Sans Arabic" and "md2n Mono" in their name table; the copyright notice and the license stay in them, and
OFL.txt is written next to them (the site serves it, src/styles.css names it).

Run by hand when the fonts change, not by the site's build: the WOFF2 files are committed, so building the site
needs neither Python nor the network. Needs fontTools and brotli (pip install fonttools brotli).

    python packages/web/scripts/build-fonts.py
"""

import hashlib
import io
import pathlib
import re
import sys
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "assets" / "fonts"
LANG = HERE.parent / "src" / "lang"

# google/fonts at a fixed commit; each file checked against its SHA-256 before it is read.
COMMIT = "214da10a99e5a6d390cb7465c4bd217f4d3f41ce"
BASE = f"https://raw.githubusercontent.com/google/fonts/{COMMIT}/ofl/"
SOURCES = {
    "sans": ("ibmplexsans/IBMPlexSans%5Bwdth,wght%5D.ttf", "3b031aa4216174205bd8471f88a49b91f093169e9e87bd5262242bc5967fe2e3"),
    "arabic-400": ("ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf", "6f611412270a132bbac838da9259d4c68569b4175f3b3b8fa3fa36a30b56dab9"),
    "arabic-700": ("ibmplexsansarabic/IBMPlexSansArabic-Bold.ttf", "691e0c891a38637ae6bbdb69700f8042cb0724a137bee615068ffdb92244f61f"),
    "mono": ("ibmplexmono/IBMPlexMono-Regular.ttf", "6a3412f058c7d8dfd9170c41e85ade48e5156ecb89356110ca57a0a27734af46"),
    "license": ("ibmplexsans/OFL.txt", "7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da"),
}


def ranges(*pairs):
    return [c for a, b in pairs for c in range(a, b + 1)]


# The same ranges as the unicode-range of each @font-face in src/styles.css.
# Latin-1 and the few letters beyond it that French needs (œ, Ÿ), the dotless i, typographic punctuation.
LATIN = ranges((0x20, 0x7E), (0xA0, 0xFF), (0x131, 0x131), (0x152, 0x153), (0x178, 0x178), (0x2BB, 0x2BC),
               (0x2C6, 0x2C6), (0x2DA, 0x2DA), (0x2DC, 0x2DC), (0x2000, 0x206F), (0x20AC, 0x20AC), (0x2122, 0x2122), (0x2190, 0x2193), (0x21C4, 0x21C4),
               (0x2212, 0x2212))
CYRILLIC = ranges((0x400, 0x45F), (0x490, 0x491), (0x4B0, 0x4B1), (0x2116, 0x2116))
ARABIC = ranges((0x600, 0x6FF), (0x750, 0x77F), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF), (0x200C, 0x200F))

# Family name of each file written (never "Plex": Reserved Font Name), and what it is cut to.
OUTPUTS = [
    ("sans-latin.woff2", "sans", "md2n Sans", LATIN),
    ("sans-cyrillic.woff2", "sans", "md2n Sans", CYRILLIC),
    ("sans-arabic-400.woff2", "arabic-400", "md2n Sans Arabic", ARABIC),
    ("sans-arabic-700.woff2", "arabic-700", "md2n Sans Arabic", ARABIC),
    ("mono-latin.woff2", "mono", "md2n Mono", LATIN),
    ("mono-cyrillic.woff2", "mono", "md2n Mono", CYRILLIC),
]


class FontBuildError(Exception):
    pass


def fetch(key):
    path, sha = SOURCES[key]
    with urllib.request.urlopen(BASE + path, timeout=60) as response:
        data = response.read()
    got = hashlib.sha256(data).hexdigest()
    if got != sha:
        raise FontBuildError(f"{path}: SHA-256 {got}, expected {sha}")
    return data


def rename(font, family):
    """Gives the cut font its own name (OFL section 3).

    Keeps the copyright (0), version (5), license (13, 14) and the names of the weight axis and its values (256
    and up, which fvar and STAT point to); every name record that could carry the family name is replaced.
    """
    name = font["name"]
    style = "Bold" if font["OS/2"].usWeightClass >= 700 else "Regular"
    name.names = [n for n in name.names if n.nameID in (0, 5, 13, 14) or n.nameID >= 256]
    for name_id, value in ((1, family), (2, style), (3, f"{family} {style}; cut for md2nativedocx.com"),
                           (4, f"{family} {style}"), (6, f"{family.replace(' ', '')}-{style}")):
        name.setName(value, name_id, 3, 1, 0x409)
    # The named instances' PostScript names (256 and up) are built on the source family's.
    ps_family = family.replace(" ", "")
    for record in name.names:
        if record.nameID >= 256:
            text = str(record).replace("IBMPlexSans", ps_family).replace("IBM Plex Sans", family)
            record.string = text
    left = [str(n) for n in name.names if "plex" in str(n).lower()]
    if left:
        raise FontBuildError(f"{family}: a name still says Plex: {left}")


def build(data, family, unicodes):
    font = TTFont(io.BytesIO(data), lazy=False)
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.drop_tables += ["meta"]  # script and language tags of the whole font, wrong once cut
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    if "fvar" in font:
        # Plex Sans is variable (weight 100-700, width 75-100): the site uses 400 to 700 at full width.
        # Cut first, then limited: the instancer fails on the whole font's glyph variations.
        font = instancer.instantiateVariableFont(font, {"wght": (400, 700), "wdth": 100})
    rename(font, family)
    font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    return out.getvalue(), set(font.getBestCmap())


def site_text_check(covered):
    """Every Latin, Cyrillic or Arabic character of the site's text must be in its font, never left to the system."""
    missing = set()
    for file in LANG.glob("*.mjs"):
        for ch in file.read_text(encoding="utf-8"):
            o = ord(ch)
            if 0x20 <= o < 0x250 or 0x400 <= o < 0x530 or 0x600 <= o < 0x700:
                if o not in covered:
                    missing.add(f"U+{o:04X} {ch!r} ({file.name})")
    if missing:
        raise FontBuildError("site text not covered by the fonts: " + ", ".join(sorted(missing)))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sources = {key: fetch(key) for key in SOURCES}
    license_text = sources.pop("license").decode("utf-8")
    if not re.search(r'Reserved Font Name "Plex"', license_text):
        raise FontBuildError("OFL.txt changed: check the Reserved Font Name before renaming")
    covered = set()
    for file, key, family, unicodes in OUTPUTS:
        data, cmap = build(sources[key], family, unicodes)
        (OUT / file).write_bytes(data)
        if key in ("sans", "arabic-400"):
            covered |= cmap
        print(f"{file}: {len(data) / 1024:.1f} KB")
    site_text_check(covered)
    (OUT / "OFL.txt").write_text(
        "The fonts in this folder are cut from IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono (google/fonts,\n"
        f"commit {COMMIT}) by packages/web/scripts/build-fonts.py, and renamed md2n Sans, md2n Sans Arabic and\n"
        'md2n Mono as the license below asks of a Modified Version (Reserved Font Name "Plex").\n\n'
        + license_text.replace("\r\n", "\n"),
        encoding="utf-8", newline="\n")


if __name__ == "__main__":
    try:
        main()
    except FontBuildError as error:
        print(f"build-fonts: {error}", file=sys.stderr)
        sys.exit(1)
