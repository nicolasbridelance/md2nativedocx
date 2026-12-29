#!/usr/bin/env node
/**
 * Round-trip conformance (VISION.md, principle 1): Markdown → `.docx` → Markdown, compared with the original text.
 *
 *   npm run build:vendored
 *   npm run test:roundtrip [-- --part text|diagrams] [-- --only <text>] [-- --write]
 *   npm run test:roundtrip -- --check [--part …] [--only …]
 *   npm run test:roundtrip:word [-- --cycles <n>] [-- --part …] [-- --only …]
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
 * `outside.json` says, for each `changed` case, what the person is told (ADR 0023 §E.2): the words of a message given on
 * the way to Word (`toWord`) or back (`toMarkdown`), which the test looks for in what the conversion really says, or the
 * `reason` there is none. The test also fails when a case of the scope is told that something was left out.
 *
 * `--check` runs the CLI's `--check` on the `.docx` of each case instead: every one conforms, but those whose loss is told on
 * the way back (`toMarkdown` in `outside.json`).
 *
 * `--word` puts real Word in the middle (Windows with desktop Word; manual): each `.docx` is opened, touched and saved
 * again by Word (`word-resave.ps1`) before it is read, and the Markdown read starts the next cycle, two by default. Every
 * cycle is compared with the original text, and with the cycle before: once a text comes back as it was, every later
 * cycle gives it again, the conversion being deterministic. `expected-word.json` lists the cases of the scope Word
 * is known to take out of it; the test fails when another one leaves, drifts, or when one of these no longer does. The
 * second cycle and the later ones use *Save As*, which writes some things otherwise (relative links).
 * Each case of `edits.md` is also edited by Word in the first cycle, and compared with the Markdown the edit should give.
 *
 * Pandoc: `MD2NATIVEDOCX_PANDOC_PATH` or the one on `PATH`. The expected statuses are those of the version CI pins.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { bundleBridge } from '../packages/pandoc-filter/scripts/bundle-bridge.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const corpus = join(root, 'test-corpus', 'roundtrip');
const pandocBin = process.env.MD2NATIVEDOCX_PANDOC_PATH || 'pandoc';

/** `markdown`: the text to come back; `start`, `edits`: with real Word, the text converted first and what is done to it (`word-resave.ps1`). @typedef {{ id: string, markdown: string, start?: string, edits?: string[][] }} Case */
/** One case in a worker: all the way, or only to the `.docx` it writes (`write`), or only back from one (`read`). @typedef {Case & { text?: string, write?: string, read?: string, check?: boolean }} Job */
/** @typedef {{ id: string, status: 'exact' | 'same' | 'changed', after: string, differences: string[], said: Said, found?: string[] }} Result */
/** What the conversion told the person, in each direction. @typedef {{ toWord: string[], toMarkdown: string[] }} Said */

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
  const [{ convert }, { docxToMarkdown, reportLines }, { markCriticMarkup }, { checkDocx }] = await Promise.all(['convert.mjs', 'docxToMarkdown.mjs', 'criticMarkup.mjs', 'checkDocx.mjs'].map(cli));
  parentPort?.on('message', async (/** @type {Job} */ { id, markdown, text = markdown, write, read, check }) => {
    try {
      const converted = read ? undefined : await convert(text, { pandocBin });
      const document = converted?.document ?? readFileSync(/** @type {string} */ (read));
      if (write) {
        writeFileSync(write, document);
        parentPort?.postMessage({ id });
        return;
      }
      if (check) {
        parentPort?.postMessage({ id, found: await checkDocx(new Uint8Array(document), { pandocBin }) });
        return;
      }
      const { markdown: after, report, warnings } = await docxToMarkdown(document, { pandocBin });
      const said = {
        toWord: converted ? [...converted.warnings, ...converted.notes.map(({ message }) => message)] : [],
        toMarkdown: [...warnings, ...reportLines(report).warnings],
      };
      const exact = after.trimEnd() === markdown.trimEnd();
      const differences = exact ? [] : differencesOf(treeOf(markdown, markCriticMarkup), treeOf(after, markCriticMarkup));
      parentPort?.postMessage({ id, status: exact ? 'exact' : differences.length ? 'changed' : 'same', after, differences, said });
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

/** The cases of `edits.md`: a text, edits made in Word, the text they give. @returns {Case[]} */
function editCases() {
  const [, ...parts] = readFileSync(join(corpus, 'edits.md'), 'utf8').replace(/\r\n/g, '\n').split(/^<!-- edit: ([a-z0-9-]+) -->\n/m);
  /** @type {Case[]} */
  const cases = [];
  for (let i = 0; i < parts.length; i += 2) {
    const [start, ...rest] = parts[i + 1].split(/^<!-- do: (.*) -->\n/m);
    const edits = rest.filter((_, at) => at % 2 === 0).map((edit) => JSON.parse(edit));
    const after = rest[rest.length - 1];
    if (!edits.length || !after.trim()) throw new Error(`edits.md: ${parts[i]} has no edit, or no text after it`);
    cases.push({ id: `edits/${parts[i]}`, start: `${start.trim()}\n`, edits, markdown: `${after.trim()}\n` });
  }
  return cases;
}

/** Every case through a pool of workers, longest first. @param {Job[]} cases @returns {Promise<Map<string, Result>>} */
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

// --- With real Word in the middle -----------------------------------------------------------------------

/** Words run side by side: each takes a core and about 200 MB. */
const WORDS = 3;

/** Has Word save each file again, edited when it has edits. @param {Array<{ file: string, edits?: string[][] }>} jobs @param {boolean} saveAs @param {string} dir @returns {Promise<Map<string, string>>} Word's error by file. */
async function resaveInWord(jobs, saveAs, dir) {
  /** @type {Map<string, string>} */
  const errors = new Map();
  const shares = Array.from({ length: Math.min(WORDS, jobs.length) }, (_, i) => jobs.filter((_job, at) => at % WORDS === i));
  await Promise.all(
    shares.map(async (share, i) => {
      const list = join(dir, `list-${i}.txt`);
      writeFileSync(list, share.map(({ file, edits }) => JSON.stringify({ path: file, saveAs, edits })).join('\n'));
      const script = join(root, 'scripts', 'word-resave.ps1');
      const run = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-List', list], { windowsHide: true });
      let [out, err] = ['', ''];
      run.stdout.on('data', (data) => (out += data));
      run.stderr.on('data', (data) => (err += data));
      await new Promise((resolve) => run.on('close', resolve));
      const done = out.split(/\r?\n/).filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
      for (const { path, error } of done) if (error) errors.set(path, error);
      for (const { file } of share) if (!done.some(({ path }) => path === file)) errors.set(file, `Word stopped before it: ${err.trim().slice(0, 300)}`);
    }),
  );
  return errors;
}

/** The cycles, and what leaves the scope in each. @param {Case[]} cases @param {number} cycles @param {string} dir */
async function runWithWord(cases, cycles, dir) {
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  /** @type {Map<string, string>} */
  const texts = new Map(cases.map((c) => [c.id, c.start ?? c.markdown]));
  /** @type {string[]} */
  const known = JSON.parse(readFileSync(join(corpus, 'expected-word.json'), 'utf8'));
  /** @type {Set<string>} */
  const lost = new Set();
  /** @type {Set<string>} */
  const unread = new Set();
  for (let cycle = 1; cycle <= cycles; cycle++) {
    const jobs = cases.map((c, i) => ({ ...c, text: texts.get(c.id), file: join(dir, `${cycle}-${i}.docx`) }));
    await runAll(jobs.map(({ file, ...job }) => ({ ...job, write: file })));
    const errors = await resaveInWord(jobs.map(({ file, edits }) => ({ file, edits: cycle === 1 ? edits : undefined })), cycle > 1, dir);
    for (const { id, file } of jobs) if (errors.has(file)) console.error(`\n${id}: Word: ${errors.get(file)}`);
    const results = await runAll(jobs.filter((job) => !errors.has(job.file)).map(({ file, ...job }) => ({ ...job, read: file })));
    let still = 0;
    for (const { id, file } of jobs) {
      const result = results.get(id);
      const kept = result !== undefined && result.status !== 'changed';
      if (errors.has(file)) unread.add(id);
      const drifts = cycle > 1 && !unread.has(id) && result?.after !== texts.get(id);
      if (result) texts.set(id, result.after);
      if (result && !kept && expected[id] !== 'changed' && !lost.has(id)) {
        lost.add(id);
        if (!known.includes(id)) console.error(`\n${id}: leaves the scope in cycle ${cycle}\n${result?.after.slice(0, 1500)}\n${result?.differences.map((d) => `  ${d.slice(0, 1000)}`).join('\n')}`);
      } else if (drifts && result) {
        lost.add(id);
        console.error(`\n${id}: written differently from the cycle before\n${result.after.slice(0, 500)}`);
      }
      if (kept) still++;
    }
    console.log(`cycle ${cycle}: ${still} of ${cases.length} documents are the same as at the start`);
  }
  const problems = [
    ['Lost or changed by Word', [...lost].filter((id) => !known.includes(id))],
    ['Not saved by Word', [...unread]],
    ['Kept now, to take out of expected-word.json', known.filter((id) => texts.has(id) && !unread.has(id) && !lost.has(id))],
  ].filter(([, ids]) => ids.length);
  for (const [what, ids] of problems) console.error(`\n${what}: ${/** @type {string[]} */ (ids).join(', ')}`);
  if (problems.length) process.exitCode = 1;
}

// --- The declared scope and the report ------------------------------------------------------------------

const expectedPath = join(corpus, 'expected.json');
/** @type {Record<string, { reason?: string, toWord?: string, toMarkdown?: string }>} */
const outside = JSON.parse(readFileSync(join(corpus, 'outside.json'), 'utf8'));
/** What the filter says of raw markup left out, for a case whose document came back whole: a false alarm. */
const LEFT_OUT = /left out/;

/** What is wrong with what a case out of the scope, or in it, tells the person; `''` when nothing is. @param {Result} result */
function toldWrongly({ id, status, said }) {
  const entry = outside[id];
  if (status !== 'changed') {
    const alarm = [...said.toWord, ...said.toMarkdown].find((message) => LEFT_OUT.test(message));
    if (entry) return 'in outside.json, but it is in the scope';
    return alarm && !isDiagrams(id) ? `comes back the same, yet the person is told: ${alarm}` : '';
  }
  if (!entry) return 'out of the scope, with neither a message nor a reason in outside.json';
  for (const way of /** @type {const} */ (['toWord', 'toMarkdown'])) {
    const words = entry[way];
    if (words !== undefined && !said[way].some((message) => message.includes(words))) return `${way}: ${JSON.stringify(words)} is not said, only: ${JSON.stringify(said[way])}`;
  }
  return entry.toWord || entry.toMarkdown || entry.reason?.trim() ? '' : 'no message and no reason in outside.json';
}

const isDiagrams = (/** @type {string} */ id) => /^(mermaid|plantuml)\//.test(id);

/** In a fence longer than any in the text. @param {string} text */
function shown(text) {
  const fence = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${fence}text\n${text.trimEnd()}\n${fence}`;
}

/** What `outside.json` says of a case, for the report. @param {string} id */
function toldLine(id) {
  const { toWord, toMarkdown, reason } = outside[id] ?? {};
  if (toWord) return `Told on the way to Word: “${toWord}”.`;
  if (toMarkdown) return `Told on the way back: “${toMarkdown}”.`;
  return reason ?? '';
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

What each of the others becomes today, and what the person is told (\`outside.json\`).

${constructs.filter((c) => of(c).status === 'changed').map((c) => `### ${c.id}\n\nWritten:\n\n${shown(c.markdown)}\n\nComes back as:\n\n${shown(of(c).after)}\n\n${toldLine(c.id)}`).join('\n\n')}

## Whole documents and diagrams that change

${others.map((c) => `- \`${c.id}\`: ${of(c).differences.map(brief).join('; ')}. ${toldLine(c.id)}`).join('\n') || 'None.'}
`;
}

if (isMainThread) {
  const args = process.argv.slice(2);
  const valueOf = (/** @type {string} */ flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const [only, part, write] = [valueOf('--only'), valueOf('--part'), args.includes('--write')];
  if (part !== undefined && part !== 'text' && part !== 'diagrams') throw new Error('--part is text or diagrams');
  if (write && (only || part)) throw new Error('--write needs every case: no --only, no --part');
  const withWord = args.includes('--word');
  const withCheck = args.includes('--check');
  if (withCheck && (withWord || write)) throw new Error('--check goes with neither --word nor --write');
  if (withWord && write) throw new Error('--write records the result without Word');
  if (withWord && (process.platform !== 'win32' || spawnSync('reg', ['query', 'HKCR\\Word.Application\\CLSID'], { stdio: 'pipe' }).status !== 0)) {
    console.log('test:roundtrip:word skipped: needs Windows with desktop Word.');
    process.exit(0);
  }
  const all = [...(await allCases()), ...(withWord ? editCases() : [])];
  const cases = all.filter((c) => (!only || c.id.includes(only)) && (!part || isDiagrams(c.id) === (part === 'diagrams')));

  const dir = mkdtempSync(join(tmpdir(), 'md2n-roundtrip-'));
  /** @type {Map<string, Result>} */
  let results = new Map();
  try {
    // One file for the bridge, as in the npm package: about a thousand diagrams are drawn here.
    process.env.PANDOC_FILTER_CORE = join(dir, 'md2nativedocx-core.mjs');
    await bundleBridge(process.env.PANDOC_FILTER_CORE);
    if (withWord) await runWithWord(cases, Number(valueOf('--cycles') ?? 2), dir);
    else results = await runAll(cases.map((c) => ({ ...c, check: withCheck })));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  if (withWord) process.exit();
  if (withCheck) {
    const wrong = cases.filter(({ id }) => Boolean(results.get(id)?.found?.length) !== Boolean(outside[id]?.toMarkdown));
    for (const { id } of wrong) console.error(`\n${id}: ${results.get(id)?.found?.join('\n  ') || 'conforms, though something is lost on the way back'}`);
    console.log(`${cases.length} documents checked, ${wrong.length} not as expected`);
    process.exit(wrong.length ? 1 : 0);
  }
  const count = (/** @type {string} */ status) => [...results.values()].filter((r) => r.status === status).length;
  console.log(`${cases.length} round trips: ${count('exact')} same text, ${count('same')} same document, ${count('changed')} changed`);
  const told = cases.map((c) => [c.id, toldWrongly(/** @type {Result} */ (results.get(c.id)))]).filter(([, problem]) => problem);
  for (const id of Object.keys(outside)) if (!all.some((c) => c.id === id)) told.push([id, 'in outside.json but not in the corpus']);
  for (const [id, problem] of told) console.error(`\n${id}: ${problem}`);
  if (told.length) process.exitCode = 1;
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
