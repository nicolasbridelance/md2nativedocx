#!/usr/bin/env node
/**
 * Round-trip conformance (VISION.md, principle 1): Markdown → `.docx` → Markdown, compared with the original text.
 *
 *   npm run build:vendored
 *   npm run test:roundtrip [-- --part text|diagrams] [-- --only <text>] [-- --write]
 *
 * What goes through (`test-corpus/roundtrip/README.md`):
 *   - `test-corpus/roundtrip/cases/*.md`: one Markdown construct per case;
 *   - whole documents: `test-corpus/corpus/source/*.md` and the site's own examples, in its seven languages;
 *   - diagrams: every official Mermaid example (`test-corpus/mermaid-official/`) and the PlantUML files of
 *     `test-corpus/drawio/`, whose text must come back as written.
 *
 * One status per case:
 *   - `exact`: the same text, character for character;
 *   - `same`: the same document written another way (`*` for `-`, a rewrapped line…): Pandoc reads one tree from both;
 *   - `changed`: something of the document itself differs.
 *
 * "One tree" is Pandoc's own, by the reader the conversion uses. What is set aside, and so what the project calls "the
 * same document", is spelled out in {@link comparable} and nowhere else: anything not listed there counts.
 *
 * `expected.json` holds the status of each case, and is the declared scope: `exact` and `same` are in it. The test
 * fails when a case differs from it, in either direction, so that a gain is recorded too. `--write` rewrites it and
 * `REPORT.md`, which shows what each `changed` case becomes.
 *
 * Pandoc: `MD2NATIVEDOCX_PANDOC_PATH` or the one on `PATH`. The expected statuses are those of the version CI pins.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const corpus = join(root, 'test-corpus', 'roundtrip');
const pandocBin = process.env.MD2NATIVEDOCX_PANDOC_PATH || 'pandoc';

/** @typedef {{ id: string, markdown: string }} Case */
/** @typedef {{ id: string, status: 'exact' | 'same' | 'changed', after: string, differences: string[] }} Result */

// --- One case, in a worker ------------------------------------------------------------------------------

const filters = ['criticmarkup', 'equations', 'crossrefs'].map((name) => `--lua-filter=${join(root, 'packages', 'pandoc-filter', `${name}.lua`)}`);

/**
 * Pandoc's tree of a Markdown text, read as `convert()` reads it: the same reader, and the filters that give their
 * meaning to CriticMarkup, `math` blocks and captions.
 * @param {string} markdown @param {(text: string) => string} markCriticMarkup
 */
function treeOf(markdown, markCriticMarkup) {
  const args = ['--from', 'markdown', '--to', 'json', '--columns=1', ...filters];
  const run = spawnSync(pandocBin, args, { input: markCriticMarkup(markdown), encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
  if (run.status !== 0) throw new Error(`Pandoc failed: ${run.stderr || run.error?.message}`);
  const { meta, blocks } = JSON.parse(run.stdout);
  return { meta: comparable(meta), blocks: comparable(blocks) };
}

/** An equation without what TeX does not read: spaces, and braces around one character. @param {string} tex */
const equation = (tex) => tex.replace(/(?<!\\)\{\s*(\w)\s*\}/g, ' $1 ').replace(/(\\[A-Za-z]+)\s+(?=[A-Za-z])/g, '$1\0').replace(/\s+/g, '').replace(/\0/g, ' ');

/**
 * The tree without what makes no difference to the document, which is the whole list of what "the same document" sets
 * aside: a line break of the source inside a paragraph (a space); quotation marks typed straight or curved; the
 * proportions of a table's columns, read from the dashes under its header; spaces and optional braces in an equation; the date given
 * to a tracked change or comment, which is the conversion's; `@startuml` and `@enduml`, optional in a PlantUML block.
 * @param {any} node @returns {any}
 */
function comparable(node) {
  if (Array.isArray(node)) {
    /** @type {any[]} */
    const out = [];
    for (const item of node.flatMap(quotesAsText).map(comparable)) {
      const last = out[out.length - 1];
      if (item?.t === 'Str' && last?.t === 'Str') out[out.length - 1] = { t: 'Str', c: last.c + item.c };
      else out.push(item);
    }
    return out;
  }
  if (node === null || typeof node !== 'object') return node;
  if (node.t === 'SoftBreak') return { t: 'Space' };
  if (node.t === 'ColWidth') return { t: 'ColWidthDefault' };
  if (node.t === 'Math') return { t: 'Math', c: [node.c[0], equation(node.c[1])] };
  if (node.t === 'CodeBlock' && node.c[0][1][0] === 'plantuml') {
    return { t: 'CodeBlock', c: [node.c[0], node.c[1].replace(/^\s*@startuml[ \t]*\n/, '').replace(/\n@enduml\s*$/, '')] };
  }
  if (node.t === 'Span' && REVISIONS.has(node.c[0][1][0])) {
    const attributes = node.c[0][2].filter((/** @type {[string, string]} */ [key]) => key !== 'date').sort();
    return { t: 'Span', c: [[node.c[0][0], node.c[0][1], attributes], comparable(node.c[1])] };
  }
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, comparable(value)]));
}

/** What CriticMarkup becomes: dated by the conversion when the text gives no date. */
const REVISIONS = new Set(['insertion', 'deletion', 'comment-start']);

/** @param {any} node @returns {any[]} */
function quotesAsText(node) {
  if (node?.t !== 'Quoted') return [node];
  const [open, close] = node.c[0].t === 'DoubleQuote' ? '“”' : '‘’';
  return [{ t: 'Str', c: open }, ...node.c[1].flatMap(quotesAsText), { t: 'Str', c: close }];
}

/** Top-level blocks and metadata keys that differ, each as `before → after`. @param {any} before @param {any} after */
function differencesOf(before, after) {
  const out = [];
  for (const key of new Set([...Object.keys(before.meta), ...Object.keys(after.meta)])) {
    const [a, b] = [JSON.stringify(before.meta[key]), JSON.stringify(after.meta[key])];
    if (a !== b) out.push(`meta ${key}: ${a} → ${b}`);
  }
  const [a, b] = [before.blocks, after.blocks].map((blocks) => blocks.map((/** @type {any} */ block) => JSON.stringify(block)));
  // Common start and end set aside: what is left is where the documents part.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const [left, right] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  if (left.length === right.length) left.forEach((block, i) => block !== right[i] && out.push(`block ${start + i + 1}: ${block} → ${right[i]}`));
  else out.push(`blocks from ${start + 1}: ${left.join(' ')} → ${right.join(' ')}`);
  return out;
}

if (!isMainThread) {
  const cli = (/** @type {string} */ file) => import(pathToFileURL(join(root, 'packages', 'cli', 'src', file)).href);
  const [{ convert }, { docxToMarkdown }, { markCriticMarkup }] = await Promise.all(['convert.mjs', 'docxToMarkdown.mjs', 'criticMarkup.mjs'].map(cli));
  parentPort?.on('message', async (/** @type {Case} */ { id, markdown }) => {
    try {
      const { document } = await convert(markdown, { pandocBin });
      const { markdown: after } = await docxToMarkdown(document, { pandocBin });
      const exact = after.trimEnd() === markdown.trimEnd();
      const differences = exact ? [] : differencesOf(treeOf(markdown, markCriticMarkup), treeOf(after, markCriticMarkup));
      parentPort?.postMessage({ id, status: exact ? 'exact' : differences.length ? 'changed' : 'same', after, differences });
    } catch (err) {
      parentPort?.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

// --- The corpus -----------------------------------------------------------------------------------------

const EXAMPLES_PER_DOCUMENT = 5;

/** @returns {Promise<Case[]>} */
async function allCases() {
  /** @type {Case[]} */
  const cases = [];
  const casesDir = join(corpus, 'cases');
  for (const file of readdirSync(casesDir).filter((f) => f.endsWith('.md')).sort()) {
    const [, ...parts] = readFileSync(join(casesDir, file), 'utf8').replace(/\r\n/g, '\n').split(/^<!-- case: ([a-z0-9-]+) -->\n/m);
    for (let i = 0; i < parts.length; i += 2) cases.push({ id: `${basename(file, '.md')}/${parts[i]}`, markdown: `${parts[i + 1].trimEnd()}\n` });
  }
  const sources = join(root, 'test-corpus', 'corpus', 'source');
  for (const file of readdirSync(sources).filter((f) => f.endsWith('.md')).sort()) {
    cases.push({ id: `documents/${basename(file, '.md')}`, markdown: readFileSync(join(sources, file), 'utf8').replace(/\r\n/g, '\n') });
  }
  const { EXAMPLES } = await import(pathToFileURL(join(root, 'packages', 'web', 'src', 'examples.mjs')).href);
  for (const [page, byLanguage] of Object.entries(EXAMPLES)) {
    for (const [language, markdown] of Object.entries(byLanguage)) cases.push({ id: `site/${page}-${language}`, markdown });
  }
  const fenced = (/** @type {string} */ kind, /** @type {string} */ source) => `\`\`\`\`${kind}\n${source.replace(/\r\n/g, '\n').trimEnd()}\n\`\`\`\`\n`;
  const official = JSON.parse(readFileSync(join(root, 'test-corpus', 'mermaid-official', 'examples.json'), 'utf8')).pages;
  for (const [page, examples] of Object.entries(official)) {
    // Several a document, few enough that no single one holds the others up.
    for (let i = 0; i < examples.length; i += EXAMPLES_PER_DOCUMENT) {
      const some = examples.slice(i, i + EXAMPLES_PER_DOCUMENT);
      cases.push({ id: `mermaid/${page}-${i / EXAMPLES_PER_DOCUMENT + 1}`, markdown: some.map((/** @type {string} */ source) => fenced('mermaid', source)).join('\n') });
    }
  }
  const drawio = join(root, 'test-corpus', 'drawio');
  for (const file of readdirSync(drawio).filter((f) => f.endsWith('.puml')).sort()) {
    cases.push({ id: `plantuml/${basename(file, '.puml')}`, markdown: fenced('plantuml', readFileSync(join(drawio, file), 'utf8')) });
  }
  return cases;
}

/** Every case through a pool of workers, longest first. @param {Case[]} cases @returns {Promise<Map<string, Result>>} */
function runAll(cases) {
  const queue = [...cases].sort((a, b) => b.markdown.length - a.markdown.length);
  /** @type {Map<string, Result>} */
  const results = new Map();
  /** @type {string[]} */
  const failures = [];
  // A worker keeps about one physical core busy with the processes it starts: more of them gain nothing (measured).
  const size = Math.min(queue.length, Math.max(2, Math.ceil(availableParallelism() / 2)));
  return new Promise((resolve, reject) => {
    let running = size;
    for (let i = 0; i < size; i++) {
      const worker = new Worker(new URL(import.meta.url));
      const next = () => {
        const job = queue.shift();
        if (job) return worker.postMessage(job);
        worker.terminate();
        if (--running === 0) failures.length ? reject(new Error(failures.join('\n'))) : resolve(results);
      };
      worker.on('message', (result) => {
        if (result.error) failures.push(`${result.id}: ${result.error}`);
        else results.set(result.id, result);
        next();
      });
      worker.on('error', reject);
      next();
    }
  });
}

/**
 * The bridge the filter starts once per diagram, bundled into one file for this run: the same code, without the two
 * hundred modules Node would load again for every one of the thousand diagrams drawn here.
 * @param {string} dir
 */
async function bundledBridge(dir) {
  const { build } = await import('esbuild');
  const outfile = join(dir, 'md2nativedocx-core.mjs');
  await build({
    entryPoints: [join(root, 'packages', 'pandoc-filter', 'bin', 'md2nativedocx-core.mjs')],
    outfile, absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', target: 'node18', logLevel: 'error',
  });
  return outfile;
}

// --- The declared scope and the report ------------------------------------------------------------------

const expectedPath = join(corpus, 'expected.json');
const isDiagrams = (/** @type {string} */ id) => /^(mermaid|plantuml)\//.test(id);

/** In a fence longer than any in the text. @param {string} text */
function shown(text) {
  const fence = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${fence}text\n${text.trimEnd()}\n${fence}`;
}

/** @param {Case[]} cases @param {Map<string, Result>} results */
function reportOf(cases, results) {
  const of = (/** @type {Case} */ c) => /** @type {Result} */ (results.get(c.id));
  const themeOf = (/** @type {Case} */ c) => c.id.split('/')[0];
  /** @type {Map<string, Record<Result['status'], number>>} */
  const themes = new Map();
  for (const c of cases) {
    const row = themes.get(themeOf(c)) ?? { exact: 0, same: 0, changed: 0 };
    row[of(c).status]++;
    themes.set(themeOf(c), row);
  }
  const constructs = cases.filter((c) => existsSync(join(corpus, 'cases', `${themeOf(c)}.md`)));
  const kept = [...new Set(constructs.map(themeOf))].map((theme) => {
    const names = constructs.filter((c) => themeOf(c) === theme && of(c).status !== 'changed').map((c) => c.id.slice(theme.length + 1));
    return `- **${theme}**: ${names.join(', ')}`;
  });
  const others = cases.filter((c) => !constructs.includes(c) && of(c).status === 'changed');
  const brief = (/** @type {string} */ d) => `\`\` ${d.replace(/`/g, "'").replace(/\s+/g, ' ').slice(0, 160)}… \`\``;
  return `# Markdown → Word → Markdown: what comes back

Written by \`npm run test:roundtrip -- --write\`; do not edit. What the columns mean: [README.md](README.md).

| Group | Same text | Same document, written another way | Changed |
|---|---:|---:|---:|
${[...themes].map(([theme, n]) => `| ${theme} | ${n.exact} | ${n.same} | ${n.changed} |`).join('\n')}

## In the scope

Each of these comes back as the same document, and CI fails if one no longer does.

${kept.join('\n')}

## Outside the scope

What each of the others becomes today.

${constructs.filter((c) => of(c).status === 'changed').map((c) => `### ${c.id}\n\nWritten:\n\n${shown(c.markdown)}\n\nComes back as:\n\n${shown(of(c).after)}`).join('\n\n')}

## Whole documents and diagrams that change

${others.map((c) => `- \`${c.id}\`: ${of(c).differences.map(brief).join('; ')}`).join('\n') || 'None.'}
`;
}

if (isMainThread) {
  const args = process.argv.slice(2);
  const valueOf = (/** @type {string} */ flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const [only, part, write] = [valueOf('--only'), valueOf('--part'), args.includes('--write')];
  if (part !== undefined && part !== 'text' && part !== 'diagrams') throw new Error('--part is text or diagrams');
  if (write && (only || part)) throw new Error('--write needs every case: no --only, no --part');
  const all = await allCases();
  const cases = all.filter((c) => (!only || c.id.includes(only)) && (!part || isDiagrams(c.id) === (part === 'diagrams')));

  const dir = mkdtempSync(join(tmpdir(), 'md2n-roundtrip-'));
  /** @type {Map<string, Result>} */
  let results;
  try {
    process.env.PANDOC_FILTER_CORE = await bundledBridge(dir);
    results = await runAll(cases);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const count = (/** @type {string} */ status) => [...results.values()].filter((r) => r.status === status).length;
  console.log(`${cases.length} round trips: ${count('exact')} same text, ${count('same')} same document, ${count('changed')} changed`);
  if (write) {
    const statuses = Object.fromEntries(cases.map((c) => [c.id, /** @type {Result} */ (results.get(c.id)).status]));
    writeFileSync(expectedPath, `${JSON.stringify(statuses, null, 1)}\n`);
    writeFileSync(join(corpus, 'REPORT.md'), reportOf(cases, results));
    console.log('expected.json and REPORT.md written');
  } else {
    const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
    const gone = Object.keys(expected).filter((id) => !all.some((c) => c.id === id));
    const unexpected = cases.filter((c) => results.get(c.id)?.status !== expected[c.id]);
    for (const { id } of unexpected) {
      const { status, after, differences } = /** @type {Result} */ (results.get(id));
      console.error(`\n${id}: ${expected[id] ?? 'not listed'} expected, ${status} found\n${after.slice(0, 1500)}\n${differences.map((d) => `  ${d.slice(0, 1000)}`).join('\n')}`);
    }
    if (gone.length) console.error(`\nIn expected.json but not in the corpus: ${gone.join(', ')}`);
    if (unexpected.length || gone.length) {
      console.error('\nA loss is to be fixed; a gain, or a new case, is recorded with: npm run test:roundtrip -- --write');
      process.exitCode = 1;
    }
  }
}
