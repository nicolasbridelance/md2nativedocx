import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseName, cleanFileName, documentTitle, outputFileName, timestamped } from '../src/file-name.mjs';

const AT = new Date(2026, 11, 10, 9, 5); // local time, as the stamp is

test('a name keeps spaces, accents and every script, and loses what a system refuses', () => {
  assert.equal(cleanFileName('Procédure qualité'), 'Procédure qualité');
  assert.equal(cleanFileName('Отчёт за квартал'), 'Отчёт за квартал');
  assert.equal(cleanFileName('版本回顾'), '版本回顾');
  assert.equal(cleanFileName('Q3: plan / budget?'), 'Q3 plan budget');
  assert.equal(cleanFileName('a<b>c|d*e"f\\g'), 'a b c d e f g');
  assert.equal(cleanFileName('  ..trailing dots..  '), 'trailing dots');
  assert.equal(cleanFileName('tab\there\u0007'), 'tab here');
  assert.equal(cleanFileName('CON'), 'CON_', 'a Windows device name');
  assert.equal(cleanFileName('???'), '');
});

test('a document is named after its title, as Word names a new one', () => {
  assert.equal(documentTitle('---\ntitle: "Rapport annuel"\nauthor: X\n---\n# Intro\n'), 'Rapport annuel');
  assert.equal(documentTitle("---\ntitle: 'Plan: 2027'\n---\n"), 'Plan 2027');
  assert.equal(documentTitle('# Mon rapport *trimestriel*\n\nTexte.\n'), 'Mon rapport trimestriel');
  assert.equal(documentTitle('Some text first.\n\n## The heading\n'), 'The heading', 'a heading wins over a line before it');
  assert.equal(documentTitle('Setext title\n============\n\nText.\n'), 'Setext title');
  assert.equal(documentTitle('### Closed heading ###\n'), 'Closed heading');
  assert.equal(documentTitle('# [Linked](https://x.org) title ![img](a.png)\n'), 'Linked title');
});

test('without a heading, the first line of text; code and diagrams never name a document', () => {
  assert.equal(documentTitle('Just a line of text.\nAnother.\n'), 'Just a line of text');
  assert.equal(documentTitle('```mermaid\nflowchart LR\n# not a title\n```\n\nAfter the diagram.\n'), 'After the diagram');
  assert.equal(documentTitle('````md\n```\n# inside\n```\n````\n'), '');
  assert.equal(documentTitle('<!-- a comment -->\n\n---\n\n- first item\n'), 'first item');
  assert.equal(documentTitle(''), '');
});

test('a long first line is cut between two words', () => {
  const line = 'word '.repeat(40);
  const name = documentTitle(line);
  assert.ok([...name].length <= 80);
  assert.ok(name.endsWith('word'));
});

test('the timestamp sorts by date and holds no colon', () => {
  assert.equal(timestamped('rapport', AT), 'rapport 2026-12-10 09-05');
  assert.equal(baseName('C:\\docs\\notes.v2.md'), 'notes.v2');
  assert.equal(baseName('/a/b/notes'), 'notes');
});

test('a file converted from a file keeps its name, stamped; text alone is named after itself', () => {
  assert.equal(outputFileName({ sourceName: 'notes.md', markdown: '# Other', untitled: 'Document', extension: '.docx', date: AT }), 'notes 2026-12-10 09-05.docx');
  assert.equal(outputFileName({ markdown: '# Mon rapport\n', untitled: 'Document', extension: '.odt', date: AT }), 'Mon rapport.odt');
  assert.equal(outputFileName({ markdown: 'flowchart LR\n A-->B\n', untitled: 'Dokument', extension: '.pptx' }), 'flowchart LR.pptx', 'raw Mermaid is a line of text (the site repairs it into a fence first)…');
  assert.equal(outputFileName({ markdown: '```mermaid\nflowchart LR\n A-->B\n```\n', untitled: 'Dokument', extension: '.pptx' }), 'Dokument.pptx', '…a fenced diagram is not');
});
