import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumulativeByDay, dailyIncreases, installationWindows, marketplaceDays, quietDayMedian, referrersSeen, trafficDays, versionFloor } from './stats.mjs';
import { scriptJson } from './stats-dashboard.mjs';

const days = (values, start = '2026-11-01') =>
  values.map((n, i) => ({ day: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10), n }));

test('net installs exclude release spikes across window boundaries and flag sparse reports', () => {
  const rows = days(Array(60).fill(0)).map(({ day }, i) => ({ day, installs: i === 30 ? 100 : 3, uninstalls: 1 }));
  assert.deepEqual(installationWindows(rows, [rows[29].day]), [{ count: 28, rate: 2 }, { count: 29, rate: 2 }]);
  assert.deepEqual(installationWindows(rows.slice(-30), rows.slice(-26).map((r) => r.day)), [{ count: 4, rate: null }, null]);
  assert.deepEqual(installationWindows(rows, undefined), []);
});

test('release days and the two after are left out of the ordinary-day median', () => {
  const daily = days([5, 6, 400, 300, 200, 7, 5, 6, 4]);
  assert.equal(quietDayMedian(daily, ['2026-11-03']), 5.5);
});

test('too few quiet days give no estimate', () => {
  assert.equal(quietDayMedian(days([5, 400, 300, 200]), ['2026-11-02']), null);
});

test('the version floor is taken from versions older than the three most recent', () => {
  const releases = ['0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.5.0', '0.6.0'].map((version, i) => ({ version, day: `2026-11-0${i + 1}` }));
  const week = { '0.1.0': 8, '0.2.0': 10, '0.3.0': 9, '0.4.0': 20, '0.5.0': 30, '0.6.0': 100 };
  assert.deepEqual(versionFloor(week, releases), { floorPerVersion: 9, recentWeek: 150, peopleWeek: 123 });
});

test('a running total becomes per-day increases, a gap spread over its days', () => {
  assert.deepEqual(dailyIncreases([{ day: '2026-11-01', n: 10 }, { day: '2026-11-02', n: 14 }, { day: '2026-11-05', n: 20 }, { day: '2026-11-06', n: null }]), [
    { day: '2026-11-02', n: 4 },
    { day: '2026-11-05', n: 2 },
  ]);
});

test('data embedded in the page cannot close its script element', () => {
  assert.doesNotMatch(scriptJson({ name: '</script><script>alert(1)</script>' }), /<\/script/i);
});

test('the Marketplace report is summed over versions, one row per day, missing days as zeros, today left out', () => {
  const stats = [
    { version: '0.2.0', statisticDate: '2026-11-02T00:00:00Z', counts: { installCount: 2, webPageViews: 3 } },
    { version: '0.1.0', statisticDate: '2026-11-02T00:00:00Z', counts: { installCount: 1, uninstallCount: 1, webDownloadCount: 4 } },
    { version: '0.2.0', statisticDate: '2026-11-04T00:00:00Z', counts: { installCount: 9 } },
  ];
  assert.deepEqual(marketplaceDays(stats, '2026-11-01', '2026-11-04'), [
    { day: '2026-11-01', installs: 0, uninstalls: 0, pageViews: 0, downloads: 0 },
    { day: '2026-11-02', installs: 3, uninstalls: 1, pageViews: 3, downloads: 4 },
    { day: '2026-11-03', installs: 0, uninstalls: 0, pageViews: 0, downloads: 0 },
  ]);
});

test('dated stars become a running count up to the given day', () => {
  assert.deepEqual(cumulativeByDay(['2026-11-03', '2026-11-01', '2026-11-03'], '2026-11-04').map((d) => d.n), [1, 1, 3, 3]);
  assert.deepEqual(cumulativeByDay([], '2026-11-04'), []);
});

test('traffic days from overlapping 14-day windows: the latest reading of a day wins', () => {
  const history = [
    { day: '2026-11-02', traffic: { daily: [{ day: '2026-11-01', viewers: 1 }, { day: '2026-11-02', viewers: 1 }], referrers: [{ referrer: 'a', viewers: 2 }] } },
    { day: '2026-11-03', traffic: null },
    { day: '2026-11-04', traffic: { daily: [{ day: '2026-11-02', viewers: 5 }, { day: '2026-11-03', viewers: 2 }], referrers: [{ referrer: 'a', viewers: 1 }, { referrer: 'b', viewers: 3 }] } },
  ];
  assert.deepEqual(trafficDays(history).map((d) => [d.day, d.viewers]), [['2026-11-01', 1], ['2026-11-02', 5], ['2026-11-03', 2]]);
  assert.deepEqual(referrersSeen(history), [
    { referrer: 'b', viewersMax: 3, firstSeen: '2026-11-04', lastSeen: '2026-11-04' },
    { referrer: 'a', viewersMax: 2, firstSeen: '2026-11-02', lastSeen: '2026-11-04' },
  ]);
});
