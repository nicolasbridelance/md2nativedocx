import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { mergeWordEdits } from '../src/merge/word-merge.mjs';

const CLI = fileURLToPath(new URL('../bin/md2nativedocx.mjs', import.meta.url));

const SOURCE = `---
title: Rapport d'essai
lang: fr
references:
- id: smith2020
  type: book
  author: [{family: Smith, given: Jane}]
  issued: 2020
  title: Measuring things
---

<!-- note de l'auteur -->

# Contexte {#ctx}

Le __premier__ essai a eu lieu
en mars. Selon [@smith2020], la mesure reste stable[^stab].

[^stab]: Environ cinq pour cent.

Un paragraphe de trop ici.

\`\`\`mermaid
%% ne pas toucher
flowchart TD
  a[Préparer] --> b{Conforme ?}
  b -- oui --> c[Livrer]
  b -- non --> d[Corriger]
  d --> a
\`\`\`

| Lot | Valeur |
|:---|---:|
| A | 12 |
| B | 15 |

Voir la [documentation][doc], puis la fin.

[doc]: https://example.com/doc
`;

/** The document made from `markdown`, its `document.xml` (or another part) edited as Word would.
 * @param {string} markdown @param {(xml: string) => string} edit @param {string} [part] */
async function edited(markdown, edit, part = 'word/document.xml') {
  const zip = new AdmZip((await convert(markdown)).document);
  const xml = zip.readAsText(part);
  const out = edit(xml);
  assert.notEqual(out, xml, 'the edit must change something');
  zip.updateFile(part, Buffer.from(out, 'utf8'));
  return zip.toBuffer();
}
/** Takes out the paragraph holding a text. @param {string} text */
const withoutParagraph = (text) => (/** @type {string} */ xml) => {
  const at = xml.indexOf(text);
  const start = Math.max(xml.lastIndexOf('<w:p>', at), xml.lastIndexOf('<w:p ', at));
  return xml.slice(0, start) + xml.slice(xml.indexOf('</w:p>', at) + 6);
};

test('mergeWordEdits: an untouched document gives the Markdown back to the character, CRLF and BOM included', async () => {
  const document = (await convert(SOURCE)).document;
  assert.deepEqual(await mergeWordEdits(SOURCE, document), { markdown: SOURCE, applied: 0, warnings: [], notes: [] });
  const windows = `﻿${SOURCE.replace(/\n/g, '\r\n')}`;
  assert.equal((await mergeWordEdits(windows, document)).markdown, windows);
});

test('mergeWordEdits: text, table, box, title and a deleted paragraph, the rest as the author wrote it', async () => {
  const document = await edited(SOURCE, (xml) =>
    withoutParagraph('trop')(xml)
      .replace('premier', 'second')
      .replace('>15<', '>quinze virgule cinq<')
      .replaceAll('Livrer', 'Livrer vite')
      .replace('Rapport', 'Bilan'),
  );
  const { markdown, warnings, notes } = await mergeWordEdits(SOURCE, document);
  assert.deepEqual(warnings, []);
  assert.deepEqual(notes, [{ line: 21, message: 'deleted in Word: Un paragraphe de trop ici.' }]);
  assert.equal(
    markdown,
    SOURCE.replace('premier', 'second')
      .replace('| 15 |', '| quinze virgule cinq |')
      .replace('[Livrer]', '[Livrer vite]')
      .replace("title: Rapport d'", "title: Bilan d'")
      .replace('Un paragraphe de trop ici.\n\n', ''),
  );
});

test('mergeWordEdits: an edit on a citation is reported with its line, and not made', async () => {
  const { markdown, warnings } = await mergeWordEdits(SOURCE, await edited(SOURCE, (xml) => xml.replace('Smith 2020', 'Smith 2021')));
  assert.equal(markdown, SOURCE);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].line, 16);
  assert.match(warnings[0].message, /Smith 2021/);
});

test('mergeWordEdits: a footnote rewritten whole keeps its label', async () => {
  const document = await edited(SOURCE, (xml) => xml.replace('Environ cinq pour cent.', 'Mesure faite deux fois.'), 'word/footnotes.xml');
  const { markdown, warnings } = await mergeWordEdits(SOURCE, document);
  assert.deepEqual(warnings, []);
  assert.equal(markdown, SOURCE.replace('Environ cinq pour cent.', 'Mesure faite deux fois.'));
});

test('mergeWordEdits: a text of a sequence diagram changed in Word is changed in its source', async () => {
  const source = '# Échange\n\nAvant le diagramme.\n\n```mermaid\nsequenceDiagram\n  Alice->>Bob: Bonjour\n  Bob-->>Alice: Bonjour\n```\n\nAprès le diagramme.\n';
  const second = (/** @type {string} */ xml) => xml.slice(0, xml.lastIndexOf('>Bonjour<')) + xml.slice(xml.lastIndexOf('>Bonjour<')).replace('Bonjour', 'Coucou');
  assert.deepEqual(await mergeWordEdits(source, await edited(source, second)), { markdown: source.replace('Alice: Bonjour', 'Alice: Coucou'), applied: 1, warnings: [], notes: [] });
});

test('mergeWordEdits: a plantuml block without @startuml takes the edits made in Word', async () => {
  const source = '# Échange\n\n- un point\n\n  ```plantuml\n  Alice -> Bob : Bonjour\n  note right : ici\n  ```\n\nAprès le diagramme.\n';
  const result = await mergeWordEdits(source, await edited(source, (xml) => xml.replaceAll('>Bonjour<', '>Coucou<')));
  assert.deepEqual(result, { markdown: source.replace('Bonjour', 'Coucou'), applied: 1, warnings: [], notes: [] });
});

test('mergeWordEdits: a diagram whose change cannot be carried is kept, and said to have changed', async () => {
  const source = '# Projet\n\nAvant le diagramme.\n\n```plantuml\n@startuml\n"Le site" -> Bob : Bonjour\n@enduml\n```\n\nAprès le diagramme.\n';
  // A quoted name is its own id in PlantUML: nothing else names it.
  const { markdown, warnings } = await mergeWordEdits(source, await edited(source, (xml) => xml.replaceAll('>Le site<', '>La page<')));
  assert.equal(markdown, source);
  assert.deepEqual(warnings.map((w) => w.line), [5]);
  assert.match(warnings[0].message, /"Le site".*"La page"/);
});

test('mergeWordEdits: an image typed in Word is escaped text; one that gets out of a code block is reported, and not read', async () => {
  const source = '# Titre\n\nUne phrase.\n\n~~~\nligne une\nligne deux\n~~~\n\nUne autre phrase.\n';
  const typed = await mergeWordEdits(source, await edited(source, (xml) => xml.replace('Une autre', 'Une ![image](secret.png) autre').replace('>Une</w:t>', '>Une ![image](secret.png)</w:t>')));
  assert.ok(!/(?<!\\)!\[image\]/.test(typed.markdown), typed.markdown);
  assert.ok(!typed.warnings.some((w) => /something new/.test(w.message)));

  const added = '</w:t></w:r><w:r><w:br/></w:r><w:r><w:t xml:space="preserve">  ligne neuve';
  assert.equal((await mergeWordEdits(source, await edited(source, (xml) => xml.replace('ligne une', `ligne une${added}`)))).markdown, source.replace('ligne une', 'ligne une\n  ligne neuve'));

  // Code is not escaped: a `~~~` typed in it closes the author's fence, and what follows is Markdown again.
  const line = '</w:t></w:r><w:r><w:br/></w:r><w:r><w:t xml:space="preserve">';
  const escaped = await mergeWordEdits(source, await edited(source, (xml) => xml.replace('ligne une', `ligne une${line}~~~${line}${line}![image](secret.png)`)));
  assert.ok(escaped.warnings.some((w) => /refer to something new.*image secret\.png/.test(w.message)), JSON.stringify(escaped));
});

/** A document with a header and a footer, one of its parts edited. @param {string} text @param {string} was @param {string} is */
const editedHeader = (text, was, is) => edited(text, (xml) => xml.replace(was, () => is), 'word/header1.xml');
const HEADED = SOURCE.replace('lang: fr\n', 'lang: fr\nheadertext: Projet Alpha\nfootertext: [Interne, V1]\npage-numbering: 1 / 1\ntitlepage: true\n');

test('mergeWordEdits: a header left alone changes nothing, one retyped in Word is carried', async () => {
  assert.deepEqual(await mergeWordEdits(HEADED, (await convert(HEADED)).document), { markdown: HEADED, applied: 0, warnings: [], notes: [] });
  const merged = await mergeWordEdits(HEADED, await editedHeader(HEADED, 'Projet Alpha', 'Projet Bêta'));
  assert.deepEqual(merged, { markdown: HEADED.replace('Alpha', 'Bêta'), applied: 1, warnings: [], notes: [] });
});

test('mergeWordEdits: a header the front matter cannot say, or the Markdown does not ask for, is reported', async () => {
  const rich = await mergeWordEdits(HEADED, await editedHeader(HEADED, '</w:p>', '</w:p><w:p><w:r><w:t>Seconde ligne</w:t></w:r></w:p>'));
  assert.equal(rich.markdown, HEADED);
  assert.deepEqual(rich.warnings.map((w) => /more than one line of text/.test(w.message)), [true]);
  const added = await mergeWordEdits(SOURCE, (await convert(HEADED)).document);
  assert.equal(added.markdown.replace('titlepage: true\n', ''), SOURCE);
  assert.deepEqual(added.warnings.map((w) => w.message.split('front matter: ')[1]).sort(), ['footertext: [Interne, V1]', 'headertext: Projet Alpha']);
  assert.match(added.notes.map((n) => n.message).join(), /page-numbering: 1 \/ 1/);
});

test('mergeWordEdits: a page break the author wrote stays, whatever else was edited', async () => {
  const markdown = 'Before.\n\n\\newpage\n\nAfter.\n';
  const document = await edited(markdown, (xml) => xml.replace('>After.<', '>Later.<'));
  const merged = await mergeWordEdits(markdown, document);
  assert.equal(merged.markdown, markdown.replace('After.', 'Later.'));
});

test('mergeWordEdits: a page break added or removed in Word is carried', async () => {
  const added = await edited('Before.\n\nAfter.\n', (xml) => xml.replace(/<w:p>(?=(?:(?!<\/w:p>)[\s\S])*>After\.<)/, '<w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p>'));
  assert.equal((await mergeWordEdits('Before.\n\nAfter.\n', added)).markdown, 'Before.\n\n\\newpage\n\nAfter.\n');
  const markdown = 'Before.\n\n\\newpage\n\nAfter.\n';
  const removed = await edited(markdown, (xml) => xml.replace('<w:br w:type="page" />', '').replace('<w:br w:type="page"/>', ''));
  assert.equal((await mergeWordEdits(markdown, removed)).markdown, 'Before.\n\nAfter.\n');
});

test('mergeWordEdits: refuses a document made from something else', async () => {
  const other = await convert('# Autre\n\nRien à voir.\n\nVraiment aucun rapport avec lui.\n');
  await assert.rejects(mergeWordEdits(SOURCE, other.document), /does not look made from this Markdown/);
});

test('CLI: --merge-into writes a new file, never the original', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-merge-'));
  const run = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' });
  try {
    writeFileSync(join(dir, 'notes.md'), SOURCE);
    writeFileSync(join(dir, 'edited.docx'), await edited(SOURCE, (xml) => xml.replace('premier', 'second')));
    const done = run('edited.docx', '--merge-into', 'notes.md', '-o', 'merged.md');
    assert.equal(done.status, 0, done.stderr);
    assert.match(done.stdout, /Merged 1 change\(s\) from edited\.docx\nWrote merged\.md/);
    assert.equal(readFileSync(join(dir, 'merged.md'), 'utf8'), SOURCE.replace('premier', 'second'));

    const same = run('edited.docx', '--merge-into', 'notes.md', '-o', './notes.md');
    assert.equal(same.status, 2);
    assert.equal(readFileSync(join(dir, 'notes.md'), 'utf8'), SOURCE);
    assert.equal(run('notes.md', '--merge-into', 'notes.md', '-o', 'x.md').status, 2);
    assert.equal(run('edited.docx', '--merge-into', 'notes.md', '-o', 'x.docx').status, 2);
    assert.equal(run('edited.docx', '--merge-into', 'absent.md', '-o', 'x.md').status, 1);
    assert.equal(existsSync(join(dir, 'x.md')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
