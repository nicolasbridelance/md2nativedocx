import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { rewriteQuartoDiagramCells } from '../src/quartoFences.mjs';
import { convert } from '../src/convert.mjs';

test('Quarto diagram cells become Pandoc fenced blocks, attributes kept', () => {
  assert.equal(rewriteQuartoDiagramCells('```{mermaid}\nA-->B\n```\n'), '```{.mermaid}\nA-->B\n```\n');
  assert.equal(rewriteQuartoDiagramCells('~~~~ {Mermaid} \nA-->B\n~~~~\n'), '~~~~{.mermaid}\nA-->B\n~~~~\n');
  assert.equal(rewriteQuartoDiagramCells('```{plantuml #fig:a caption="X"}\nA -> B\n```'), '```{.plantuml #fig:a caption="X"}\nA -> B\n```');
  assert.equal(rewriteQuartoDiagramCells('  ```{puml}\r\nA -> B\r\n  ```\r\n'), '  ```{.puml}\r\nA -> B\r\n  ```\r\n');
});

test('other cells, Pandoc syntax and examples inside a longer fence are left alone', () => {
  for (const text of [
    '```{r}\nplot(x)\n```\n',
    '```{.mermaid}\nA-->B\n```\n',
    '```mermaid\nA-->B\n```\n',
    '```{mermaid, echo=false}\nA-->B\n```\n',
    '````markdown\n```{mermaid}\nA-->B\n```\n````\n',
    'Inline `{mermaid}` mention.\n',
  ]) {
    assert.equal(rewriteQuartoDiagramCells(text), text);
  }
  // After the example ends, a real cell is still rewritten; line count unchanged.
  const text = '````md\n```{mermaid}\n```\n````\n\n```{mermaid}\nA-->B\n```\n';
  const out = rewriteQuartoDiagramCells(text);
  assert.equal(out, '````md\n```{mermaid}\n```\n````\n\n```{.mermaid}\nA-->B\n```\n');
  assert.equal(out.split('\n').length, text.split('\n').length);
});

const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;

test('a .qmd file with a ```{mermaid} cell gets its diagram drawn', { skip: !hasPandoc && 'pandoc not on PATH' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-quarto-'));
  try {
    const qmd = join(dir, 'doc.qmd');
    writeFileSync(qmd, '---\ntitle: Q\n---\n\n```{mermaid}\n%%| label: fig-flow\n%%| fig-cap: Flow\nflowchart LR\n  A --> B\n```\n', 'utf8');
    for (const [format, part, shape] of [['docx', 'word/document.xml', /<w:drawing>/], ['odt', 'content.xml', /<draw:custom-shape /]]) {
      const { document } = await convert({ path: qmd }, { cwd: dir, format });
      const xml = new AdmZip(document).readAsText(part);
      assert.match(xml, shape, `${format}: the diagram is drawn`);
      assert.doesNotMatch(xml, /\{mermaid\}/, `${format}: the cell is not left as code`);
      assert.match(xml, /Flow/, `${format}: the Quarto caption is kept`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
