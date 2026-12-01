#!/usr/bin/env node
/**
 * Label overflow check in real Word. Every flowchart node shape (one Mermaid name each, taken from the
 * parser's own alias map) is drawn with three labels: a short word, a longer English sentence and a
 * Chinese sentence without spaces (taller lines, a break between any two characters). The real CLI
 * converts them; `scripts/word-overflow-check.ps1` has desktop Word lay the document out and report every
 * text frame whose text does not fit (`TextFrame.Overflowing`). The check fails on any.
 *
 * Why: Word lays a shape's text out in its preset's own text rectangle, which for many shapes is far
 * smaller than the box (an ellipse's inscribed rectangle, a single brace's open third). A sizing or
 * spacing change can cut labels in a few presets that no other test shows (2026-11-30, 2026-12-01).
 *
 * Requires Windows with desktop Word and a built `packages/core`; skips with exit 0 without Word, same
 * convention as test:visual. Manual, not in CI (no Word on the runners). `--keep <dir>` keeps the
 * generated Markdown and .docx there.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function wordInstalled() {
  if (process.platform !== 'win32') return false;
  // Word.Application is registered as a COM class by every desktop Word install.
  return spawnSync('reg', ['query', 'HKCR\\Word.Application\\CLSID'], { stdio: 'pipe' }).status === 0;
}

const LABELS = {
  short: 'Ok',
  long: 'Check the payment provider answer',
  chinese: '等待供应商确认发货时间',
};
/** Shapes drawn without text, as in Mermaid: nothing to overflow. */
const TEXTLESS = new Set(['bolt']);
/** Nodes per diagram: small enough for the text to stay near its real size. */
const PER_DIAGRAM = 8;

/** One Mermaid name per node shape, in a stable order. */
async function shapeNames() {
  const { SHAPE_ALIAS_MAP } = await import(pathToFileURL(join(repoRoot, 'packages', 'core', 'dist', 'parser', 'parser.js')).href);
  const byShape = new Map();
  for (const [name, shape] of Object.entries(SHAPE_ALIAS_MAP)) if (!byShape.has(shape) && !TEXTLESS.has(shape)) byShape.set(shape, name);
  return [...byShape.values()].sort();
}

function matrix(names) {
  const parts = ['# Label overflow matrix'];
  for (const [kind, label] of Object.entries(LABELS)) {
    for (let start = 0; start < names.length; start += PER_DIAGRAM) {
      const nodes = names.slice(start, start + PER_DIAGRAM).map((name, i) => `    N${i}@{ shape: ${name}, label: "${label}" }`);
      parts.push(`## ${kind}, shapes ${start + 1} to ${start + nodes.length}`, '```mermaid\nflowchart LR\n' + nodes.join('\n') + '\n```');
    }
  }
  return `${parts.join('\n\n')}\n`;
}

if (!wordInstalled()) {
  console.log('test:word-overflow: skipped (needs Windows with desktop Word).');
  process.exit(0);
}

const keepAt = process.argv.indexOf('--keep');
const keep = keepAt > 0 && process.argv[keepAt + 1] ? resolve(process.argv[keepAt + 1]) : null;
if (keep) mkdirSync(keep, { recursive: true });

const names = await shapeNames();
const work = mkdtempSync(join(tmpdir(), 'word-overflow-'));
let result;
try {
  writeFileSync(join(work, 'matrix.md'), matrix(names));
  const docx = join(work, 'matrix.docx');
  execFileSync(process.execPath, [join(repoRoot, 'packages', 'cli', 'bin', 'md2nativedocx.mjs'), 'matrix.md', '-o', docx], { cwd: work, stdio: 'pipe' });
  if (keep) for (const file of ['matrix.md', 'matrix.docx']) copyFileSync(join(work, file), join(keep, file));
  const check = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(repoRoot, 'scripts', 'word-overflow-check.ps1'), '-Docx', docx],
    { encoding: 'utf8', timeout: 600_000 },
  );
  if (check.status !== 0) {
    console.error(check.stderr);
    console.error('test:word-overflow: Word did not finish.');
    process.exit(1);
  }
  result = JSON.parse(check.stdout);
} finally {
  rmSync(work, { recursive: true, force: true });
}

const expected = names.length * Object.keys(LABELS).length;
if (result.frames !== expected) {
  console.error(`✖ Word found ${result.frames} labels, ${expected} expected (${names.length} shapes, ${Object.keys(LABELS).length} labels).`);
  process.exit(1);
}
for (const frame of result.overflowing) console.error(`✖ overflows in Word: preset ${frame.preset}, "${frame.text}" (diagram ${frame.canvas})`);
if (result.overflowing.length > 0) process.exit(1);
console.log(`✔ ${result.frames} labels in ${names.length} shapes, none overflowing in Word.`);
