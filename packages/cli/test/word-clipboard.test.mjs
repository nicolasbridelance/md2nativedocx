import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pandocRunner } from '../src/docxToMarkdown.mjs';
import { isOfficeHtml, isStructuredHtml, markdownFromOfficeHtml, placedMarkdown } from '../src/word/word-clipboard.mjs';
import { cleanOfficeHtml } from '../src/word/word-html.mjs';
import { WordContentTooLargeError } from '../src/word/word-markdown.mjs';

const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;
const skip = !hasPandoc && 'pandoc not on PATH';

// What Word 16 put on the clipboard (2026-12-13) for a document this project wrote and Word then changed: lists,
// merged cells, a comment, a revision and hidden text of Word's own. Only styles, scripts and the base64 copies of
// the drawing were taken out, and the author's name changed.
const CAPTURED = readFileSync(new URL('./fixtures/word-clipboard.html', import.meta.url), 'utf8');

const HEAD = '<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta name=Generator content="Microsoft Word 15"></head><body>';
/** @param {string} body */
const word = (body) => `${HEAD}${body}</body></html>`;
/** @param {string} body */
const read = async (body) => markdownFromOfficeHtml(pandocRunner('pandoc'), word(body));
const clean = (/** @type {string} */ body) => cleanOfficeHtml(word(body), { images: 0, drawings: 0, looseEnds: 0 });

test("only Word's HTML is taken, and not this project's own Copy for Word", () => {
  assert.equal(isOfficeHtml(CAPTURED), true);
  assert.equal(isOfficeHtml(word('<p>a</p>')), true);
  assert.equal(isOfficeHtml('<html><body><p>a</p></body></html>'), false);
  assert.equal(isOfficeHtml(''), false);
  assert.equal(isOfficeHtml('<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta name="Generator" content="md2nativedocx"></head>'), false);
});

test("a copy made by Word reads as the document's Markdown", { skip }, async () => {
  const { markdown, report, formatted } = await markdownFromOfficeHtml(pandocRunner('pandoc'), CAPTURED);
  const has = (/** @type {string} */ part) => assert.ok(markdown.includes(part), `missing:\n${part}\n\nin:\n${markdown}`);
  has('# Processus\n\nTexte `code` et ==surligné== ici.');
  has('- un\n  - deux\n    1.  trois\n    2.  quatre\n- cinq\n');
  has('```mermaid\nflowchart TD\n');
  has('  A --> B\n  B -->|"oui"| C\n  B -->|"non"| A\n```');
  has('```\nlet a = 1;\nlet b = 2;\n```');
  has('> Une citation.\n\n> [!NOTE]\n> Un encadré.');
  has('1.  niveau un\n    1.  niveau deux\n    2.  niveau deux bis\n        1.  niveau trois\n2.  retour un');
  assert.match(markdown, /Ligne une(?: {2}|\\)\nligne deux apres un saut\./); // Pandoc 3.1.3, then 3.14
  has('{== Avant **gras commente** apres. ==}{>> Deux mots <<}');
  assert.match(markdown, /\{~~ ancien +~> nouveau ~~\}/);
  assert.doesNotMatch(markdown, /secret cache/, 'hidden text stays hidden');
  assert.doesNotMatch(markdown, /<(?!br>)[a-z]+|md2n|MDNDX/i, 'no HTML but a cell\'s <br>, and no mark of this project');
  assert.equal(formatted, true);
  assert.deepEqual({ ...report }, { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 1, comments: 1, beyond: [{ kind: 'merged', places: ['r1 c1'], count: 1 }] });
});

test('a note is written where it is called, a link to a bookmark of Word keeps its text', { skip }, async () => {
  const { markdown } = await read(
    '<p class=MsoNormal>Un fait<a style=\'mso-footnote-id:ftn1\' href="#_ftn1" name="_ftnref1"><span>[1]</span></a> et <a href="#_Toc12">la suite</a>.</p>' +
      '<div style=\'mso-element:footnote-list\'><div style=\'mso-element:footnote\' id=ftn1><p class=MsoFootnoteText><a style=\'mso-footnote-id:ftn1\' href="#_ftnref1"><span>[1]</span></a> Sa source.</p></div></div>',
  );
  assert.match(markdown, /^Un fait\[\^1\] et la suite\.\n\n\[\^1\]: Sa source\.\s*$/);
});

test('merged cells and endnotes are said, with where they are; cells of one column and one row are not', { skip }, async () => {
  const { report } = await read(
    '<table class=MsoTableGrid><tr><td colspan=1 rowspan=1><p class=MsoNormal>a</p></td></tr></table>' +
      '<table class=MsoTableGrid><tr><td colspan=2><p class=MsoNormal>&nbsp;</p></td></tr><tr><td rowspan=2><p class=MsoNormal>North &amp; <b>South</b></p></td><td><p class=MsoNormal>b</p></td></tr></table>' +
      '<p class=MsoNormal>Un fait<a style=\'mso-endnote-id:edn1\' href="#_edn1" name="_ednref1"><span>[i]</span></a></p>' +
      '<div style=\'mso-element:endnote-list\'><div style=\'mso-element:endnote\' id=edn1><p class=MsoEndnoteText><a style=\'mso-endnote-id:edn1\' href="#_ednref1"><span>[i]</span></a> Sa source.</p></div></div>',
  );
  assert.deepEqual(report.beyond, [
    { kind: 'merged', places: ['North & South'], count: 1 },
    { kind: 'endnote', places: ['Un fait'], count: 1 },
  ]);
});

// What Word 16 put on the clipboard (2026-12-31) for one field or form control a line; the styles taken out.
const FIELDS = readFileSync(new URL('./fixtures/word-fields-clipboard.html', import.meta.url), 'utf8');

test('fields and form controls are said as from a .docx, those read and plain containers are not', { skip }, async () => {
  const { markdown, report } = await markdownFromOfficeHtml(pandocRunner('pandoc'), FIELDS);
  assert.match(markdown, /^Field 1 is 2026 end\.$/m);
  assert.match(markdown, /^Control 8 is ☒$/m);
  assert.doesNotMatch(markdown, /DATE|MERGEFIELD/, 'an instruction is never text');
  const field = (/** @type {string} */ name, /** @type {string} */ place) => ({ kind: 'field', name, places: [place], count: 1 });
  assert.deepEqual(report.beyond?.filter((b) => b.kind === 'field'), [
    field('DATE', 'Field 1 is 2026 end.'),
    field('PAGE', 'Field 2 is 1 end.'),
    { kind: 'field', places: ['Field 4 is 3 end.'], count: 1 },
    field('NUMPAGES', 'Field 5 is 1 end.'),
    field('MERGEFIELD', 'Field 8 is «Client» end.'),
    field('XE', 'Field 9 is end.'),
    field('FORMCHECKBOX', 'Legacy is'),
    field('FORMDROPDOWN', 'Legacy list is'),
  ]);
  assert.deepEqual(report.beyond?.filter((b) => b.kind === 'control'), [
    { kind: 'control', places: ['Control 8 is ☒', 'Control 4 is Red', 'Control 6 is 2026-12-30', 'Control 3 is Red'], count: 4 },
  ]);
});

test('a field inside another, one never closed, a control around paragraphs', { skip }, async () => {
  const mark = (/** @type {string} */ inside) => `<!--[if supportFields]>${inside}<![endif]-->`;
  const at = (/** @type {string} */ where) => `<span style='mso-element:field-${where}'></span>`;
  const { markdown, report } = await read(
    `<p class=MsoNormal>${mark(`${at('begin')} IF ${at('begin')} REF a ${at('separator')}`)}x${mark(`${at('end')} = 1 "b" ${at('separator')}`)}b${mark(at('end'))}</p>` +
      `<w:Sdt Calendar="t"><p class=MsoNormal>Today</p></w:Sdt><p class=MsoNormal>${mark(`${at('end')}${at('begin')} HYPERLINK "u" `)}last</p>`,
  );
  assert.match(markdown, /last\s*$/);
  assert.deepEqual(report.beyond, [
    { kind: 'field', name: 'IF', places: ['xb'], count: 1 },
    { kind: 'control', places: ['Today'], count: 1 },
  ]);
});

test("an equation is read from Word's own, not from its picture", { skip }, async () => {
  const { markdown, report } = await read(
    '<p class=MsoNormal>Soit <!--[if gte msEquation 12]><m:oMath><m:sSup><m:e><i><span><m:r>x</m:r></span></i></m:e><m:sup><i><span><m:r>2</m:r></span></i></m:sup></m:sSup></m:oMath><![endif]-->' +
      '<![if !msEquation]><span><img width=9 height=19 src="file:///C:/clip.png"></span><![endif]> ici.</p>',
  );
  assert.match(markdown, /^Soit \$x\^\{?2\}?\$ ici\.\s*$/); // never GitHub's $`…`$, whatever Pandoc writes
  assert.equal(report.images, 0);
});

test('pictures are named and counted, never opened', { skip }, async () => {
  const { markdown, report } = await read('<p>A <img src="file://server/share/x.png" alt="Le plan"> B</p>');
  assert.match(markdown, /^A \\?\[image: Le plan\\?\] B\s*$/);
  assert.equal(report.images, 1);
});

test('nothing that runs, loads or hides has a way out', { skip }, async () => {
  const hostile =
    '<p onclick="run()">un<script>alert(1)</script><iframe src="http://example.com">x</iframe><object data="http://example.com"></object></p>' +
    '<p><a href="javascript:run()">deux</a> <a href="file://server/share">trois</a> <a href="https://example.com/?a=1&amp;b=2">quatre</a></p>' +
    '<p>&lt;script&gt;cinq&lt;/script&gt;</p><svg onload="run()"><text>x</text></svg><p style="display:none">six</p>' +
    '<p><span class="md2n-note" note="ftn1">sept</span><span class="md2n-math" equation="0">huit</span></p>';
  assert.doesNotMatch(clean(hostile).html, /onclick|onload|<script|<iframe|<object|<svg|alert|md2n-/);
  const { markdown, report } = await read(hostile);
  assert.doesNotMatch(markdown, /javascript:|file:|alert|run\(\)|six|(?<!\\)<script/);
  assert.match(markdown, /deux trois \[quatre\]\(https:\/\/example\.com\/\?a=1&b=2\)/);
  assert.match(markdown, /sept ?huit/, "a class of this project's in the source means nothing");
  assert.equal(report.unsafeLinks, 2);
});

// What Excel 16 and PowerPoint 16 put on the clipboard (2026-12-19), without their styles and the paths of their files.
const captured = (/** @type {string} */ name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const office = async (/** @type {string} */ html, plain = '') => (await markdownFromOfficeHtml(pandocRunner('pandoc'), html, { plain })).markdown;
const EXCEL = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta name=ProgId content=Excel.Sheet></head><body>';
const POWERPOINT = '<html><head><meta name=ProgId content=PowerPoint.Slide></head><body>';

test("Excel's cells are a table, the numbers a narrow column hides taken from the plain text", { skip }, async () => {
  const html = captured('excel-clipboard.html');
  assert.equal(isOfficeHtml(html), true);
  assert.match(html, /###/);
  assert.equal(await office(`${html}5\ufffd<p>90%;margin-t`), await office(html), 'what follows the page is not read');
  const markdown = await office(html, captured('excel-clipboard.txt'));
  assert.match(markdown, /^\| Poste +\| +Annee 1 \| Part \| Lien +\|\n\|-+\|-+:\|-+:\|-+\|\n/);
  assert.match(markdown, /\| Materiel +\| +12000,50\.00 \| +25% \| a \\\| b +\|/);
  assert.match(markdown, /\| Licences<br>an 2 \| +-3500,0\.00 \| +75% \| \\<x\\> & y +\|/);
  assert.match(markdown, /\[Site\]\(https:\/\/example\.com\/a\)/);
  // Another plain text than these cells': no number goes to the wrong place.
  assert.match(await office(html, 'a\tb'), /Materiel +\| +(?:\\?#){3} /);
});

test('one cell of Excel stays plain text', () => {
  assert.equal(isOfficeHtml(`${EXCEL}<table><tr><td>12</td></tr></table>`), false);
  assert.equal(isOfficeHtml(`${EXCEL}<table><tr><td>12</td><td>13</td></tr></table>`), true);
});

test("PowerPoint's text keeps its lists, levels, bold, italic and links", { skip }, async () => {
  const markdown = await office(captured('powerpoint-clipboard.html'));
  assert.equal(
    markdown.trim(),
    '- Premier point\n  - **Sous-point** en gras\n- Puis *italique* et [lien](https://example.com/a)\n\n1.  Etape un\n2.  Etape deux\n\nSans puce é',
  );
});

test("PowerPoint's table, which has no plain text, is a table", { skip }, async () => {
  assert.match(await office(captured('powerpoint-table-clipboard.html')), /^\| Nom +\| Valeur \|\n\|-+\|-+\|\n\| Serveur \| 1<br>2 +\|\s*$/);
});

test('Excel and PowerPoint open no way out that Word has not', { skip }, async () => {
  const hostile = '<script>alert(1)</script><a href="javascript:run()">un</a> <a href="file://server/share">deux</a><img src="file://server/x.png"><iframe src="http://example.com"></iframe>';
  for (const html of [`${EXCEL}<table><tr><td onclick="run()">${hostile}</td><td align="right onload=run()">b</td></tr></table>`, `${POWERPOINT}<div class=O1 onclick="run()">${hostile}</div>`]) {
    assert.doesNotMatch(cleanOfficeHtml(html, { images: 0, drawings: 0, looseEnds: 0 }).html, /onclick|onload|<script|<iframe|<img|alert/);
    assert.doesNotMatch(await office(html), /javascript:|file:|alert|run\(\)/);
  }
});

test('broken HTML ends, and keeps its text', { skip }, async () => {
  for (const [body, text] of [
    ['<p>a <b>b <i>c</p><p>d', /a[\s\S]*b[\s\S]*c[\s\S]*d/],
    ['</td></table></p>a', /a/],
    ['<p>1 < 2 & 3 > "2\'</p>', /1 \\?< 2 & 3 \\?> "2'/],
    ['<p>a</p><p title="jamais fermé>b</p>', /^a\s*$/],
    ['<p>a</p><!-- jamais fermé <p>b</p>', /^a\s*$/],
    ['<p>a</p><style>p { color: red', /^a\s*$/],
  ]) {
    assert.match((await read(/** @type {string} */ (body))).markdown, /** @type {RegExp} */ (text), String(body));
  }
});

test('HTML made to hang the reader takes a time that grows with its length, not with its square', () => {
  const of = (/** @type {string} */ piece) => piece.repeat(Math.ceil(400_000 / piece.length));
  const hostile = [
    of('<b>') + 'a', of('<b><i>'), of('<p><div>'), of('<'), of('<a ="'), of('<a '), of('<!--'), of('<table><tr><td>'),
    `<p>a${of(' \u00a0')}b</p>`, `<p ${of('a')}>x</p>`, `<a style="${of('mso-comment-reference:')}">x</a>`,
    `<!--[if ${of('vml ')}-->`, `<!--[if gte vml 1]><v:group>${of('<v:textbox>')}<![endif]-->`,
    `<!--[if gte msEquation 12]><m:oMath>${of('<m:r>')}${of('</m:e>')}<![endif]-->`,
  ];
  for (const body of hostile) {
    const started = Date.now();
    clean(body);
    assert.ok(Date.now() - started < 3000, `${Date.now() - started} ms for ${body.slice(0, 60)}`);
  }
  const report = { images: 0, drawings: 0, looseEnds: 0 };
  const others = [
    [EXCEL + of('<table><tr><td>'), ''], [EXCEL + of('<td>'), ''], [`${EXCEL}<table>${of('<tr><td>###</td></tr>')}`, of('###\n')],
    ...['"', '"\n', '"\t', '"a\n"', '"""\t"""\n'].map((piece) => [`${EXCEL}<table><tr><td>###</td><td>a</td></tr></table>`, of(piece)]),
    [POWERPOINT + of('<div>'), ''], [POWERPOINT + of("<span style='font-weight:bold'>"), ''], [`${POWERPOINT}<div style="${of('mso-special-format:')}">x</div>`, ''],
  ];
  for (const [html, plain] of others) {
    const started = Date.now();
    isOfficeHtml(html);
    cleanOfficeHtml(html, report, plain);
    assert.ok(Date.now() - started < 3000, `${Date.now() - started} ms for ${html.slice(90, 200)} and ${JSON.stringify(plain.slice(0, 12))}`);
  }
});

test('content above the limit is refused before it is read', async () => {
  const convert = () => assert.fail('Pandoc was run');
  await assert.rejects(markdownFromOfficeHtml(convert, word('<p>abc</p>'), { limits: { confirmAbove: 10 } }), WordContentTooLargeError);
});

test('the Markdown fits between what is before and after the caret', () => {
  assert.equal(placedMarkdown('**mot**\n', 'Un ', ' ici.'), '**mot**', 'a piece of a sentence stays in it');
  assert.equal(placedMarkdown('# T\n\na\n', '', ''), '# T\n\na\n');
  assert.equal(placedMarkdown('- a\n- b\n', 'Texte', 'Suite'), '\n\n- a\n- b\n\n');
  assert.equal(placedMarkdown('- a\n- b\n', 'Texte\n', '\nSuite'), '\n- a\n- b\n');
  assert.equal(placedMarkdown('- a\n- b\n', 'Texte\n\n', '\n\nSuite'), '- a\n- b');
  assert.equal(placedMarkdown('a[^1] \\[^1]\n\n[^1]: n\n', 'x[^2]\n\n', '\n\n[^2]: m\n'), 'a[^3] \\[^1]\n\n[^3]: n', "notes' numbers do not meet");
});

// What ChatGPT without an account put on the clipboard (2026-12-29, *Copy response*), its classes, styles and empty
// comments taken out: the plain text has lost the headings, the table's rule and the fences.
const ASSISTANT = readFileSync(new URL('./fixtures/assistant-clipboard.html', import.meta.url), 'utf8');
const ASSISTANT_PLAIN = readFileSync(new URL('./fixtures/assistant-clipboard.txt', import.meta.url), 'utf8');

test("a page's HTML is taken when its plain text has lost the structure, and only then", () => {
  assert.equal(isStructuredHtml(ASSISTANT, ASSISTANT_PLAIN), true);
  for (const plain of ['# Titre\n\nTexte', 'a\n\n```mermaid\ngraph TD\n```', '| a | b |\n|---|---|\n| 1 | 2 |', 'a | b\n---|---\n1 | 2']) assert.equal(isStructuredHtml(ASSISTANT, plain), false, plain);
  assert.equal(isStructuredHtml('<p>Un <b>mot</b>.</p>', 'Un mot.'), false);
  assert.equal(isStructuredHtml(word('<h1>a</h1>'), 'a'), false, "Word's has its own way");
  assert.equal(isStructuredHtml('<meta name=Generator content="md2nativedocx"><h1>a</h1>', 'a'), false);
});

test("an assistant's answer reads as the Markdown it was", { skip }, async () => {
  const { markdown, report, formatted } = await markdownFromOfficeHtml(pandocRunner('pandoc'), ASSISTANT, { plain: ASSISTANT_PLAIN });
  const has = (/** @type {string} */ part) => assert.ok(markdown.includes(part), `missing:\n${part}\n\nin:\n${markdown}`);
  has('# Comment calculer une moyenne ?\n');
  has('est : $\\text{Moyenne} = \\frac{\\text{Somme des valeurs}}{\\text{Nombre de valeurs}}$.');
  assert.match(markdown, /(?:\$\$|``` math\n)M = \\frac\{x_1\+x_2\+\\cdots\+x_n\}\{n\}(?:\$\$|\n```)/); // Pandoc 3.1.3, then 3.15
  has('1.  Additionner les valeurs.\n    - Exemple : $10 + 12 + 14 = 36$.\n2.');
  has('## Exemple en Python\n\n```python\nnotes = [10, 12, 14]\nmoyenne = sum(notes) / len(notes)\n\nprint(moyenne)  # 12.0\n```');
  assert.match(markdown, /\| Opération +\| Résultat \|\n\|-+\|-+\|\n\| Somme +\| 36 /);
  has('## Diagramme du calcul\n\n```mermaid\nflowchart TD\n    A["Notes : 10, 12, 14"] --> B');
  has('[Wikipédia – Moyenne](https://fr.wikipedia.org/wiki/Moyenne).');
  assert.equal(formatted, true);
  assert.deepEqual(Object.values(report).filter(Boolean), []);
});

// The shape of Gemini's *Copy* (2026-12-29): its plain text is Markdown, with the nested items at the margin.
test('a nested list flattened in the plain text is read from the HTML', { skip }, async () => {
  const html =
    '<div><h2>Titre</h2><div>Soit <span class="math-inline" data-math="a &lt; \\frac{S}{N}">$a &lt; \\frac{S}{N}$</span>.</div><br><div><div class="math-block" data-math="M = 1">$$M = 1$$</div></div>' +
    '<blockquote><div>Citation</div><br></blockquote><ol start="1"><li><p>Un</p><ul><li><p>Sous</p></li></ul></li><li><p>Deux</p></li></ol></div>';
  const flat = '## Titre\n\nSoit $a < \\frac{S}{N}$.\n\n$$M = 1$$\n\n> Citation\n\n1. Un\n* Sous\n\n\n2. Deux\n';
  assert.equal(isStructuredHtml(html, flat), true);
  assert.equal(isStructuredHtml(html, flat.replace('* Sous', '   * Sous')), false, 'its Markdown is right');
  assert.equal(isStructuredHtml('<h2>T</h2><ul><li>a</li></ul><ol><li>b</li></ol>', '## T\n\n* a\n\n1. b'), false, 'nothing nested');
  const { markdown } = await markdownFromOfficeHtml(pandocRunner('pandoc'), html, { plain: flat });
  assert.match(markdown, /^## Titre\n\nSoit \$a < \\frac\{S\}\{N\}\$\.\n\n(?:\$\$M = 1\$\$|``` math\nM = 1\n```)\n\n> Citation\n\n1\.  Un\n    - Sous\n2\.  Deux\n*$/);
});

// What Copilot put on the clipboard (2026-12-29, *Copier*, personal account): code without a name, a `div` a line, and
// the inline formulas' delimiters without their backslashes. Its plain text has a line that starts with `# `, in Python.
const COPILOT = readFileSync(new URL('./fixtures/copilot-clipboard.html', import.meta.url), 'utf8');
const COPILOT_PLAIN = readFileSync(new URL('./fixtures/copilot-clipboard.txt', import.meta.url), 'utf8');

test("Copilot's answer reads as the Markdown it was", { skip }, async () => {
  assert.equal(isStructuredHtml(COPILOT, COPILOT_PLAIN), true, 'a comment in Python is not a heading');
  const { markdown, report } = await markdownFromOfficeHtml(pandocRunner('pandoc'), COPILOT, { plain: COPILOT_PLAIN });
  const has = (/** @type {string} */ part) => assert.ok(markdown.includes(part), `missing:\n${part}\n\nin:\n${markdown}`);
  has('# 📘 Comment calculer une moyenne ?\n\n## 1. Définition');
  has('la formule est : $\\bar{x}=\\frac{x_1+x_2+\\cdots+x_n}{n}$, où (n) désigne');
  has('\\boxed{\\bar{x}=\\frac{\\sum_{i=1}^{n}x_i}{n}}');
  has('1.  **Additionner les valeurs**\n    - Exemple : 10, 12 et 14.');
  assert.match(markdown, /\| Valeur +\| Nombre \|\n\|-+\|-+:\|\n/);
  has('```\nnotes = [10, 12, 14]\n\nmoyenne = sum(notes) / len(notes)\n\nprint("Moyenne :", moyenne)\n# Résultat : 12.0\n```');
  has('```mermaid\nflowchart TD\n    A[Début] --> B[Additionner les valeurs]\n    B --> C');
  assert.deepEqual(Object.values(report).filter(Boolean), []);
});

test('code copied a div a line, without a heading or a table around it', { skip }, async () => {
  const code = (/** @type {string[]} */ ...lines) => `<p><span></span></p>${lines.map((line) => `<div><span>${line}</span></div>`).join('')}<p></p>`;
  const page = async (/** @type {string} */ html) => (await markdownFromOfficeHtml(pandocRunner('pandoc'), html)).markdown.trim();
  const diagram = code('sequenceDiagram', '&nbsp;&nbsp;&nbsp; A-&gt;&gt;B: un&lt;br/&gt;deux');
  assert.equal(isStructuredHtml(diagram, 'sequenceDiagram\n    A->>B: un<br/>deux'), true);
  assert.equal(await page(diagram), '```mermaid\nsequenceDiagram\n    A->>B: un<br/>deux\n```');
  assert.equal(await page(code('if a &lt; b:', '', '&nbsp;&nbsp;&nbsp; f("$\\alpha$")')), '```\nif a < b:\n\n    f("$\\alpha$")\n```');
  assert.equal(await page(code('graph = plot(x)')), '```\ngraph = plot(x)\n```', 'not a diagram');
  assert.equal(await page(code('@startuml', 'A -&gt; B', '@enduml')), '```plantuml\n@startuml\nA -> B\n@enduml\n```');
});

test('TeX left as text is a formula; a path or a price is not', { skip }, async () => {
  const page = async (/** @type {string} */ html) => (await markdownFromOfficeHtml(pandocRunner('pandoc'), html)).markdown.trim();
  assert.equal(await page('<p>Soit $n \\times m$ et (voir (\\frac{a}{f(b)})).</p>'), 'Soit $n \\times m$ et (voir $\\frac{a}{f(b)}$).');
  assert.equal(await page('<p><code>$\\alpha$</code></p>'), '`$\\alpha$`');
  for (const text of ['le dossier (C:\\Users\\nom)', 'le partage (\\\\serveur\\commun)', 'le fichier (src\\bin)', 'de 5 $ à 10 $ (HT)']) {
    assert.ok(!cleanOfficeHtml(`<p>${text}</p>`, { images: 0, drawings: 0, looseEnds: 0 }).formulas.length, text);
  }
});

test("a page's HTML goes through the same allowlist", { skip }, async () => {
  const page = async (/** @type {string} */ html) => (await markdownFromOfficeHtml(pandocRunner('pandoc'), html)).markdown.trim();
  assert.equal(await page('<h2 onclick="x()">T</h2><script>alert(1)</script><button>Copy</button><p><a href="javascript:x()">lien</a></p>'), '## T\n\nlien');
  assert.equal(await page('<div>une ligne</div><div>une autre</div>'), 'une ligne\n\nune autre');
  assert.equal(await page('<pre><code class="hljs language-x&quot;><script>">a &lt;b&gt;</code></pre>'), '```\na <b>\n```');
  assert.equal(await page('<p>x<span class="katex-html" aria-hidden="true">x</span></p>'), 'x');
  assert.equal(await page('<p><math><annotation encoding="application/x-tex">a &lt; b</annotation></math></p>'), '$a < b$');
});

test("a page made to be slow is read in time", () => {
  const started = Date.now();
  for (const piece of ['<math><annotation ', '<div><pre>', '<span>\n', 'mermaid<pre><code class="language-', '(\\', '$\\a', '<p><span></span></p><div><span>', '<h1>a']) cleanOfficeHtml(piece.repeat(20_000), { images: 0, drawings: 0, looseEnds: 0 });
  assert.ok(Date.now() - started < 5_000, `${Date.now() - started} ms`);
});
