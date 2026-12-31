import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'md2nativedocx.mjs');

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pptx-cli-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('exports a deck: one slide per mermaid block, titled by its heading', () => {
  withDir((dir) => {
    const md = join(dir, 'deck.md');
    const out = join(dir, 'deck.pptx');
    writeFileSync(md, '# Flow\n\n```mermaid\ngraph TD\n A --> B\n```\n\n# Seq\n\n```mermaid\nsequenceDiagram\n A->>B: hi\n```\n');
    const stdout = execFileSync('node', [cli, md, '-o', out], { encoding: 'utf8' });
    assert.match(stdout, /Wrote deck\.pptx \(2 slides\)/);
    const zip = new AdmZip(readFileSync(out));
    assert.match(zip.readAsText('ppt/slides/slide1.xml'), /Flow/);
    assert.match(zip.readAsText('ppt/slides/slide2.xml'), /<p:cxnSp>/);
  });
});

test('with --diagrams-only, a document without a diagram fails with exit code 1 and writes nothing', () => {
  withDir((dir) => {
    const md = join(dir, 'prose.md');
    writeFileSync(md, '# Only prose\n\nText.\n');
    const r = spawnSync('node', [cli, md, '-o', join(dir, 'x.pptx'), '--diagrams-only'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no ```mermaid block/);
    assert.equal(existsSync(join(dir, 'x.pptx')), false);
  });
});

/** Converts in a folder of its own; `files` are written beside the Markdown. */
function deckOf(markdown, args = [], files = {}) {
  return withDir((dir) => {
    for (const [name, data] of Object.entries(files)) writeFileSync(join(dir, name), data);
    writeFileSync(join(dir, 'doc.md'), markdown);
    const run = spawnSync('node', [cli, 'doc.md', '-o', 'doc.pptx', ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const zip = new AdmZip(readFileSync(join(dir, 'doc.pptx')));
    const names = zip.getEntries().map((e) => e.entryName);
    const slides = names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((x, y) => x.length - y.length || (x < y ? -1 : 1)).map((n) => zip.readAsText(n));
    return { run, names, slides, zip };
  });
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('an ordinary document keeps its text, lists and tables, its diagrams as shapes (ADR 0019)', () => {
  const { slides, names, zip, run } = deckOf(
    '# Report\n\n## Plan\n\nSome *text*:\n\n- one\n- two\n\n## Flow\n\nSee it:\n\n```mermaid\ngraph LR\n A["R&D <x>"] --> B\n```\n\n## Data\n\n| a | b |\n|---|---|\n| 1 | 2 |\n',
  );
  assert.equal(slides.length, 4);
  assert.match(run.stdout, /4 slides/);
  assert.match(slides[1], /one[\s\S]*two/);
  assert.match(slides[2], /See it[\s\S]*<p:grpSp>[\s\S]*R&amp;D &lt;x&gt;[\s\S]*<p:cxnSp>/);
  assert.match(slides[3], /<a:tbl>/);
  // Nothing is left of the placeholder pictures.
  assert.deepEqual(names.filter((n) => n.startsWith('ppt/media/')), []);
  assert.doesNotMatch(slides.join(''), /<p:pic>|md2n-/);
  assert.doesNotMatch(zip.readAsText('[Content_Types].xml'), /Extension="png"/);
});

test('a numbered item is indented from its number, tight or loose, nested or not', () => {
  const { slides } = deckOf('## A\n\n1. one\n\n2. two\n\n   - x\n     1. deep\n');
  const numbered = [...slides[0].matchAll(/<a:pPr([^>]*)><a:buAutoNum/g)].map((m) => m[1]);
  assert.equal(numbered.length, 3);
  for (const attributes of numbered) assert.match(attributes, /indent="-342900"/);
});

test('captions, references, callouts and revisions are settled before the slides are laid out', () => {
  const { slides } = deckOf(
    '---\nlang: fr\n---\n\n## A\n\nVoir @fig:f, {++neuf++}.\n\n```{.mermaid #fig:f caption="Le flux"}\ngraph LR\n A --> B\n```\n\n## B\n\n> [!TIP]\n> Astuce.\n',
  );
  assert.match(slides[0], /figure 1/);
  assert.match(slides[0], /u="sng"[^>]*>(?:<[^>]*>)*neuf/);
  assert.match(slides[0], /Figure 1[\s\S]*Le flux/);
  assert.match(slides[1], /Conseil[\s\S]*Astuce/);
});

test('pictures: the disk ones are taken, a web one never, none under --sandbox', () => {
  const markdown = '## A\n\ntext\n\n![](photo%20été.png)\n\n## B\n\n![logo](https://example.invalid/a.png)\n\n## C {background-image="https://example.invalid/b.png"}\n\nend\n';
  const files = { 'photo été.png': PNG };
  const open = deckOf(markdown, [], files);
  assert.equal(open.names.filter((n) => n.startsWith('ppt/media/')).length, 1);
  assert.match(open.slides.join(''), /descr="photo-été\.png"/);
  assert.match(open.run.stderr, /web address, which is never fetched/);
  const closed = deckOf(markdown, ['--sandbox'], files);
  assert.equal(closed.names.filter((n) => n.startsWith('ppt/media/')).length, 0);
  assert.match(closed.run.stderr, /sandbox mode reads no image/);
  for (const { zip, names } of [open, closed]) {
    for (const n of names.filter((x) => x.endsWith('.rels'))) assert.doesNotMatch(zip.readAsText(n), /TargetMode="External"/);
  }
});

test('under --sandbox a diagram is still drawn, and no picture is opened from a title or speaker notes', () => {
  const markdown = '---\ntitle: "T ![mark](//host.invalid/s/a.png)"\n---\n\n## A\n\ntext\n\n```mermaid\ngraph LR\n A --> B\n```\n\n::: notes\nsay ![shown](//host.invalid/s/b.png)\n:::\n';
  for (const args of [[], ['--sandbox']]) {
    const { slides, names, zip } = deckOf(markdown, args);
    assert.match(slides[1], /<p:cxnSp>/);
    assert.match(slides[0], /mark/);
    assert.match(zip.readAsText(names.find((n) => /notesSlide\d+\.xml$/.test(n))), /shown/);
    assert.deepEqual(names.filter((n) => n.startsWith('ppt/media/')), []);
  }
});

test('--slide-level chooses the heading that starts a slide', () => {
  const markdown = '## A\n\n### x\n\na\n\n### y\n\nb\n';
  assert.equal(deckOf(markdown).slides.length, 1);
  assert.equal(deckOf(markdown, ['--slide-level', '3']).slides.length, 3);
  const bad = withDir((dir) => {
    writeFileSync(join(dir, 'a.md'), markdown);
    return spawnSync('node', [cli, 'a.md', '-o', 'a.pptx', '--slide-level', '9'], { cwd: dir, encoding: 'utf8' });
  });
  assert.equal(bad.status, 2);
});

test('a deck of diagrams only needs no Pandoc; an ordinary document says it does', () => {
  withDir((dir) => {
    const flow = '```mermaid\ngraph TD\n A --> B\n```\n';
    writeFileSync(join(dir, 'only.md'), `# T\n\n${flow}`);
    writeFileSync(join(dir, 'more.md'), `Text\n\n${flow}`);
    const run = (name) => spawnSync('node', [cli, `${name}.md`, '-o', `${name}.pptx`], { cwd: dir, encoding: 'utf8', env: { ...process.env, MD2NATIVEDOCX_PANDOC_BIN: join(dir, 'no-pandoc') } });
    assert.equal(run('only').status, 0);
    const more = run('more');
    assert.equal(more.status, 1);
    assert.match(more.stderr, /install Pandoc/);
    assert.match(more.stderr, /--diagrams-only/);
  });
});

test('rejects an output path escaping the working directory', () => {
  withDir((dir) => {
    const md = join(dir, 'deck.md');
    writeFileSync(md, '```mermaid\ngraph TD\n A --> B\n```\n');
    const r = spawnSync('node', [cli, 'deck.md', '-o', '../escape.pptx'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /escapes the working directory/);
  });
});

test('writes an export log next to the deck, same header as the .docx log', () => {
  withDir((dir) => {
    const md = join(dir, 'deck.md');
    writeFileSync(md, '# Flow\n\n```mermaid\ngraph TD\n A --> B\n```\n');
    execFileSync('node', [cli, md, '-o', join(dir, 'deck.pptx')], { encoding: 'utf8' });
    const log = readFileSync(join(dir, 'deck.log'), 'utf8');
    assert.match(log, /^md2nativedocx export log/);
    assert.match(log, /^Warnings: 0$/m);
    assert.match(log, /^Slides: 1$/m);
  });
});

test('keeps the .pptx and exits 0 when only the log cannot be written, as for a .docx', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-log-'));
  try {
    writeFileSync(join(dir, 'd.md'), '```mermaid\ngraph TD\n A --> B\n```\n');
    mkdirSync(join(dir, 'd.log'));
    const r = spawnSync('node', [cli, 'd.md', '-o', 'd.pptx', '--diagrams-only'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /export log could not be written/);
    assert.ok(existsSync(join(dir, 'd.pptx')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
