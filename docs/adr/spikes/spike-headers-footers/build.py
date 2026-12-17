"""Spike, ADR 0021: does Pandoc carry a reference document's header, first-page footer and fields over?

Builds variants of the bundled reference.docx, converts sample.md with each Pandoc given on the command line,
and prints what reached the generated .docx. Outputs go to the folder given as last argument (never the repo).

    python -I build.py <reference.docx> <sample.md> <out-dir> <pandoc> [<pandoc> ...]
"""

import os
import re
import subprocess
import sys
import zipfile

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def field(instr, shown):
    return (
        '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
        f'<w:r><w:instrText xml:space="preserve"> {instr} </w:instrText></w:r>'
        '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
        f'<w:r><w:t>{shown}</w:t></w:r>'
        '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
    )


def text(t):
    return f'<w:r><w:t xml:space="preserve">{t}</w:t></w:r>'


HEADER = (
    f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr {W}><w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr>'
    + field('TITLE', 'Titre') + text(' — ') + field('AUTHOR', 'Auteur') + text(' — Confidentiel')
    + '</w:p></w:hdr>'
)
FOOTER = (
    f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr {W}><w:p><w:pPr><w:pStyle w:val="Footer"/><w:jc w:val="center"/></w:pPr>'
    + text('Page ') + field('PAGE', '1') + text(' sur ') + field('NUMPAGES', '1')
    + '</w:p></w:ftr>'
)
FIRST_FOOTER = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr {W}><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr></w:p></w:ftr>'

REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.'


def variant(src, dst, title_page):
    parts = {'header1.xml': ('header', HEADER), 'footer1.xml': ('footer', FOOTER)}
    if title_page:
        parts['footer2.xml'] = ('footer', FIRST_FOOTER)
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == 'word/_rels/document.xml.rels':
                s = data.decode()
                rels = ''.join(
                    f'<Relationship Id="rIdHF{i}" Type="{REL}{kind}" Target="{name}"/>'
                    for i, (name, (kind, _)) in enumerate(parts.items())
                )
                data = s.replace('</Relationships>', rels + '</Relationships>').encode()
            elif item.filename == '[Content_Types].xml':
                s = data.decode()
                over = ''.join(
                    f'<Override PartName="/word/{name}" ContentType="{CT}{kind}+xml"/>' for name, (kind, _) in parts.items()
                )
                data = s.replace('</Types>', over + '</Types>').encode()
            elif item.filename == 'word/document.xml':
                s = data.decode()
                refs = '<w:headerReference w:type="default" r:id="rIdHF0"/><w:footerReference w:type="default" r:id="rIdHF1"/>'
                if title_page:
                    refs += '<w:footerReference w:type="first" r:id="rIdHF2"/>'
                if 'xmlns:r=' not in s[:2000]:
                    s = s.replace('<w:document ', '<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ', 1)
                titlepg = '<w:titlePg/>' if title_page else ''
                s, n = re.subn(r'<w:sectPr\s*/>', f'<w:sectPr>{refs}<w:pgSz w:w="11906" w:h="16838"/>'
                               '<w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>'
                               f'{titlepg}</w:sectPr>', s)
                if n == 0:
                    s, n = re.subn(r'<w:sectPr\b([^>]*)>', lambda m: f'<w:sectPr{m.group(1)}>{refs}', s, count=1)
                    s = s.replace('</w:sectPr>', f'{titlepg}</w:sectPr>', 1) if title_page else s
                assert n == 1, 'no sectPr in the reference document'
                data = s.encode()
            zout.writestr(item, data)
        for name, (_, xml) in parts.items():
            zout.writestr(f'word/{name}', xml)


def report(docx):
    with zipfile.ZipFile(docx) as z:
        names = z.namelist()
        doc = z.read('word/document.xml').decode()
        sect = re.findall(r'<w:sectPr\b.*?</w:sectPr>', doc, re.S)
        core = z.read('docProps/core.xml').decode()
        out = {
            'parts': sorted(n for n in names if re.match(r'word/(header|footer)\d*\.xml', n)),
            'last sectPr refs': [(m.group(1), re.search(r'w:type="(\w+)"', m.group(0)).group(1))
                                 for m in re.finditer(r'<w:(header|footer)Reference\b[^>]*>', sect[-1] if sect else '')],
            'titlePg': bool(sect and '<w:titlePg' in sect[-1]),
            'fields in header/footer': sorted({f.strip() for n in names if re.match(r'word/(header|footer)\d*\.xml', n)
                                               for f in re.findall(r'<w:instrText[^>]*>([^<]*)', z.read(n).decode())}),
            'dc:title': re.findall(r'<dc:title>([^<]*)', core),
            'dc:creator': re.findall(r'<dc:creator>([^<]*)', core),
        }
    return out


def main():
    ref, sample, outdir, *pandocs = sys.argv[1:]
    os.makedirs(outdir, exist_ok=True)
    for title_page in (False, True):
        tag = 'titlepg' if title_page else 'plain'
        variant_path = os.path.join(outdir, f'reference-{tag}.docx')
        variant(ref, variant_path, title_page)
        for i, pandoc in enumerate(pandocs):
            version = subprocess.run([pandoc, '--version'], capture_output=True, text=True).stdout.split('\n')[0]
            out = os.path.join(outdir, f'out-{tag}-{i}.docx')
            subprocess.run([pandoc, sample, '--from', 'markdown', '-o', out, f'--reference-doc={variant_path}'], check=True)
            print(tag, version, report(out))


main()
