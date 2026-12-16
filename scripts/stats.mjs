#!/usr/bin/env node
// Usage figures of md2nativedocx, read from the counters each channel already keeps: npm downloads, VS Code
// Marketplace installs, Open VSX downloads, GitHub stars, Obsidian community downloads. Two readings need the
// maintainer's own token and are left out without it: the Marketplace's per-day report (installs, uninstalls,
// page views; VSCE_PAT) and GitHub's repository traffic (GH_TRAFFIC_TOKEN). All of them are aggregate counts kept
// by the platforms themselves: nothing here counts visitors of the site (decision 2026-12-05: no analytics).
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

export const NPM_PACKAGES = [...['cli', 'core', 'pandoc-filter', 'pptx', 'mcp'].map((p) => `@md2nativedocx/${p}`), 'md2nativedocx'];
const MARKETPLACE_PUBLISHER = 'md2nativedocx';
const MARKETPLACE_EXTENSION = 'md2nativedocx';
const MARKETPLACE_ID = `${MARKETPLACE_PUBLISHER}.${MARKETPLACE_EXTENSION}`;
const MARKETPLACE_FIRST_PUBLISH = '2026-09-02';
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
  return { installs: stat('install'), downloads: stat('downloadCount'), rating: stat('weightedRating'), ratings: stat('ratingcount'), version: ext.versions?.[0]?.version ?? null };
}

/**
 * The Marketplace's own per-day report, as its publisher page shows it: installs, uninstalls, page views and
 * `.vsix` downloads (mostly updates and mirrors), summed over versions, one entry per day since the first
 * publication, days without any count included as zeros, today left out (still being counted). Only the
 * publisher sees it, so it needs a token (VSCE_PAT; read on 2026-12-11 with the publishing token, a token
 * limited to the Marketplace's "read" scope should do); without one it is left out.
 */
async function marketplaceDaily(today) {
  const token = process.env.VSCE_PAT;
  if (!token) return null;
  const url = `https://marketplace.visualstudio.com/_apis/gallery/publishers/${MARKETPLACE_PUBLISHER}/extensions/${MARKETPLACE_EXTENSION}/stats?afterDate=${MARKETPLACE_FIRST_PUBLISH}&api-version=7.1-preview.1`;
  const json = await getJson(url, { headers: { Authorization: `Basic ${Buffer.from(`:${token}`).toString('base64')}`, Accept: 'application/json' } });
  return marketplaceDays(json.dailyStats ?? [], MARKETPLACE_FIRST_PUBLISH, today);
}

const MARKETPLACE_COUNTS = { installCount: 'installs', uninstallCount: 'uninstalls', webPageViews: 'pageViews', webDownloadCount: 'downloads' };

/** The Marketplace's per-version daily entries as one `{day, installs, uninstalls, pageViews, downloads}` per day, `from` to the day before `today`. */
export function marketplaceDays(dailyStats, from, today) {
  const byDay = new Map();
  for (let t = Date.parse(`${from}T00:00:00Z`); ; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (day >= today) break;
    byDay.set(day, { day, installs: 0, uninstalls: 0, pageViews: 0, downloads: 0 });
  }
  for (const entry of dailyStats) {
    const row = byDay.get(entry.statisticDate.slice(0, 10));
    if (!row) continue;
    for (const [key, name] of Object.entries(MARKETPLACE_COUNTS)) row[name] += entry.counts?.[key] ?? 0;
  }
  return [...byDay.values()];
}

async function github() {
  const repo = await getJson(`https://api.github.com/repos/${GITHUB_REPO}`);
  return { stars: repo.stargazers_count, forks: repo.forks_count, watchers: repo.subscribers_count, openIssues: repo.open_issues_count };
}

/**
 * The day of every star, oldest first: the whole curve of stars, not only from the first snapshot on. GitHub lists
 * stargazers only to a signed-in caller (any token will do, the Action's own included); without one it is left out.
 */
async function starDays() {
  const token = process.env.GH_TRAFFIC_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) return null;
  const days = [];
  for (let page = 1; page <= 50; page++) {
    const list = await getJson(`https://api.github.com/repos/${GITHUB_REPO}/stargazers?per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.star+json' },
    });
    for (const s of list) if (s.starred_at) days.push(s.starred_at.slice(0, 10));
    if (list.length < 100) break;
  }
  return days.sort();
}

/** A running count from the day of each event: `{day, n}` for every day from the first event to `until`. */
export function cumulativeByDay(eventDays, until) {
  if (!eventDays.length) return [];
  const sorted = [...eventDays].sort();
  const out = [];
  let k = 0;
  for (let t = Date.parse(`${sorted[0]}T00:00:00Z`); ; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (day > until) break;
    while (k < sorted.length && sorted[k] <= day) k++;
    out.push({ day, n: k });
  }
  return out;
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
 * Views and clones of the repository over the last 14 days, day by day, and where its visitors came from and what
 * they read (top 10 of each). GitHub shows them only to people who can push, and only for 14 days: a day not read
 * in time is lost, which is why the daily Action keeps them. This needs a token with that right (GH_TRAFFIC_TOKEN;
 * an Action's own GITHUB_TOKEN never has it); without one it is left out. Clones include the Claude Code plugin's
 * installs, which clone the repository, and every CI checkout.
 */
async function githubTraffic() {
  const token = process.env.GH_TRAFFIC_TOKEN;
  if (!token) return null;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  const read = (what) => getJson(`https://api.github.com/repos/${GITHUB_REPO}/traffic/${what}`, { headers });
  const views = await read('views');
  const clones = await read('clones');
  const days = new Map();
  const row = (timestamp) => {
    const day = timestamp.slice(0, 10);
    if (!days.has(day)) days.set(day, { day, views: 0, viewers: 0, clones: 0, cloners: 0 });
    return days.get(day);
  };
  for (const v of views.views ?? []) Object.assign(row(v.timestamp), { views: v.count, viewers: v.uniques });
  for (const c of clones.clones ?? []) Object.assign(row(c.timestamp), { clones: c.count, cloners: c.uniques });
  const referrers = (await read('popular/referrers')).map((r) => ({ referrer: r.referrer, views: r.count, viewers: r.uniques }));
  const paths = (await read('popular/paths')).map((p) => ({ path: p.path, views: p.count, viewers: p.uniques }));
  return {
    views: views.count, viewers: views.uniques, clones: clones.count, cloners: clones.uniques,
    daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)), referrers, paths,
  };
}

/**
 * Every day of repository traffic read so far, from the history's 14-day windows (oldest first): for a day read
 * by several snapshots, the latest reading wins, since GitHub may still be counting a day the first time.
 */
export function trafficDays(history) {
  const days = new Map();
  for (const h of history) for (const d of h.traffic?.daily ?? []) days.set(d.day, d);
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Every source of visitors over the history: the most visitors it brought in one 14-day window, and when it was first and last seen. */
export function referrersSeen(history) {
  const out = new Map();
  for (const h of history) {
    for (const r of h.traffic?.referrers ?? []) {
      const seen = out.get(r.referrer) ?? { referrer: r.referrer, viewersMax: 0, firstSeen: h.day, lastSeen: h.day };
      seen.viewersMax = Math.max(seen.viewersMax, r.viewers);
      seen.lastSeen = h.day;
      out.set(r.referrer, seen);
    }
  }
  return [...out.values()].sort((a, b) => b.viewersMax - a.viewersMax);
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
  let tried = 0;
  const read = (what, fn) => {
    tried++;
    return attempt(errors, what, fn);
  };
  const npm = {};
  for (const name of NPM_PACKAGES) npm[name] = await read(name, () => npmPackage(name, day));
  const openVsx = await read('Open VSX', () => getJson(`https://open-vsx.org/api/${OPEN_VSX}`));
  return {
    day,
    takenAt: now.toISOString(),
    npm,
    marketplace: await read('VS Code Marketplace', marketplace),
    marketplaceDaily: await read('VS Code Marketplace, rapport éditeur', () => marketplaceDaily(day)),
    openVsx: openVsx?.downloadCount ?? null,
    openVsxRating: openVsx ? { rating: openVsx.averageRating ?? null, reviews: openVsx.reviewCount ?? 0 } : null,
    github: await read('GitHub', github),
    starDays: await read('GitHub stars', starDays),
    releases: await read('GitHub releases', githubReleases),
    traffic: await read('GitHub traffic', githubTraffic),
    obsidian: await read('Obsidian', obsidian),
    errors,
    tried,
  };
}

/** Sums of the Marketplace's per-day report over the last `days` days. */
function marketplaceWindow(daily, days) {
  const out = { installs: 0, uninstalls: 0, pageViews: 0, downloads: 0 };
  for (const d of daily.slice(-days)) for (const key of Object.keys(out)) out[key] += d[key];
  return out;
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
  const values = ordinaryDays(daily.slice(-window), releaseDays).map((d) => d.n).sort((a, b) => a - b);
  if (values.length < 5) return null;
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

function ordinaryDays(daily, releaseDays) {
  const noisy = new Set();
  for (const day of releaseDays) {
    const t = Date.parse(`${day}T00:00:00Z`);
    for (let k = 0; k <= 2; k++) noisy.add(new Date(t + k * 86_400_000).toISOString().slice(0, 10));
  }
  return daily.filter((d) => !noisy.has(d.day));
}

/** Compare equal windows of complete UTC days in the publisher report. */
export function installationWindows(daily, releaseDays) {
  if (!releaseDays || !daily?.length) return [];
  return [daily.slice(-30), daily.slice(-60, -30)].map((rows) => {
    if (rows.length !== 30) return null;
    const days = ordinaryDays(rows, releaseDays);
    const net = days.reduce((sum, d) => sum + d.installs - d.uninstalls, 0);
    return { count: days.length, rate: days.length >= 5 ? net / days.length : null };
  });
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

/**
 * The figures of one snapshot, as the history keeps them. The daily curves of npm, of the Marketplace's report and
 * of the stars are re-read from their source each time instead; the repository traffic is kept day by day, since
 * GitHub forgets it after 14 days.
 */
export function summarize(snapshot) {
  const releaseDays = allReleaseDays(snapshot);
  const npm = {};
  for (const [name, pkg] of Object.entries(snapshot.npm)) {
    if (!pkg) continue;
    npm[name] = { week: sum(pkg.daily, 7), month: sum(pkg.daily, 30), total: sum(pkg.daily, pkg.daily.length), quietDay: quietDayMedian(pkg.daily, releaseDays), versions: versionFloor(pkg.versionsLastWeek ?? {}, pkg.releases) };
  }
  const obsidian = snapshot.obsidian ? { downloads: snapshot.obsidian.downloads, versions: snapshot.obsidian.versions } : null;
  const md = snapshot.marketplaceDaily;
  return {
    day: snapshot.day,
    npm,
    marketplace: snapshot.marketplace,
    marketplaceReport: md ? { week: marketplaceWindow(md, 7), month: marketplaceWindow(md, 30), total: marketplaceWindow(md, md.length) } : null,
    openVsx: snapshot.openVsx,
    openVsxRating: snapshot.openVsxRating,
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
    installationWindows: installationWindows(snapshot.marketplaceDaily, snapshot.releases?.extension.releaseDays),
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
  console.log(`VS Code Marketplace: ${s.marketplace?.installs ?? '?'} installations, note ${s.marketplace?.rating?.toFixed(1) ?? '?'} (${s.marketplace?.ratings ?? 0} avis)`);
  const mr = s.marketplaceReport;
  console.log(mr
    ? `Marketplace, 30 j: ${mr.month.installs} installations, ${mr.month.uninstalls} désinstallations, ${mr.month.pageViews} vues de la page (depuis le début: ${mr.total.installs} / ${mr.total.uninstalls} / ${mr.total.pageViews})`
    : 'Marketplace, rapport éditeur: non lu (jeton VSCE_PAT absent)');
  console.log(`Open VSX: ${s.openVsx ?? '?'} téléchargements, ${s.openVsxRating?.reviews ?? '?'} avis`);
  console.log(`GitHub: ${s.github?.stars ?? '?'} étoiles, ${s.github?.forks ?? '?'} forks`);
  console.log(`Obsidian: ${s.obsidian?.downloads ?? 'pas encore dans la liste communautaire'}`);
  console.log(`Fichiers des versions GitHub: .vsix ${s.assets?.vsix ?? '?'}, plugin Obsidian (main.js) ${s.assets?.obsidian ?? '?'}`);
  console.log(s.traffic ? `Trafic GitHub (14 j): ${s.traffic.views} vues (${s.traffic.viewers} visiteurs), ${s.traffic.clones} clones (${s.traffic.cloners} uniques)` : 'Trafic GitHub: non lu (jeton absent)');
  if (s.traffic?.referrers?.length) console.log(`  venus de: ${s.traffic.referrers.map((r) => `${r.referrer} ${r.viewers}`).join(', ')}`);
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
    const kept = history.length ? history : [summary];
    const series = {
      stars: snapshot.starDays ? cumulativeByDay(snapshot.starDays, snapshot.day) : null,
      traffic: trafficDays(kept),
      referrers: referrersSeen(kept),
    };
    writeFileSync(dashboardPath, renderDashboard(snapshot, summary, kept, totalsEstimates(kept, snapshot), UNCOUNTED, series));
    console.log(`tableau de bord: ${dashboardPath}`);
  }
  // A channel that could not be read is reported, not fatal: the other figures are still worth keeping.
  if (snapshot.errors.length === snapshot.tried) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
