import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportDrawio } from '../src/drawioExport.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'md2nativedocx.mjs');

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-drawio-cli-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a Markdown document: one page per diagram, named after its heading, the text outside left out (and said)', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, '# Intro\n\nProse.\n\n```mermaid\ngraph TD\n A --> B\n```\n\n## Next\n\n```plantuml\nstart\n:Read;\nstop\n```\n');
    const r = spawnSync('node', [cli, md, '-o', join(dir, 'doc.drawio')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Wrote doc\.drawio \(2 pages\)/);
    assert.match(r.stderr, /\(info\): only the diagrams are in the \.drawio/);
    const file = readFileSync(join(dir, 'doc.drawio'), 'utf8');
    assert.ok(file.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="md2nativedocx">'));
    assert.deepEqual([...file.matchAll(/<diagram id="([^"]+)" name="([^"]+)">/g)].map((m) => [m[1], m[2]]), [
      ['page-1', 'Intro'],
      ['page-2', 'Next'],
    ]);
    assert.ok(!file.includes('Prose'));
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /^md2nativedocx export log/);
    assert.match(log, /^Warnings: 0$/m);
    assert.match(log, /^Pages: 2$/m);
  });
});

test('a diagram file: one page, named after the file; no note about Markdown text', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'flow.mmd'), 'flowchart LR\n  A --> B\n');
    const r = spawnSync('node', [cli, 'flow.mmd', '-o', 'flow.drawio'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /only the diagrams/);
    assert.match(readFileSync(join(dir, 'flow.drawio'), 'utf8'), /<diagram id="page-1" name="flow">/);
  });
});

test('class diagrams, Mermaid and PlantUML, become pages of draw.io UML classes', () => {
  withDir((dir) => {
    const md = join(dir, 'model.md');
    writeFileSync(
      md,
      '# Domain\n\n```mermaid\nclassDiagram\n  class Order {\n    +total() Money\n  }\n  Order "1" *-- "*" Line\n```\n\n## Library\n\n```plantuml\n@startuml\nclass Loan\nMember -- Loan\n@enduml\n```\n',
    );
    const r = spawnSync('node', [cli, md, '-o', join(dir, 'model.drawio')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Wrote model\.drawio \(2 pages\)/);
    assert.doesNotMatch(r.stderr, /not converted/);
    const file = readFileSync(join(dir, 'model.drawio'), 'utf8');
    assert.equal((file.match(/style="swimlane;/g) ?? []).length, 4);
    assert.match(file, /value="\+total\(\) Money"/);
    assert.match(file, /startArrow=diamondThin;startFill=1/);
  });
});

test('a type not drawn yet becomes a note page and a warning in the log, the file still written', () => {
  withDir((dir) => {
    const md = join(dir, 'pie.md');
    writeFileSync(md, '# Share\n\n```mermaid\npie\n "a": 1\n```\n');
    const r = spawnSync('node', [cli, md, '-o', join(dir, 'pie.drawio')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Warnings: 1/);
    assert.match(r.stderr, /diagram 1 \(Share\): Pie chart not converted/);
    assert.match(readFileSync(join(dir, 'pie.log'), 'utf8'), /^Warnings: 1$/m);
  });
});

test('a document with no diagram fails with exit code 1 and writes nothing', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'prose.md'), '# Only prose\n');
    const r = spawnSync('node', [cli, 'prose.md', '-o', 'x.drawio'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /No diagram in prose\.md/);
    assert.equal(existsSync(join(dir, 'x.drawio')), false);
  });
});

test('rejects an output path escaping the working directory, and an unknown option', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'd.md'), '```mermaid\ngraph TD\n A --> B\n```\n');
    const escape = spawnSync('node', [cli, 'd.md', '-o', '../escape.drawio'], { cwd: dir, encoding: 'utf8' });
    assert.equal(escape.status, 2);
    assert.match(escape.stderr, /escapes the working directory/);
    const unknown = spawnSync('node', [cli, 'd.md', '-o', 'd.drawio', '--toc'], { cwd: dir, encoding: 'utf8' });
    assert.equal(unknown.status, 2);
    assert.match(unknown.stderr, /Unknown option: --toc/);
  });
});

test('--help on the .drawio path prints its own usage', () => {
  const out = execFileSync('node', [cli, 'x.md', '-o', 'x.drawio', '--help'], { encoding: 'utf8' });
  assert.match(out, /-o <output\.drawio>/);
});

test('exportDrawio: an oversized diagram becomes a note page with a warning, the others are drawn', async () => {
  const big = 'flowchart TD\n' + Array.from({ length: 520 }, (_, i) => `  N${i} --> N${i + 1}`).join('\n');
  const result = await exportDrawio(`# Big\n\n\`\`\`mermaid\n${big}\n\`\`\`\n\n# Small\n\n\`\`\`mermaid\ngraph TD\n A --> B\n\`\`\`\n`);
  assert.equal(result.pageCount, 2);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /^diagram 1 \(Big\): /);
  assert.match(result.document, /This diagram was not converted/);
  assert.match(result.document, /<diagram id="page-2" name="Small"><mxGraphModel><root><mxCell id="0"\/><mxCell id="1" parent="0"\/><mxCell id="n1"/);
});

test('keeps the .drawio and exits 0 when only the log cannot be written, as for a .docx', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-log-'));
  try {
    writeFileSync(join(dir, 'd.md'), '```mermaid\ngraph TD\n A --> B\n```\n');
    mkdirSync(join(dir, 'd.log'));
    const r = spawnSync('node', [cli, 'd.md', '-o', 'd.drawio'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /export log could not be written/);
    assert.ok(existsSync(join(dir, 'd.drawio')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
