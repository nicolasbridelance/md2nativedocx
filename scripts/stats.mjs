#!/usr/bin/env node
// Public usage figures of md2nativedocx, read from the counters each channel already publishes: npm downloads,
// VS Code Marketplace installs, Open VSX downloads, GitHub stars, Obsidian community downloads. Nothing here
// counts visitors of the site (decision 2026-12-05: no analytics); these are aggregate numbers anyone can read.
//
//   node scripts/stats.mjs                         prints the figures
//   node scripts/stats.mjs --dashboard stats.html  also writes the dashboard page (see stats-dashboard.mjs)
//   node scripts/stats.mjs --history h.jsonl       appends today's snapshot to a history file, and draws it
//
// The daily GitHub Action (.github/workflows/stats.yml) keeps the history on the `stats` branch, since the
// Marketplace, Open VSX and GitHub only give a running total: their curve exists only from our own snapshots.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { renderDashboard } from './stats-dashboard.mjs';

export const NPM_PACKAGES = ['cli', 'core', 'pandoc-filter', 'pptx', 'mcp'].map((p) => `@md2nativedocx/${p}`);
const MARKETPLACE_ID = 'md2nativedocx.md2nativedocx';
const OPEN_VSX = 'md2nativedocx/md2nativedocx';
const GITHUB_REPO = 'nicolasbridelance/md2nativedocx';
const OBSIDIAN_ID = 'md-to-native-docx';
const FIRST_PUBLISH = '2026-10-07';

async function getJson(url, init) {
  const res = await fetch(url, { ...init, headers: { 'User-Agent': 'md2nativedocx-stats', ...init?.headers } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** One figure that could not be read stays `null`, with the reason, instead of failing the whole snapshot. */
async function attempt(errors, what, read) {
  try {
    return await read();
  } catch (err) {
    errors.push(`${what}: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

async function npmPackage(name, today) {
  const range = await getJson(`https://api.npmjs.org/downloads/range/${FIRST_PUBLISH}:${today}/${name}`);
  const doc = await getJson(`https://registry.npmjs.org/${name}`);
  const releases = Object.entries(doc.time ?? {})
    .filter(([version]) => /^\d+\.\d+\.\d+$/.test(version))
    .map(([version, time]) => ({ version, day: time.slice(0, 10) }));
  const perVersion = await getJson(`https://api.npmjs.org/versions/${name.replace('/', '%2F')}/last-week`);
  // npm publishes a day's count with a delay of up to two days: trailing zeros are days not counted yet.
  const daily = range.downloads.map((d) => ({ day: d.day, n: d.downloads }));
  for (let k = 0; k < 2 && daily.length && daily[daily.length - 1].n === 0; k++) daily.pop();
  return { daily, releases, versionsLastWeek: perVersion.downloads ?? {} };
}

async function marketplace() {
  const body = { filters: [{ criteria: [{ filterType: 7, value: MARKETPLACE_ID }] }], flags: 914 };
  const json = await getJson('https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json;api-version=3.0-preview.1' },
    body: JSON.stringify(body),
  });
  const ext = json.results?.[0]?.extensions?.[0];
  if (!ext) throw new Error('extension not found');
  const stat = (name) => ext.statistics.find((s) => s.statisticName === name)?.value ?? null;
  return { installs: stat('install'), downloads: stat('downloadCount'), rating: stat('weightedRating'), version: ext.versions?.[0]?.version ?? null };
}

async function github() {
  const repo = await getJson(`https://api.github.com/repos/${GITHUB_REPO}`);
  return { stars: repo.stargazers_count, forks: repo.forks_count, watchers: repo.subscribers_count, openIssues: repo.open_issues_count };
}

/**
 * Release days and asset downloads of the GitHub releases: `vscode-v*` tags are the extension (its `.vsix`),
 * plain version tags the Obsidian plugin (what Obsidian and BRAT fetch).
 */
async function githubReleases() {
  const list = await getJson(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=100`);
  const out = { extension: { releaseDays: [], assetDownloads: 0 }, obsidian: { releaseDays: [], assetDownloads: 0 } };
  for (const r of list) {
    const channel = r.tag_name.startsWith('vscode-v') ? out.extension : /^\d+\.\d+\.\d+$/.test(r.tag_name) ? out.obsidian : null;
    if (!channel) continue;
    channel.releaseDays.push(r.published_at.slice(0, 10));
    // Obsidian fetches main.js, manifest.json and styles.css for one install: main.js counts installs.
    for (const a of r.assets) if (a.name.endsWith('.vsix') || a.name === 'main.js') channel.assetDownloads += a.download_count;
  }
  return out;
}

/**
 * Views and clones of the repository over the last 14 days. GitHub shows them only to people who can push, so
 * this needs a token (GH_TRAFFIC_TOKEN, or GITHUB_TOKEN when it has that right); without one it is left out.
 * Clones include the Claude Code plugin's installs, which clone the repository, and every CI checkout.
 */
async function githubTraffic() {
  const token = process.env.GH_TRAFFIC_TOKEN ?? process.env.GITHUB_TOKEN;
  if (!token) return null;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  const views = await getJson(`https://api.github.com/repos/${GITHUB_REPO}/traffic/views`, { headers });
  const clones = await getJson(`https://api.github.com/repos/${GITHUB_REPO}/traffic/clones`, { headers });
  return { views: views.count, viewers: views.uniques, clones: clones.count, cloners: clones.uniques };
}

async function obsidian() {
  const all = await getJson('https://raw.githubusercontent.com/obsidianmd/obsidian-releases/HEAD/community-plugin-stats.json');
  // Absent until the plugin is accepted into the community list. Its per-version counts are kept as well.
  const entry = all[OBSIDIAN_ID];
  if (!entry) return null;
  const { downloads, updated, ...versions } = entry;
  return { downloads, versions };
}

/** The channels that publish no counter, listed so the picture is complete. */
export const UNCOUNTED = [
  ['Complément Word', 'installé depuis son manifeste sur le site, en attendant le store de Microsoft'],
  ['Site (convertisseur en ligne)', 'aucun compteur de visites, par choix (2026-12-05)'],
  ['Plugin Claude Code', 'installé par un clone du dépôt : compté dans les clones GitHub, avec la CI'],
];

/** Reads every channel once. */
export async function collect(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const errors = [];
  const npm = {};
  for (const name of NPM_PACKAGES) npm[name] = await attempt(errors, name, () => npmPackage(name, day));
  return {
    day,
    takenAt: now.toISOString(),
    npm,
    marketplace: await attempt(errors, 'VS Code Marketplace', marketplace),
    openVsx: await attempt(errors, 'Open VSX', async () => (await getJson(`https://open-vsx.org/api/${OPEN_VSX}`)).downloadCount),
    github: await attempt(errors, 'GitHub', github),
    releases: await attempt(errors, 'GitHub releases', githubReleases),
    traffic: await attempt(errors, 'GitHub traffic', githubTraffic),
    obsidian: await attempt(errors, 'Obsidian', obsidian),
    errors,
  };
}

function sum(daily, days) {
  return daily.slice(-days).reduce((total, d) => total + d.n, 0);
}

/**
 * Downloads per day on days far from any release. On a release day and the two after it, registry mirrors and
 * security scanners fetch every new version of every package (and installing the CLI fetches core, the filter
 * and pptx with it), so those days say little about people. The median of the remaining days of the last
 * `window` days is the estimate; `null` when fewer than 5 such days are left.
 */
export function quietDayMedian(daily, releaseDays, window = 30) {
  const noisy = new Set();
  for (const day of releaseDays) {
    const t = Date.parse(`${day}T00:00:00Z`);
    for (let k = 0; k <= 2; k++) noisy.add(new Date(t + k * 86_400_000).toISOString().slice(0, 10));
  }
  const values = daily
    .slice(-window).filter((d) => !noisy.has(d.day)).map((d) => d.n).sort((a, b) => a - b);
  if (values.length < 5) return null;
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

/**
 * The robots' share, seen through versions nobody installs on purpose. Mirrors and scanners fetch every version
 * of a package, the oldest included, at about the same rate; people install the latest. So the median weekly
 * downloads of the versions older than the three most recent is a floor of automated fetches that every version,
 * the latest too, carries. What the three most recent versions get above that floor is the estimate of people
 * (and their CI) over the last week. `null` when fewer than 3 older versions exist.
 */
export function versionFloor(versionsLastWeek, releases) {
  const byDate = [...releases].sort((a, b) => a.day.localeCompare(b.day)).map((r) => r.version);
  const recent = byDate.slice(-3);
  const older = byDate.slice(0, -3).map((v) => versionsLastWeek[v] ?? 0).sort((a, b) => a - b);
  if (older.length < 3) return null;
  const mid = Math.floor(older.length / 2);
  const floor = older.length % 2 ? older[mid] : (older[mid - 1] + older[mid]) / 2;
  const recentTotal = recent.reduce((total, v) => total + (versionsLastWeek[v] ?? 0), 0);
  return { floorPerVersion: floor, recentWeek: recentTotal, peopleWeek: Math.max(0, recentTotal - recent.length * floor) };
}

/**
 * Per-day increases of a running total, from the daily snapshots: `{day, n}` for each day whose previous day was
 * also read (a gap of several days is spread evenly over them). Days without a figure are skipped.
 */
export function dailyIncreases(points) {
  const known = points.filter((p) => typeof p.n === 'number');
  const out = [];
  for (let i = 1; i < known.length; i++) {
    const days = Math.round((Date.parse(known[i].day) - Date.parse(known[i - 1].day)) / 86_400_000);
    if (days >= 1) out.push({ day: known[i].day, n: (known[i].n - known[i - 1].n) / days });
  }
  return out;
}

/** The ordinary-day estimate of a running total: its daily increases, release days and the two after left out. */
export function quietIncrease(points, releaseDays) {
  return quietDayMedian(dailyIncreases(points), releaseDays, 30);
}

/** Every day on which any of the packages published a version. */
export function allReleaseDays(snapshot) {
  const days = new Set();
  for (const pkg of Object.values(snapshot.npm)) for (const r of pkg?.releases ?? []) days.add(r.day);
  return [...days].sort();
}

/** The figures of one snapshot, as the history keeps them (npm's daily curves are re-read from npm instead). */
export function summarize(snapshot) {
  const releaseDays = allReleaseDays(snapshot);
  const npm = {};
  for (const [name, pkg] of Object.entries(snapshot.npm)) {
    if (!pkg) continue;
    npm[name] = { week: sum(pkg.daily, 7), month: sum(pkg.daily, 30), total: sum(pkg.daily, pkg.daily.length), quietDay: quietDayMedian(pkg.daily, releaseDays), versions: versionFloor(pkg.versionsLastWeek ?? {}, pkg.releases) };
  }
  const obsidian = snapshot.obsidian ? { downloads: snapshot.obsidian.downloads, versions: snapshot.obsidian.versions } : null;
  return {
    day: snapshot.day,
    npm,
    marketplace: snapshot.marketplace,
    openVsx: snapshot.openVsx,
    github: snapshot.github,
    traffic: snapshot.traffic,
    assets: snapshot.releases ? { vsix: snapshot.releases.extension.assetDownloads, obsidian: snapshot.releases.obsidian.assetDownloads } : null,
    obsidian,
  };
}

/**
 * The ordinary-day estimate of every channel that only gives a running total, from the history (today's summary
 * last). `null` for a channel until about a week of quiet days has been read.
 */
export function totalsEstimates(history, snapshot) {
  const ext = snapshot.releases?.extension.releaseDays ?? [];
  const obs = snapshot.releases?.obsidian.releaseDays ?? [];
  const series = (read) => history.map((h) => ({ day: h.day, n: read(h) ?? null }));
  return {
    marketplaceInstalls: quietIncrease(series((h) => h.marketplace?.installs), ext),
    openVsx: quietIncrease(series((h) => h.openVsx), ext),
    vsixAssets: quietIncrease(series((h) => h.assets?.vsix), ext),
    obsidian: quietIncrease(series((h) => h.obsidian?.downloads), obs),
    obsidianAssets: quietIncrease(series((h) => h.assets?.obsidian), obs),
  };
}

export function readHistory(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line));
}

function printSummary(s, errors) {
  const rows = Object.entries(s.npm).map(([name, n]) => `  ${name.padEnd(30)} ${String(n.week).padStart(6)} /7 j ${String(n.month).padStart(7)} /30 j   jour ordinaire ~${n.quietDay ?? '?'} /j   au-dessus du plancher robots ~${n.versions ? Math.round(n.versions.peopleWeek / 7) : '?'} /j (plancher ${n.versions?.floorPerVersion ?? '?'} /sem. par version)`);
  console.log(`md2nativedocx, chiffres publics du ${s.day}`);
  console.log('npm (téléchargements):');
  console.log(rows.join('\n'));
  console.log(`VS Code Marketplace: ${s.marketplace?.installs ?? '?'} installations, note ${s.marketplace?.rating?.toFixed(1) ?? '?'}`);
  console.log(`Open VSX: ${s.openVsx ?? '?'} téléchargements`);
  console.log(`GitHub: ${s.github?.stars ?? '?'} étoiles, ${s.github?.forks ?? '?'} forks`);
  console.log(`Obsidian: ${s.obsidian?.downloads ?? 'pas encore dans la liste communautaire'}`);
  console.log(`Fichiers des versions GitHub: .vsix ${s.assets?.vsix ?? '?'}, plugin Obsidian (main.js) ${s.assets?.obsidian ?? '?'}`);
  console.log(s.traffic ? `Trafic GitHub (14 j): ${s.traffic.views} vues (${s.traffic.viewers} visiteurs), ${s.traffic.clones} clones (${s.traffic.cloners} uniques)` : 'Trafic GitHub: non lu (jeton absent)');
  for (const [name, why] of UNCOUNTED) console.log(`${name}: pas de compteur (${why})`);
  for (const e of errors) console.warn(`non lu: ${e}`);
}

async function main(args) {
  const option = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const historyPath = option('--history');
  const dashboardPath = option('--dashboard');
  const snapshot = await collect();
  const summary = summarize(snapshot);
  printSummary(summary, snapshot.errors);

  let history = [];
  if (historyPath) {
    history = readHistory(historyPath).filter((h) => h.day !== summary.day);
    history.push(summary);
    writeFileSync(historyPath, history.map((h) => JSON.stringify(h)).join('\n') + '\n');
  }
  if (dashboardPath) {
    writeFileSync(dashboardPath, renderDashboard(snapshot, summary, history.length ? history : [summary], totalsEstimates(history.length ? history : [summary], snapshot), UNCOUNTED));
    console.log(`tableau de bord: ${dashboardPath}`);
  }
  // A channel that could not be read is reported, not fatal: the other figures are still worth keeping.
  if (snapshot.errors.length === Object.keys(snapshot.npm).length + 6) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
