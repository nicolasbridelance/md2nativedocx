import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareNote, wikilinkText, literalMarkdown } from '../src/obsidian-markdown.mjs';

/**
 * A vault in memory, resolved the way Obsidian does for these tests: by path relative to the note first,
 * then by name anywhere in the vault. Nothing outside `files` exists.
 */
function memoryVault(files) {
  const fileOf = (path) => {
    const name = path.replace(/^.*\//, '');
    const dot = name.lastIndexOf('.');
    return { path, basename: dot === -1 ? name : name.slice(0, dot), extension: dot === -1 ? '' : name.slice(dot + 1).toLowerCase() };
  };
  const normal = (path) => {
    const parts = [];
    for (const part of path.split('/')) {
      if (part === '..') {
        if (parts.length === 0) return null; // leaves the vault
        parts.pop();
      } else if (part !== '.' && part !== '') parts.push(part);
    }
    return parts.join('/');
  };
  return {
    resolve(link, from) {
      const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
      for (const candidate of [normal(dir + link), normal(dir + link + '.md'), normal(link), normal(link + '.md')]) {
        if (candidate !== null && candidate in files) return fileOf(candidate);
      }
      const byName = Object.keys(files).find((p) => p.endsWith(`/${link}`) || p.endsWith(`/${link}.md`) || p === `${link}.md`);
      return byName ? fileOf(byName) : null;
    },
    async readText(file) {
      return /** @type {string} */ (files[file.path]);
    },
    async readBinary(file) {
      return new TextEncoder().encode(String(files[file.path]));
    },
  };
}

test('wikilinks become the text Obsidian shows', () => {
  assert.equal(wikilinkText('Note'), 'Note');
  assert.equal(wikilinkText('folder/Note.md'), 'Note');
  assert.equal(wikilinkText('Note|the note'), 'the note');
  assert.equal(wikilinkText('Note\\|alias'), 'alias');
  assert.equal(wikilinkText('Note#Part'), 'Note > Part');
  assert.equal(wikilinkText('Note#Part#Sub'), 'Note > Part > Sub');
  assert.equal(wikilinkText('#Part'), 'Part');
  assert.equal(wikilinkText('Note#^abc'), 'Note');
});

test('a link is written as literal text, whatever its name holds', async () => {
  const { markdown } = await prepareNote('See [[a*b_c [x] @ref $1 <b>]] now.', 'n.md', memoryVault({}));
  assert.equal(markdown, 'See a\\*b\\_c \\[x\\] \\@ref \\$1 \\<b\\> now.');
  assert.equal(literalMarkdown('<script>'), '\\<script\\>');
});

test('nothing changes inside code: fences (Mermaid comments included) and inline code', async () => {
  const note = [
    'Text `[[not a link]]` and `` %% `` too.',
    '```mermaid',
    'flowchart LR',
    '  %% a Mermaid comment',
    '  A[[subroutine]] --> B',
    '```',
    '> [!note]',
    '> ```mermaid',
    '> %% inside a callout',
    '> ```',
    '~~~~',
    '![[image.png]] ^id',
    '~~~~',
  ].join('\n');
  const { markdown, resources } = await prepareNote(note, 'n.md', memoryVault({ 'image.png': 'PNG' }));
  assert.equal(markdown, note);
  assert.deepEqual(resources, {});
});

test('%% comments are left out, on one line or several, without merging paragraphs', async () => {
  const note = ['First %%hidden%% visible.', '', '%%', 'a whole', 'hidden block', '%%', '', 'Second %%starts', 'and ends%% here.'].join('\n');
  const { markdown, warnings } = await prepareNote(note, 'n.md', memoryVault({}));
  assert.equal(markdown, ['First  visible.', '', '', 'Second ', ' here.'].join('\n'));
  assert.deepEqual(warnings, []);
});

test('a comment left open is reported', async () => {
  const { markdown, warnings } = await prepareNote('Kept %%lost\nlost too', 'n.md', memoryVault({}));
  assert.equal(markdown, 'Kept ');
  assert.match(warnings[0], /not closed/);
});

test('block ids are left out, at the end of a line or alone on one', async () => {
  const { markdown } = await prepareNote('A paragraph. ^abc-1\n\n- item\n\n^list-id\n\nNot an id^here', 'n.md', memoryVault({}));
  assert.equal(markdown, 'A paragraph.\n\n- item\n\n\nNot an id^here');
});

test('images embedded with ![[…]] or ![](…) are read from the vault under names of their own', async () => {
  const vault = memoryVault({ 'att/pic.png': 'PNG1', 'notes/rel.JPG': 'JPG', 'Diagram one.svg': 'SVG' });
  const note = ['![[pic.png]]', '![[pic.png|300]] and ![[pic.png|300x200]]', '![[pic.png|A caption]]', '![alt](rel.JPG)', '![](<Diagram one.svg>) ![](Diagram%20one.svg)', '![web](https://example.com/x.png)'].join('\n');
  const { markdown, resources, warnings } = await prepareNote(note, 'notes/n.md', vault);
  assert.equal(
    markdown,
    [
      '![](md2n-image-1.png)',
      '![](md2n-image-1.png){width=300px} and ![](md2n-image-1.png){width=300px height=200px}',
      '![A caption](md2n-image-1.png)',
      '![alt](md2n-image-2.jpg)',
      '![](md2n-image-3.svg) ![](md2n-image-3.svg)',
      '![web](https://example.com/x.png)',
    ].join('\n'),
  );
  assert.deepEqual(Object.keys(resources), ['md2n-image-1.png', 'md2n-image-2.jpg', 'md2n-image-3.svg']);
  assert.equal(new TextDecoder().decode(resources['md2n-image-2.jpg']), 'JPG');
  assert.deepEqual(warnings, []);
});

test('a path outside the vault, or a missing file, is left out with a warning', async () => {
  const vault = memoryVault({ 'secret.png': 'NO' });
  const { markdown, resources, warnings } = await prepareNote('![x](../../../etc/passwd.png)\n![[missing.png]]\n![y](C:/Windows/win.png)', 'a/n.md', vault);
  assert.equal(markdown, 'x\nmissing.png\n![y](C:/Windows/win.png)');
  assert.deepEqual(resources, {});
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /not found in the vault.*passwd/);
});

test('a URL-like Windows path is left to the converter, which reads no file', async () => {
  // `C:/…` reads as a URL scheme: Pandoc gets it as is and, reading nothing, reports the image left out.
  const { markdown } = await prepareNote('![y](C:/x.png)', 'n.md', memoryVault({}));
  assert.equal(markdown, '![y](C:/x.png)');
});

test('a file that is not an image is written as its name, with a warning', async () => {
  const { markdown, warnings } = await prepareNote('![[report.pdf]]', 'n.md', memoryVault({ 'report.pdf': '%PDF' }));
  assert.equal(markdown, 'report.pdf');
  assert.match(warnings[0], /\.pdf file/);
});

test('a note embedded alone on its line is written in its place, front matter left out, links rewritten', async () => {
  const vault = memoryVault({
    'Other.md': '---\ntags: [x]\n---\n# Other\n\nSee [[Third|third]] and ![[pic.png]].\n',
    'pic.png': 'P',
  });
  const { markdown, resources } = await prepareNote('Before\n\n![[Other]]\n\nAfter', 'n.md', vault);
  assert.equal(markdown, 'Before\n\n# Other\n\nSee third and ![](md2n-image-1.png).\n\nAfter');
  assert.deepEqual(Object.keys(resources), ['md2n-image-1.png']);
});

test('an embed inside a callout or a list item stays inside it', async () => {
  const vault = memoryVault({ 'Part.md': 'line one\n\nline two' });
  const { markdown } = await prepareNote('> [!info]\n> ![[Part]]\n\n- ![[Part]]', 'n.md', vault);
  assert.equal(markdown, '> [!info]\n> line one\n>\n> line two\n\n- line one\n\n  line two');
});

test('a heading or a block of another note is embedded alone', async () => {
  const vault = memoryVault({
    'Doc.md': '# Doc\n\nintro\n\n## Part A\n\nA text\n\n### A.1\n\nsub\n\n## Part B\n\nB text\n\nFirst line\nthe block ^blk\n\nafter',
  });
  const { markdown } = await prepareNote('![[Doc#Part A]]\n\n![[Doc#^blk]]', 'n.md', vault);
  assert.equal(markdown, '## Part A\n\nA text\n\n### A.1\n\nsub\n\nFirst line\nthe block');
});

test('a note that embeds itself is written once, with a warning', async () => {
  const vault = memoryVault({ 'A.md': 'A text\n\n![[B]]', 'B.md': 'B text\n\n![[A]]' });
  const { markdown, warnings } = await prepareNote(await vault.readText({ path: 'A.md' }), 'A.md', vault);
  assert.equal(markdown, 'A text\n\nB text\n\nA');
  assert.match(warnings[0], /embeds itself/);
});

test('a note embedded inside a line, or one that is missing, is written as its name', async () => {
  const vault = memoryVault({ 'Part.md': 'text' });
  const { markdown, warnings } = await prepareNote('Inline ![[Part]] here.\n\n![[Nowhere#X]]\n\n![[Part#Missing]]', 'n.md', vault);
  assert.equal(markdown, 'Inline Part here.\n\nNowhere \\> X\n\nPart \\> Missing');
  assert.equal(warnings.length, 3);
});

test('the exported note keeps its front matter as is', async () => {
  const note = '---\ntitle: "[[Not rewritten]]"\n---\n\n[[Link]] %%c%%';
  const { markdown } = await prepareNote(note, 'n.md', memoryVault({}));
  assert.equal(markdown, '---\ntitle: "[[Not rewritten]]"\n---\n\nLink ');
});
