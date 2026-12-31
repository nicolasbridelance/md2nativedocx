import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// crossrefs.lua alone, as the browser converter runs it; md2nativedocx.lua loads the same file around the diagrams.
const here = dirname(fileURLToPath(import.meta.url));
const filter = join(here, '..', 'crossrefs.lua');
const fullFilter = join(here, '..', 'md2nativedocx.lua');
const coreBin = join(here, '..', 'bin', 'md2nativedocx-core.mjs');
const odtTemplate = join(here, '..', '..', 'cli', 'assets', 'md2nativedocx.opendocument');

/** The document part Pandoc wrote (or the whole output for a text format), and what the filter said on stderr. */
function convert(markdown, format = 'docx', luaFilter = filter, extra = []) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-crossrefs-'));
  const md = join(dir, 'doc.md');
  const out = join(dir, `doc.${format}`);
  writeFileSync(md, markdown);
  try {
    const template = format === 'odt' ? ['--template', odtTemplate] : [];
    const run = spawnSync('pandoc', [md, '-o', out, '--lua-filter', luaFilter, ...template, ...extra], {
      encoding: 'utf8',
      env: { ...process.env, PANDOC_FILTER_CORE: coreBin },
    });
    assert.equal(run.status, 0, run.stderr);
    if (format !== 'docx' && format !== 'odt') return { xml: readFileSync(out, 'utf8'), stderr: run.stderr };
    const xml = execFileSync('unzip', ['-p', out, format === 'docx' ? 'word/document.xml' : 'content.xml'], { encoding: 'utf8' });
    return { xml, stderr: run.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Paragraph text with each field shown as `{code|result}`, to read a caption or a reference at a glance. */
function fieldText(xml) {
  let out = '';
  for (const m of xml.matchAll(/<w:fldChar w:fldCharType="(\w+)"[^>]*\/>|<w:instrText[^>]*>([^<]*)<\/w:instrText>|<w:t[^>]*>([^<]*)<\/w:t>|<\/w:p>/g)) {
    if (m[0] === '</w:p>') out += '\n';
    else if (m[1] === 'begin') out += '{';
    else if (m[1] === 'separate') out += '|';
    else if (m[1] === 'end') out += '}';
    else if (m[2] !== undefined) out += m[2].trim();
    else out += m[3];
  }
  return out;
}

const FIGURE_AND_TABLE = [
  '---\nlang: fr-FR\n---\n',
  '![Un chat](cat.png){#fig:chat}\n',
  '| a |\n|---|\n| 1 |\n\n: Les données {#tbl:data}\n',
  'Voir @fig:chat, @Fig:chat, [-@fig:chat] et le @tbl:data.\n',
].join('\n');

test('a labelled figure and table get Word caption fields, in the document language', () => {
  const text = fieldText(convert(FIGURE_AND_TABLE).xml);
  assert.match(text, /Figure \{SEQ Figure \\\* ARABIC\|1\}\u00a0: Un chat/);
  assert.match(text, /Tableau \{SEQ Tableau \\\* ARABIC\|1\}\u00a0: Les données\n/, 'the {#tbl:data} attribute is gone from the caption');
});

test('the caption number sits in the two hidden bookmarks the references point to', () => {
  const { xml } = convert(FIGURE_AND_TABLE);
  assert.match(xml, /<w:bookmarkStart w:id="\d+" w:name="_Ref_md2n_1"\/><w:bookmarkStart w:id="\d+" w:name="_md2nName_1_0_[0-9a-f]+"\/><w:r>(?:<w:rPr><w:lang [^>]*\/><\/w:rPr>)?<w:t xml:space="preserve">Figure <\/w:t><\/w:r><w:bookmarkStart w:id="\d+" w:name="_Ref_md2n_1_n"\/>/);
  assert.match(xml, /SEQ Figure[\s\S]*?(?:<w:bookmarkEnd w:id="\d+"\/>){3}/);
});

test('the label is kept as hexadecimal digits in the names of hidden bookmarks, 40 characters at most, or not at all', () => {
  const named = (/** @type {string} */ id) => [...convert(`![Un chat](cat.png){#${id}}\n`).xml.matchAll(/w:name="(_md2nName_[^"]*)"/g)].map((m) => m[1]);
  const text = (/** @type {string[]} */ names) => Buffer.from(names.map((n) => n.split('_')[4]).join(''), 'hex').toString('utf8');
  assert.deepEqual(named('fig:chat'), ['_md2nName_1_0_6669673a63686174']);
  assert.equal(text(named('Fig-a')), 'fig-a', 'the separator is kept, the capital means nothing');
  const long = `fig:${'é'.repeat(40)}`;
  assert.equal(text(named(long)), long);
  assert.equal(named(long).length, 8);
  for (const name of named(long)) assert.match(name, /^_md2nName_1_\d_[0-9a-f]+$/);
  assert.ok(named(long).every((name) => name.length <= 40));
  assert.deepEqual(named(`fig:${'a'.repeat(107)}`), [], 'more than ten parts');
  const { xml } = convert(FIGURE_AND_TABLE);
  const ids = [...xml.matchAll(/<w:bookmarkStart w:id="(\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...xml.matchAll(/<w:bookmarkEnd w:id="(\d+)"/g)].map((m) => m[1]).sort(), ids.sort());
});

test('references: lower case in running text, capitalised with @Fig, number alone with [-@fig]', () => {
  const text = fieldText(convert(FIGURE_AND_TABLE).xml);
  assert.ok(text.includes('Voir {REF _Ref_md2n_1 \\* Lower \\h|figure 1}, {REF _Ref_md2n_1 \\h|Figure 1}, {REF _Ref_md2n_1_n \\h|1} et le {REF _Ref_md2n_2 \\* Lower \\h|tableau 1}.'), text);
});

test('several references share one label; prefix and suffix are kept', () => {
  const md = '![a](a.png){#fig:a}\n\n![b](b.png){#fig:b}\n\n![c](c.png){#fig-c}\n\nSee [@fig:a; @fig:b; @fig-c] and [see @fig:b, left].\n';
  const text = fieldText(convert(md).xml);
  assert.ok(text.includes('See figures {REF _Ref_md2n_1_n \\h|1}, {REF _Ref_md2n_2_n \\h|2} and {REF _Ref_md2n_3_n \\h|3}'), text);
  assert.ok(text.includes('and see {REF _Ref_md2n_2 \\* Lower \\h|figure 2}, left.'), text);
});

test('German keeps the noun capitalised; unknown languages fall back to English', () => {
  const de = fieldText(convert('---\nlang: de-DE\n---\n\n![x](x.png){#fig:x}\n\nSiehe @fig:x.\n').xml);
  assert.ok(de.includes('Abbildung {SEQ Abbildung \\* ARABIC|1}: x'));
  assert.ok(de.includes('Siehe {REF _Ref_md2n_1 \\h|Abbildung 1}.'));
  assert.ok(fieldText(convert('---\nlang: xx\n---\n\n![x](x.png){#fig:x}\n').xml).includes('Figure {SEQ Figure'));
});

test('without labels nothing changes; a missing label is reported once and left as written', () => {
  const plain = convert('![Just a caption](x.png)\n\nNo reference here.\n').xml;
  assert.ok(!plain.includes('SEQ') && !plain.includes('_Ref_md2n'));
  const { xml, stderr } = convert('See @fig:nope and @fig:nope again.\n');
  assert.ok(xml.includes('@fig:nope'));
  assert.equal(stderr.match(/no figure or table is labelled fig:nope/g)?.length, 1, stderr);
  assert.ok(stderr.includes('md2nativedocx-document:'), 'warnings are not attributed to a diagram');
  const citation = convert('See @smith2020.\n').xml;
  assert.ok(citation.includes('@smith2020'), 'a bibliography citation is not ours');
});

test('a diagram the core could not draw keeps its code, followed by its numbered caption (Quarto options too)', () => {
  const md = '```{.mermaid #fig:flow caption="The *flow*"}\nnot a diagram\n```\n\n```mermaid\n%%| label: fig-q\n%%| fig-cap: "Quarto"\nalso not\n```\n\nSee @fig:flow, @fig:q.\n';
  const text = fieldText(convert(md).xml);
  assert.match(text, /not a diagram\nFigure \{SEQ Figure \\\* ARABIC\|1\}: The flow\n/);
  assert.match(text, /Figure \{SEQ Figure \\\* ARABIC\|2\}: Quarto\n/);
  assert.ok(text.includes('See {REF _Ref_md2n_1 \\* Lower \\h|figure 1}, {REF _Ref_md2n_2 \\* Lower \\h|figure 2}.'), text);
});

test('a drawn diagram takes the captioned-figure paragraph style, its caption the image caption style', () => {
  const { xml } = convert('```{.mermaid #fig:flow caption="Flow"}\ngraph LR\n  A --> B\n```\n', 'docx', fullFilter);
  assert.match(xml, /<w:p [^>]*><w:pPr><w:pStyle w:val="CaptionedFigure"\/><\/w:pPr>\s*<w:r>\s*<w:drawing>/);
  assert.match(xml, /<w:pStyle w:val="ImageCaption" \/><\/w:pPr><w:bookmarkStart/);
});

test('a diagram without a caption takes the figure style, its title with it; other raw Word XML is left alone', () => {
  const plain = convert('# H\n\n```mermaid\ngraph LR\n  A --> B\n```\n', 'docx', fullFilter).xml;
  assert.match(plain, /<w:p [^>]*><w:pPr><w:pStyle w:val="Figure"\/><\/w:pPr>\s*<w:r>\s*<w:drawing>/);
  const titled = convert('```mermaid\n---\ntitle: T\n---\ngraph LR\n  A --> B\n```\n', 'docx', fullFilter).xml;
  assert.match(titled, /<w:pPr><w:pStyle w:val="Figure"\/><w:keepNext\/><\/w:pPr><w:r><w:rPr><w:b\/>/);
  assert.equal(titled.match(/<w:pStyle w:val="Figure"\/>/g)?.length, 2);
  const breakXml = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  assert.ok(convert('A\n\n```{=openxml}\n' + breakXml + '\n```\n\nB\n').xml.includes(breakXml));
});

test('in a .odt, a diagram takes the figure style, the captioned one when it has a caption', () => {
  const drawing = '```mermaid\ngraph LR\n  A --> B\n```\n';
  assert.match(convert(drawing, 'odt', fullFilter).xml, /<text:p text:style-name="Figure"><draw:g /);
  assert.match(convert(drawing.replace('mermaid', '{.mermaid #fig:f caption="F"}'), 'odt', fullFilter).xml, /<text:p text:style-name="FigureWithCaption"><draw:g /);
  const titled = convert(drawing.replace('graph LR', '---\ntitle: T\n---\ngraph LR'), 'odt', fullFilter).xml;
  assert.match(titled, /T<\/text:p>\s*<text:p text:style-name="Figure"><draw:g /);
});

test('hostile caption text is escaped by Pandoc, and a label never enters the XML (rule 2)', () => {
  // A caption attribute is read as Markdown, where a tag would be raw HTML (dropped from a .docx): bare characters.
  const md = '```{.mermaid #fig:x caption="a & b < c > \'d\'"}\nnot a diagram\n```\n\n![\\<w:p\\> & x](x.png){#fig:y}\n';
  const { xml } = convert(md);
  assert.ok(xml.includes('a &amp; b &lt; c &gt;'), xml);
  assert.ok(xml.includes('&lt;w:p&gt; &amp; x'));
  assert.ok(!xml.includes('fig:x') && !xml.includes('fig:y'), 'labels are only keys');
});

test('in a .odt the numbers are LibreOffice sequence fields', () => {
  const { xml } = convert(FIGURE_AND_TABLE, 'odt');
  assert.ok(xml.includes('<text:sequence text:ref-name="md2nRef1" text:name="Figure" text:formula="ooow:Figure+1" style:num-format="1">1</text:sequence>'));
  assert.ok(xml.includes('text:name="Tableau"'));
  assert.ok(xml.includes('figure <text:sequence-ref text:reference-format="value" text:ref-name="md2nRef1">1</text:sequence-ref>'));
  assert.ok(xml.includes('<text:sequence-ref text:reference-format="category-and-value" text:ref-name="md2nRef1">Figure 1</text:sequence-ref>'));
});

test('other formats get the same words as plain text', () => {
  const { xml: html } = convert(FIGURE_AND_TABLE, 'html');
  assert.ok(html.includes('Figure 1\u00a0: Un chat') || html.includes('Figure 1&nbsp;: Un chat'), html);
  assert.ok(html.includes('Voir figure 1, Figure 1, 1 et le tableau 1.'));
});

// Lists of figures and tables (ADR 0021 part A).

/** `fieldText` with the XML entities read back. */
const listText = (xml) => fieldText(xml).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const LISTS = [
  '---\nlang: fr-FR\nlof: true\nlot: true\n---\n',
  '# Rapport\n',
  'Voir @fig:b.\n',
  '![Le chat & <b>, voir @tbl:data](cat.png){#fig:a}\n',
  '```{.mermaid #fig:b caption="Le *flux*"}\nnot a diagram\n```\n',
  '| a |\n|---|\n| 1 |\n\n: Les données {#tbl:data}\n',
].join('\n');

test('lof and lot become Word tables of figures after the first level-1 heading, their cached list computed here', () => {
  const { xml } = convert(LISTS);
  const text = listText(xml);
  const lists =
    'Table des figures\n' +
    '{TOC \\h \\z \\c "Figure"|Figure 1 : Le chat & , voir tableau 1\nFigure 2 : Le flux}\n' +
    'Liste des tableaux\n' +
    '{TOC \\h \\z \\c "Tableau"|Tableau 1 : Les données}\n';
  assert.ok(text.startsWith('Rapport\n' + lists), text);
  assert.match(xml, /<w:pStyle w:val="TOCHeading" \/><\/w:pPr><w:r>(?:<w:rPr>(?:(?!<\/w:rPr>).)*<\/w:rPr>)?<w:t xml:space="preserve">Table des figures/);
  assert.equal(xml.match(/<w:pStyle w:val="TableofFigures"\/>/g)?.length, 3);
  // Each list once: Pandoc 3.14 writes its own for `lof`/`lot` when the key reaches it.
  assert.equal(xml.match(/TOC \\h \\z \\[ct] /g)?.length, 2, text);
  // No link in the cached entries: Word deletes the bookmarks the old entries linked to when it updates the field.
  assert.ok(!xml.includes('<w:hyperlink'), 'no link to a caption bookmark');
  // The references are still fields to the captions' bookmarks.
  assert.ok(text.includes('Voir {REF _Ref_md2n_2 \\* Lower \\h|figure 2}.'));
});

test('with a title in the front matter the lists open the body, under the title block, not under the first chapter', () => {
  const text = listText(convert('---\ntitle: Rapport\nlof: true\n---\n\n# Chapitre\n\n![A](a.png){#fig:a}\n').xml);
  assert.ok(text.startsWith('Rapport\nList of Figures\n{TOC \\h \\z \\c "Figure"|Figure 1: A}\nChapitre\n'), text);
});

test('lofTitle and lotTitle name the lists; without a level-1 heading they open the document', () => {
  const md = '---\nlof: true\nlofTitle: \'Figures \\<w:p\\> & co\'\n---\n\nText.\n\n![A](a.png){#fig:a}\n';
  const { xml } = convert(md);
  const text = listText(xml);
  assert.ok(text.startsWith('Figures <w:p> & co\n{TOC \\h \\z \\c "Figure"|Figure 1: A}\nText.'), text);
  assert.ok(xml.includes('Figures &lt;w:p&gt; &amp; co'));
});

test('a list asked for with nothing to list is an empty field, as Word would insert it', () => {
  const text = listText(convert('---\nlot: true\n---\n\nText.\n').xml);
  assert.ok(text.startsWith('List of Tables\n{TOC \\h \\z \\c "Table"|}\nText.'), text);
});

test('without lof or lot no list is written', () => {
  const { xml } = convert(FIGURE_AND_TABLE);
  assert.ok(!xml.includes('TOC \\h') && !xml.includes('TableofFigures'));
});

test('the table of contents is titled in the document language, never as a stray document property', () => {
  const md = '---\nlang: fr-FR\n---\n\n# Un\n\nTexte.\n';
  assert.match(convert(md, 'docx', filter, ['--toc']).xml, /<w:pStyle w:val="TOCHeading" \/><\/w:pPr><w:r>(?:<w:rPr>(?:(?!<\/w:rPr>).)*<\/w:rPr>)?<w:t xml:space="preserve">Table des matières</);
  assert.ok(convert(md, 'odt', filter, ['--toc']).xml.includes('>Table des matières</text:index-title-template>'));
  // A title of the document's own is kept.
  assert.ok(convert(md.replace('---\n\n', 'toc-title: Sommaire\n---\n\n'), 'docx', filter, ['--toc']).xml.includes('>Sommaire<'));
  // Without --toc the key is not set (Pandoc's .docx writer would keep it as a custom property).
  assert.ok(!convert(md).xml.includes('TOCHeading'));
});

test('a Chinese abstract is titled, which Pandoc cannot do for zh-CN or zh-TW', () => {
  // Read in HTML: Pandoc 3.1.3's .docx writer has a fixed `Abstract`, whatever the title given. The .docx of a
  // recent Pandoc is checked by the browser converter's smoke test.
  const page = (/** @type {string} */ md) => convert(md, 'html', filter, ['--standalone']).xml;
  for (const lang of ['zh-CN', 'zh-TW']) {
    const md = `---\ntitle: T\nabstract: AAA\nlang: ${lang}\n---\n\nText.\n`;
    assert.ok(page(md).includes('>摘要<'), lang);
    const own = page(md.replace('abstract: AAA', 'abstract: AAA\nabstract-title: 概述'));
    assert.ok(own.includes('>概述<') && !own.includes('摘要'), 'a title of the document\'s own is kept');
  }
  assert.ok(!page('---\ntitle: T\nlang: zh-CN\n---\n\nText.\n').includes('摘要'), 'no abstract, no title');
});

test('Arabic captions and references take Word\'s Arabic labels, the Arabic comma and conjunction', () => {
  const md = '---\nlang: ar\nlof: true\n---\n\n# واحد\n\n![أ](a.png){#fig:a}\n\n![ب](b.png){#fig:b}\n\n![ج](c.png){#fig:c}\n\nانظر [@fig:a; @fig:b; @fig:c].\n';
  const text = listText(convert(md).xml);
  assert.ok(text.includes('قائمة الأشكال\n{TOC \\h \\z \\c "شكل"|شكل 1: أ'), text);
  assert.ok(text.includes('الأشكال'), text);
  assert.ok(/،/.test(text) && / و /.test(text), text);
});

test('in a .odt the lists are LibreOffice illustration indexes, with the same cached entries', () => {
  const { xml } = convert(LISTS, 'odt');
  assert.ok(xml.includes('<text:illustration-index text:name="md2nFigures"><text:illustration-index-source text:caption-sequence-name="Figure" text:caption-sequence-format="text">'));
  assert.ok(xml.includes('<text:p text:style-name="Illustration_20_Index_20_1">Figure 1 : Le chat &amp; , voir tableau 1</text:p>'));
  assert.ok(xml.includes('text:caption-sequence-name="Tableau"'));
  assert.ok(xml.includes('<text:p text:style-name="Illustration_20_Index_20_Heading">Liste des tableaux</text:p>'));
  assert.ok(!/<text:a\b|xlink:href/.test(xml), 'no link (rule 3)');
});

test('other formats get the lists as text; LaTeX writes its own', () => {
  const { xml: html } = convert(LISTS, 'html');
  assert.ok(html.includes('<strong>Table des figures</strong>'), html);
  assert.ok(html.includes('Figure 2 : Le flux'));
  const { xml: latex } = convert(LISTS, 'latex');
  assert.ok(!latex.includes('Table des figures'), 'Pandoc\'s LaTeX template writes \\listoffigures itself');
});
