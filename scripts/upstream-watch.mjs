#!/usr/bin/env node
/**
 * What moved upstream since the versions this project was checked against: Mermaid (new keywords, new diagram
 * types), Pandoc, PlantUML. Mermaid 13 dropped `-beta` from ten diagram types this project read only with it (2026-12-16) and every such
 * diagram was drawn as a garbled flowchart until someone noticed: this is what notices. It also says which fixes
 * have waited on main for more than a week without a release: a fix nobody can install has not reached anyone.
 *
 *   npm run build -w packages/core && npm run watch:upstream [-- --out report.md]
 *
 * For a newer Mermaid, its official examples are fetched into a temporary folder and rendered here: an example
 * whose type is not recognized is what needs work first. Pinned versions are read from where they are used,
 * never repeated here, except PlantUML's, which nothing else records.
 * Exit code 0 whether or not something moved (the report says); 1 when upstream could not be read.
 * Run weekly by .github/workflows/upstream-watch.yml, which keeps one issue up to date from the report.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PANDOC_RELEASE } from '../packages/web/src/pandoc-release.mjs';

/** PlantUML's latest release when its parsers were last worked on (2026-12-16). */
const PLANTUML_CHECKED = '1.2026.10';

const here = dirname(fileURLToPath(import.meta.url));
const corpusRoot = join(here, '..', 'test-corpus');

/** Numeric comparison of dotted versions of any length: `3.9` < `3.14` < `3.14.1`. */
export function isNewer(candidate, current) {
  const [a, b] = [candidate, current].map((v) => v.split('.').map(Number));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

/** The newest stable release of a repository, as `{ version, url, date }`; pre-releases are never "latest". */
async function latestRelease(repo) {
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { 'User-Agent': 'md2nativedocx-upstream-watch', Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new Error(`${repo}: HTTP ${res.status}`);
  const release = await res.json();
  const version = /(\d+(?:\.\d+)+)$/.exec(release.tag_name)?.[1];
  if (!version) throw new Error(`${repo}: no version in the tag ${release.tag_name}`);
  return { version, url: release.html_url, date: release.published_at.slice(0, 10) };
}

/** The Mermaid version of the newest corpus committed under `test-corpus/`. */
function mermaidChecked() {
  return readdirSync(corpusRoot)
    .filter((name) => name.startsWith('mermaid-official'))
    .map((name) => JSON.parse(readFileSync(join(corpusRoot, name, 'examples.json'), 'utf8')).tag.replace('mermaid@', ''))
    .reduce((best, v) => (isNewer(v, best) ? v : best));
}

/** Render a Mermaid version's official examples with this project; the lines that need someone to look. */
function tryMermaid(version) {
  const dir = mkdtempSync(join(tmpdir(), 'mermaid-examples-'));
  try {
    execFileSync(process.execPath, [join(here, 'fetch-mermaid-examples.mjs'), `mermaid@${version}`, '--out', dir], { stdio: ['ignore', 'ignore', 'inherit'] });
    const out = execFileSync(process.execPath, [join(here, 'mermaid-conformance.mjs'), '--corpus', dir, '--verbose'], { encoding: 'utf8' });
    const [summary, ...lines] = out.trimEnd().split('\n');
    let page = '';
    const problems = [];
    for (const line of lines) {
      if (!line.startsWith(' ')) page = line.split(' ')[0];
      // Pages with no expected type (new in this version) cannot be "wrong-type": an unread line gives them away.
      else if (/wrong-type|not-converted|threw|Unsupported line/.test(line)) problems.push(`${page} ${line.trim()}`);
    }
    return { summary, problems };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** What people install, and the folder whose commits a new version of it would bring. The site deploys itself. */
const RELEASED = [
  ['core (npm)', 'packages/core'],
  ['pandoc-filter (npm)', 'packages/pandoc-filter'],
  ['pptx (npm)', 'packages/pptx'],
  ['cli (npm)', 'packages/cli'],
  ['mcp (npm)', 'packages/mcp'],
  ['VS Code extension', 'packages/vscode-extension'],
  ['Obsidian plugin', 'packages/obsidian'],
];
const WAITING_DAYS = 7;

/**
 * Commits that change what people get (`feat`, `fix`, `security`), from `git log --format=%ct%x09%h%x09%s`.
 * @returns {{ time: number, text: string }[]} Newest first, as git lists them.
 */
export function userFacing(log) {
  return log.split('\n').flatMap((line) => {
    const [time, hash, subject] = line.split('\t');
    return /^(feat|fix|security)(\([^)]*\))?!?:/.test(subject ?? '') ? [{ time: Number(time), text: `${hash} ${subject}` }] : [];
  });
}

/** Released packages with such a commit older than {@link WAITING_DAYS} since the commit that set their version. */
function waitingForRelease(now = Date.now() / 1000) {
  const git = (...args) => execFileSync('git', args, { cwd: join(here, '..'), encoding: 'utf8' }).trim();
  if (git('rev-parse', '--is-shallow-repository') === 'true') throw new Error('the release check needs the whole history (fetch-depth: 0)');
  return RELEASED.flatMap(([name, folder]) => {
    const release = git('log', '-1', '--format=%H', '-G', '^  "version": ', '--', `${folder}/package.json`);
    const commits = userFacing(git('log', '--format=%ct%x09%h%x09%s', `${release}..HEAD`, '--', folder));
    return commits.some((c) => now - c.time > WAITING_DAYS * 86400) ? [{ name, commits: commits.map((c) => c.text) }] : [];
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const watched = [
    { name: 'Mermaid', repo: 'mermaid-js/mermaid', current: mermaidChecked(), todo: '`node scripts/fetch-mermaid-examples.mjs mermaid@<version>`, then `node scripts/mermaid-conformance.mjs --write-baseline --report`; new keywords go in `packages/core/src/parser/diagram-type.ts`.' },
    { name: 'Pandoc', repo: 'jgm/pandoc', current: PANDOC_RELEASE.version, todo: 'Read the changelog (docx, odt and Markdown readers and writers), then move every pin together (`scripts/pandoc-version.test.mjs` names those left behind; `.devcontainer/setup.sh` needs the maintainer\'s review), and keep the old engine in `EARLIER_RELEASES` for the Obsidian plugins that ask for it.' },
    { name: 'PlantUML', repo: 'plantuml/plantuml', current: PLANTUML_CHECKED, todo: 'Read the changelog for new syntax, then raise `PLANTUML_CHECKED` in `scripts/upstream-watch.mjs`.' },
  ];
  const latest = await Promise.all(watched.map((w) => latestRelease(w.repo)));
  const moved = watched.map((w, i) => ({ ...w, latest: latest[i] })).filter((w) => isNewer(w.latest.version, w.current));

  const report = ['| | Checked here | Latest | |', '|---|---|---|---|'];
  watched.forEach((w, i) => report.push(`| ${w.name} | ${w.current} | [${latest[i].version}](${latest[i].url}) (${latest[i].date}) | ${isNewer(latest[i].version, w.current) ? '**to check**' : 'up to date'} |`));
  for (const w of moved) {
    report.push('', `## ${w.name} ${w.latest.version}`, '', w.todo);
    if (w.name !== 'Mermaid') continue;
    const { summary, problems } = tryMermaid(w.latest.version);
    report.push('', `Its official examples, rendered by this project: ${summary}`);
    if (problems.length > 0) report.push('', ...problems.slice(0, 60).map((p) => `- \`${p.replace(/`/g, "'").slice(0, 200)}\``));
    if (problems.length > 60) report.push(`- … and ${problems.length - 60} more`);
  }
  const waiting = waitingForRelease();
  if (waiting.length > 0) report.push('', `## On main for more than ${WAITING_DAYS} days, not released`);
  for (const { name, commits } of waiting) report.push('', `**${name}**`, '', ...commits.map((c) => `- ${c}`));
  // What the issue is about, compared by the workflow with the last run's: a new line there posts a comment.
  report.push('', `<!-- about: ${[...moved.map((w) => `${w.name} ${w.latest.version}`), ...waiting.map((w) => `release ${w.name}`)].join(', ')} -->`);
  const text = `${report.join('\n')}\n`;
  process.stdout.write(text);
  const out = process.argv.indexOf('--out');
  // An empty file tells the workflow there is nothing to open an issue about.
  if (out > 0 && process.argv[out + 1]) writeFileSync(process.argv[out + 1], moved.length + waiting.length > 0 ? text : '');
}
