// Run by the Pages workflow between the build and the deployment: compares each built page with the live one,
// writes each page's lastmod into dist/sitemap.xml, and gives the changed addresses to the IndexNow step
// (`changed`, a JSON array, in GITHUB_OUTPUT). A page that did not change keeps the date the live sitemap gives
// it, or none: a sitemap whose dates move at every deployment is one search engines stop believing.
//
//   node scripts/changed-pages.mjs   (after build:site)
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CONCURRENCY = 8;

/**
 * The addresses of a sitemap, each with its lastmod if it has one.
 * @param {string} xml
 * @returns {Map<string, string | undefined>}
 */
export function sitemapDates(xml) {
  return new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [m[1] ?? '', m[2]]));
}

/**
 * @param {string} xml The built sitemap, without dates.
 * @param {Map<string, string | undefined>} dates
 */
export function withDates(xml, dates) {
  return xml.replace(/<loc>([^<]+)<\/loc>/g, (loc, url) => (dates.get(url) ? `${loc}<lastmod>${dates.get(url)}</lastmod>` : loc));
}

/**
 * @param {{ sitemap: string, liveSitemap: string, built: (url: string) => string, live: (url: string) => Promise<string | null>, today: string }} site
 *   live: the page as served now, null when there is none; it throws when the site cannot be read.
 * @returns {Promise<{ sitemap: string, changed: string[] }>}
 */
export async function datePages({ sitemap, liveSitemap, built, live, today }) {
  const known = sitemapDates(liveSitemap);
  const urls = [...sitemapDates(sitemap).keys()];
  /** @type {Set<string>} */
  const changed = new Set();
  const queue = [...urls];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let url = queue.shift(); url !== undefined; url = queue.shift()) if ((await live(url)) !== built(url)) changed.add(url);
    }),
  );
  const dates = new Map(urls.map((url) => [url, changed.has(url) ? today : known.get(url)]));
  return { sitemap: withDates(sitemap, dates), changed: urls.filter((url) => changed.has(url)) };
}

/** @param {string} url */
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const sitemap = readFileSync(`${dist}sitemap.xml`, 'utf8');
  const [first] = sitemapDates(sitemap).keys(); // The home page, whose address is the site's.
  const siteUrl = first ?? '';
  /** @type {string[]} */
  let changed = [];
  try {
    const dated = await datePages({
      sitemap,
      liveSitemap: (await read(`${siteUrl}sitemap.xml`)) ?? '',
      built: (url) => readFileSync(`${dist}${url.slice(siteUrl.length)}index.html`, 'utf8'),
      live: read,
      today: new Date().toISOString().slice(0, 10),
    });
    writeFileSync(`${dist}sitemap.xml`, dated.sitemap);
    changed = dated.changed;
  } catch (err) {
    // The live site cannot be read: deploy without dates and announce nothing, rather than announce guesses.
    console.log(`::warning::sitemap left without dates: ${err instanceof Error ? err.message : String(err)}`);
  }
  console.log(`${changed.length} page(s) changed`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${JSON.stringify(changed)}\n`);
}
