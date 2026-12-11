import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyIncreases, quietDayMedian, versionFloor } from './stats.mjs';
import { scriptJson } from './stats-dashboard.mjs';

const days = (values, start = '2026-11-01') =>
  values.map((n, i) => ({ day: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10), n }));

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
