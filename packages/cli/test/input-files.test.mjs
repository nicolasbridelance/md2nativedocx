import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { convert } from '../src/convert.mjs';
import { diagramFileLanguage, isMarkdownPath, markdownOfFile } from '../src/inputFiles.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'md2nativedocx.mjs');
const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-inputs-'));
  return Promise.resolve(fn(dir)).finally(() => rmSync(dir, { recursive: true, force: true }));
}

test('Markdown and diagram files are told apart by extension, case ignored', () => {
  for (const name of ['a.md', 'a.MARKDOWN', 'a.mdown', 'a.mkd', 'a.mkdn', 'a.qmd', 'a.Rmd', 'a.rmd']) assert.ok(isMarkdownPath(name), name);
  for (const name of ['a.mmd', 'a.txt', 'a.docx', 'a', 'md']) assert.ok(!isMarkdownPath(name), name);
  assert.equal(diagramFileLanguage('a.mmd'), 'mermaid');
  assert.equal(diagramFileLanguage('a.Mermaid'), 'mermaid');
  assert.equal(diagramFileLanguage('a.PUML'), 'plantuml');
  assert.equal(diagramFileLanguage('a.plantuml'), 'plantuml');
  for (const name of ['a.md', 'a.pu', 'a.iuml', 'a.toString', 'a.constructor']) assert.equal(diagramFileLanguage(name), undefined, name);
});

test('a diagram file becomes one fenced block; Markdown is left as it is', () => {
  assert.equal(markdownOfFile('flowchart LR\n  A --> B\n\n', 'x.mmd'), '```mermaid\nflowchart LR\n  A --> B\n```\n');
  assert.equal(markdownOfFile('@startuml\nA -> B\n@enduml\n', 'x.puml'), '```plantuml\n@startuml\nA -> B\n@enduml\n```\n');
  assert.equal(markdownOfFile('# T\n', 'x.md'), '# T\n');
  // A label holding backquotes cannot close the block it is put in.
  const tricky = 'flowchart LR\n  A["````"] --> B';
  assert.equal(markdownOfFile(tricky, 'x.mmd'), `\`\`\`\`\`mermaid\n${tricky}\n\`\`\`\`\`\n`);
});

test('convert() draws a .mmd, .mermaid, .puml or .plantuml file, and reads .Rmd and .mkd as Markdown', { skip: !hasPandoc && 'pandoc not on PATH' }, () =>
  withDir(async (dir) => {
    const files = {
      'flow.mmd': 'flowchart LR\n  A --> B --> C\n',
      'flow.mermaid': 'flowchart LR\n  A --> B --> C\n',
      'talk.puml': '@startuml\nAlice -> Bob : hi\n@enduml\n',
      'talk.plantuml': 'Alice -> Bob : hi\n',
      'notes.Rmd': '# R\n\n```{mermaid}\nflowchart LR\n  A --> B\n```\n',
      'notes.mkd': '# M\n\nSome **bold** text.\n',
    };
    for (const [name, text] of Object.entries(files)) {
      const path = join(dir, name);
      writeFileSync(path, text, 'utf8');
      const { document, warnings } = await convert({ path }, { cwd: dir, smartArt: false });
      const xml = new AdmZip(document).readAsText('word/document.xml');
      assert.deepEqual(warnings, [], name);
      if (name.startsWith('notes.mkd')) {
        assert.match(xml, /<w:b ?\/>/, `${name}: read as Markdown`);
      } else {
        assert.match(xml, /<wps:wsp>/, `${name}: the diagram is drawn`);
        assert.doesNotMatch(xml, /flowchart|@startuml|\{mermaid\}/, `${name}: not left as text`);
      }
    }
  }));

test('the .pptx export takes a diagram file as one slide', { skip: !hasPandoc && 'pandoc not on PATH' }, () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'flow.mmd'), 'flowchart LR\n  A --> B\n', 'utf8');
    const stdout = execFileSync('node', [cli, 'flow.mmd', '-o', 'flow.pptx'], { cwd: dir, encoding: 'utf8' });
    assert.match(stdout, /Wrote flow\.pptx \(1 slide\)/);
  }));
