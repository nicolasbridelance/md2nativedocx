import assert from 'node:assert/strict';
import { test } from 'node:test';
import { datePages, sitemapDates } from '../scripts/changed-pages.mjs';

const page = (/** @type {string} */ url, date = '') => `<url><loc>https://x.test/${url}</loc>${date && `<lastmod>${date}</lastmod>`}\n</url>`;

test('a changed or new page takes today’s date, the others keep the live one or none', async () => {
  const live = new Map([['https://x.test/', 'same'], ['https://x.test/a/', 'old'], ['https://x.test/b/', 'same']]);
  const { sitemap, changed } = await datePages({
    sitemap: ['', 'a/', 'b/', 'new/'].map((url) => page(url)).join('\n'),
    liveSitemap: [page('', '2026-01-02'), page('a/', '2026-01-02'), page('b/')].join('\n'),
    built: () => 'same',
    live: async (url) => live.get(url) ?? null,
    today: '2026-02-03',
  });
  assert.deepEqual(changed, ['https://x.test/a/', 'https://x.test/new/']);
  assert.deepEqual([...sitemapDates(sitemap).values()], ['2026-01-02', '2026-02-03', undefined, '2026-02-03']);
});

test('a live site that cannot be read is an error, not a change', async () => {
  const live = async () => { throw new Error('HTTP 503'); };
  await assert.rejects(datePages({ sitemap: page(''), liveSitemap: '', built: () => '', live, today: '2026-02-03' }), /503/);
});
