import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMermaidBlocks,
  findUnclosedMermaidFences,
  blockAtLine,
  wrapBlockAsDocument,
  wrapMermaidSource,
  isExportablePath,
  isDiagramFilePath,
  diagramFileLang,
  diagramFileSource,
} from '../../src/mermaidBlocks';

test('parses a single mermaid block with no heading', () => {
  const blocks = parseMermaidBlocks('```mermaid\ngraph TD\n  A --> B\n```\n');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.source, 'graph TD\n  A --> B');
  assert.equal(blocks[0]?.precedingHeading, null);
  assert.equal(blocks[0]?.index, 0);
});

test('associates a block with the nearest preceding heading', () => {
  const md = '# Titre\n\nTexte.\n\n## Sous-titre\n\n```mermaid\ngraph TD\n  A --> B\n```\n';
  const blocks = parseMermaidBlocks(md);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.precedingHeading, 'Sous-titre');
});

test('indexes multiple blocks in source order', () => {
  const md = [
    '# Un',
    '```mermaid',
    'graph TD',
    '  A --> B',
    '```',
    '# Deux',
    '```mermaid',
    'graph TD',
    '  C --> D',
    '```',
  ].join('\n');
  const blocks = parseMermaidBlocks(md);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0]?.index, 0);
  assert.equal(blocks[0]?.precedingHeading, 'Un');
  assert.equal(blocks[1]?.index, 1);
  assert.equal(blocks[1]?.precedingHeading, 'Deux');
});

test('ignores mermaid-looking text inside a different fenced block', () => {
  const md = '```text\n```mermaid\n```\ngraph TD\n  A --> B\n```\n';
  // The first ```text fence swallows everything up to its own closing ```,
  // including what looks like a nested mermaid fence — no block found there.
  const blocks = parseMermaidBlocks(md);
  assert.equal(blocks.length, 0);
});

test('a "#" comment inside a non-mermaid code block does not corrupt heading tracking', () => {
  const md = [
    '# Vrai titre',
    '```bash',
    '# ceci est un commentaire shell, pas un titre Markdown',
    'echo hi',
    '```',
    '```mermaid',
    'graph TD',
    '  A --> B',
    '```',
  ].join('\n');
  const blocks = parseMermaidBlocks(md);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.precedingHeading, 'Vrai titre');
});

test('an unterminated fence is skipped rather than guessed', () => {
  const md = '```mermaid\ngraph TD\n  A --> B\n';
  const blocks = parseMermaidBlocks(md);
  assert.equal(blocks.length, 0);
});

test('blockAtLine finds the block spanning a given line, including its fences', () => {
  const md = '```mermaid\ngraph TD\n  A --> B\n```\n';
  const blocks = parseMermaidBlocks(md);
  const block = blocks[0];
  assert.ok(block);
  assert.equal(blockAtLine(blocks, block.fenceLine), block);
  assert.equal(blockAtLine(blocks, block.closingFenceLine), block);
  assert.equal(blockAtLine(blocks, block.closingFenceLine + 1), null);
});

test('wrapBlockAsDocument produces a standalone document with the block heading', () => {
  const blocks = parseMermaidBlocks('## Mon titre\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  const block = blocks[0];
  assert.ok(block);
  const wrapped = wrapBlockAsDocument(block);
  assert.equal(wrapped, '# Mon titre\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
});

test('wrapBlockAsDocument falls back to a generic title when there is no heading', () => {
  const blocks = parseMermaidBlocks('```mermaid\ngraph TD\n  A --> B\n```\n');
  const block = blocks[0];
  assert.ok(block);
  assert.ok(wrapBlockAsDocument(block).startsWith('# Diagramme\n'));
});

test('wrapMermaidSource wraps raw Mermaid text (e.g. a whole .mmd file) in a minimal document', () => {
  const wrapped = wrapMermaidSource('graph TD\n  A --> B', 'diagram');
  assert.equal(wrapped, '# diagram\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
});

test('isExportablePath accepts Markdown and diagram files (case-insensitive), rejects everything else', () => {
  for (const name of ['notes.md', 'notes.markdown', 'notes.mdown', 'notes.mkd', 'notes.mkdn', 'report.qmd', 'REPORT.QMD', 'report.Rmd', 'diagram.mmd', 'DIAGRAM.MMD', 'diagram.mermaid', 'seq.puml', 'seq.plantuml']) {
    assert.equal(isExportablePath(`/a/b/${name}`), true, name);
  }
  for (const name of ['readme.txt', 'notes.md.bak', 'md', 'seq.pu', 'C:\\x.md\\file']) assert.equal(isExportablePath(`/a/b/${name}`), false, name);
  assert.equal(isExportablePath('C:\\work.md\\notes.mkd'), true);
});

test('a diagram file is .mmd, .mermaid, .puml or .plantuml; Quarto and R Markdown are Markdown', () => {
  assert.equal(diagramFileLang('/a/b/diagram.mmd'), 'mermaid');
  assert.equal(diagramFileLang('/a/b/DIAGRAM.MERMAID'), 'mermaid');
  assert.equal(diagramFileLang('/a/b/seq.puml'), 'plantuml');
  assert.equal(diagramFileLang('/a/b/seq.PlantUML'), 'plantuml');
  for (const name of ['notes.md', 'report.qmd', 'report.Rmd', 'x.constructor']) {
    assert.equal(diagramFileLang(`/a/b/${name}`), undefined, name);
    assert.equal(isDiagramFilePath(`/a/b/${name}`), false, name);
  }
});

test('a PlantUML file without @startuml is given one, as a fenced block would be', () => {
  assert.equal(diagramFileSource('Alice -> Bob', 'seq.puml'), '@startuml\nAlice -> Bob\n@enduml');
  assert.equal(diagramFileSource('@startuml\nA -> B\n@enduml', 'seq.puml'), '@startuml\nA -> B\n@enduml');
  assert.equal(diagramFileSource('graph TD\n  A --> B', 'flow.mmd'), 'graph TD\n  A --> B');
});

// R1.5: an unclosed fence is reported (with where a closing fence most likely belongs), not silently dropped.
test('findUnclosedMermaidFences: reports an unclosed block and suggests closing before the next heading', () => {
  const found = findUnclosedMermaidFences('# T\n\n```mermaid\ngraph TD\n  A-->B\n\n## Next\ntext\n');
  assert.deepEqual(found, [{ fenceLine: 2, marker: '```', suggestedCloseBeforeLine: 6 }]);
});

test('findUnclosedMermaidFences: suggests the end of the file when nothing follows, ignores closed and foreign blocks', () => {
  assert.equal(findUnclosedMermaidFences('```mermaid\ngraph TD\n  A-->B\n').at(0)?.suggestedCloseBeforeLine, 4); // 3 lines + the empty one after the final newline, as VS Code counts
  assert.deepEqual(findUnclosedMermaidFences('```mermaid\ngraph TD\n```\n'), []);
  assert.deepEqual(findUnclosedMermaidFences('```js\nlet a\n\n```mermaid\ngraph TD\n'), []);
});

test('findUnclosedMermaidFences: a sentence after a blank line is not the diagram, a line of the diagram is', () => {
  const at = (body: string) => findUnclosedMermaidFences('```mermaid\n' + body).at(0)?.suggestedCloseBeforeLine;
  assert.equal(at('graph TD\n  A-->B\n\nUn texte qui suit le schéma.\n'), 4);
  assert.equal(at('sequenceDiagram\nA->>B: Bonjour\n\nB->>A: Comment vas-tu ce matin ?'), 5);
});

test('plantuml/puml fences are diagram blocks; a missing @startuml header is added, the fence language kept', () => {
  const blocks = parseMermaidBlocks('# Seq\n\n```plantuml\nAlice -> Bob: hi\n```\n\n```puml\n@startuml\nA -> B\n@enduml\n```\n');
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0]?.lang, 'plantuml');
  assert.equal(blocks[0]?.source, '@startuml\nAlice -> Bob: hi\n@enduml');
  assert.equal(blocks[1]?.lang, 'puml');
  assert.equal(blocks[1]?.source, '@startuml\nA -> B\n@enduml');
  assert.ok(blocks[0] && wrapBlockAsDocument(blocks[0]).startsWith('# Seq\n\n```plantuml\n@startuml\n'));
});
