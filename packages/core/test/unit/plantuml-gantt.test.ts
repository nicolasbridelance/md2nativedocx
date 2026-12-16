import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlGantt } from '../../src/diagrams/plantuml/gantt-parser.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const gantt = (body: string): string => `@startgantt\n${body}\n@endgantt`;
const day = (d: Date): string => d.toISOString().slice(0, 10);
/** Each task as `text start→end` (end exclusive), with its tags. */
const spans = (body: string): string[] =>
  parsePlantUmlGantt(gantt(body)).ast.tasks.map((t) => `${t.text} ${day(t.start)}→${day(t.end)}${t.tags.length > 0 ? ` ${t.tags.join(',')}` : ''}`);

test('detection: @startgantt is a PlantUML Gantt diagram', () => {
  assert.equal(detectDiagramType(gantt('[A] requires 2 days')).type, 'plantumlGantt');
});

test('durations, starts and ends: written dates, D+n, a written end is the last day', () => {
  assert.deepEqual(spans('Project starts 2020-07-01\n[A] requires 15 days\n[B] starts 2020-07-16 and requires 1 week and 3 days\n[C] ends D+14 and lasts 2 days\n[D] starts D+2 and ends the 5th of july 2020'), [
    'A 2020-07-01→2020-07-16',
    'B 2020-07-16→2020-07-26',
    'C 2020-07-14→2020-07-16',
    'D 2020-07-03→2020-07-06',
  ]);
});

test('constraints on other tasks: edges, offsets, then, arrows, aliases, a later declaration, the latest wins', () => {
  assert.deepEqual(
    spans(
      [
        'Project starts 2021-01-04',
        '[Design] as [D] requires 5 days',
        'then [Build] requires 2 days',
        '[Test] starts 3 days after [D]\'s end and requires 1 day',
        '[Prep] requires 2 days and ends at [Test]\'s start',
        '[D] -> [Ship]',
        '[Done] happens at [Build]\'s end',
        '[Done] happens at [Test]\'s end',
        '[Late] starts at [Later]\'s end',
        '[Later] requires 1 day',
      ].join('\n'),
    ),
    [
      'Design 2021-01-04→2021-01-09',
      'Build 2021-01-09→2021-01-11',
      'Test 2021-01-12→2021-01-13',
      'Prep 2021-01-10→2021-01-12',
      'Ship 2021-01-09→2021-01-10',
      // A milestone is drawn on its day: the boundary it happens at, one day wide.
      'Done 2021-01-13→2021-01-14 milestone',
      'Late 2021-01-05→2021-01-06',
      'Later 2021-01-04→2021-01-05',
    ],
  );
});

test('closed days stretch a task, a task starts on an open day, working days count open days only', () => {
  const body = [
    'Project starts 2022-06-27',
    'saturday are closed',
    'sundays are closed',
    '2022-07-04 to 2022-07-08 is closed',
    '2022-07-06 is open',
    '[A] requires 1 week',
    '[B] starts 2 working days after [A]\'s end and requires 1 day',
    '[C] starts 2022-07-02 and requires 1 day',
    '[D] requires 3 days and pauses on monday',
  ].join('\n');
  assert.deepEqual(spans(body), [
    'A 2022-06-27→2022-07-12',
    'B 2022-07-14→2022-07-15',
    'C 2022-07-06→2022-07-07',
    'D 2022-06-28→2022-07-01',
  ]);
  const { ast } = parsePlantUmlGantt(gantt(body));
  // The calendar's closed days are shaded, not a task's own pauses.
  assert.ok(ast.shadedDays?.some((d) => day(d) === '2022-07-04'));
  assert.ok(!ast.shadedDays?.some((d) => day(d) === '2022-07-06' || day(d) === '2022-06-27'));
});

test('undated: days numbered from 1 January 2001, the axis shows the day number', () => {
  const { ast } = parsePlantUmlGantt(gantt('[A] requires 3 days\n[B] starts D+3'));
  assert.equal(day(ast.tasks[0]!.start), '2001-01-01');
  assert.equal(ast.axisFormat, '%-j');
  assert.deepEqual(ast.shadedDays, []);
});

test('sections, colours, completion, resources, deletion, markers, title and scale', () => {
  const { ast, warnings } = parsePlantUmlGantt(
    gantt(
      [
        'title Plan',
        'printscale weekly',
        'Project starts 2020-07-06',
        '[A] on {Alice} {Bob:50%} requires 2 days and is colored in Lavender/#FF0000',
        '-- Phase two --',
        '[B] requires 1 day and is 100% complete',
        '[C] requires 1 day and is 40% completed',
        '[D] requires 1 day',
        '[D] is deleted',
        'today is 3 days after start',
        'Separator just at [A]\'s end',
      ].join('\n'),
    ),
  );
  assert.equal(ast.title, 'Plan');
  assert.deepEqual(ast.tickInterval, { every: 1, unit: 'week' });
  assert.deepEqual(ast.sections, ['Phase two']);
  assert.deepEqual(
    ast.tasks.map((t) => [t.text, t.section, t.tags.join(','), t.fill, t.line]),
    [
      ['A (Alice, Bob 50%)', undefined, '', 'E6E6FA', 'FF0000'],
      ['B', 'Phase two', 'done', undefined, undefined],
      ['C', 'Phase two', 'active', undefined, undefined],
      ['Today', undefined, 'vert', undefined, undefined],
      ['', undefined, 'vert', undefined, undefined],
    ],
  );
  assert.ok(warnings.some((w) => w.includes('completion percentage')));
  assert.equal(parsePlantUmlGantt(gantt('hide resources names\n[A] on {Alice} requires 1 day')).ast.tasks[0]?.text, 'A');
});

test('what is not drawn is reported, never silent; links and includes are never followed', () => {
  const { warnings } = parsePlantUmlGantt(
    gantt(
      [
        '[A] requires 2 days and links to [[http://example.com]]',
        '[A] -> [B]',
        '[B] displays on same row as [A]',
        'note bottom',
        '  memo',
        'end note',
        '2020-07-07 is colored in salmon',
        '{Alice} is off on 2020-06-24',
        'hide footbox',
        '!include http://example.com/x.puml',
        '[C] starts at [Nowhere]\'s end',
        '[X] starts at [Y]\'s end',
        '[Y] starts at [X]\'s end',
        'something else',
      ].join('\n'),
    ),
  );
  for (const expected of ['Links', 'arrows are not drawn', 'same row', 'Notes', 'Coloured or named days', 'days off', 'display commands', '!include', '[Nowhere]', 'cycle: X', 'cycle: Y', 'Unsupported line ignored: something else']) {
    assert.ok(warnings.some((w) => w.includes(expected)), expected);
  }
});

test('renderDiagram: shapes, hostile names and colours never reach the XML raw (AGENTS rule 2)', () => {
  const { fragment, metadata } = renderDiagram(gantt('[<w:evil/>&"] requires 2 days and is colored in red\n[B"/><x>] requires 1 day'));
  assert.equal(metadata.diagramType, 'plantumlGantt');
  assert.ok(fragment.includes('&lt;w:evil/&gt;&amp;'));
  assert.ok(fragment.includes('val="FF0000"'));
  assert.ok(!fragment.includes('<w:evil') && !fragment.includes('<x>'));
});

test('never throws on malformed input, and caps hostile sizes and distances', () => {
  const many = parsePlantUmlGantt(gantt(Array.from({ length: 500 }, (_, i) => `[T${i}] requires 1 day`).join('\n')));
  assert.equal(many.ast.tasks.length, 400);
  // Every day closed: no open day is ever met, the task is left out instead of looping.
  const closed = parsePlantUmlGantt(gantt(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((d) => `${d} are closed`).join('\n') + '\n[A] requires 2 days'));
  assert.equal(closed.ast.tasks.length, 0);
  assert.ok(closed.warnings.some((w) => w.includes('never meets an open day')));
  // Far dates and huge durations are refused, not computed day by day.
  const far = parsePlantUmlGantt(gantt('Project starts 2020-01-01\n[A] starts 9999-01-01\n[B] requires 999999 days\n2020-01-01 to 9999-12-31 is closed'));
  assert.ok(far.warnings.some((w) => w.includes('hundred years')));
  assert.ok(far.warnings.some((w) => w.includes('Unsupported duration')));
  for (const src of ['', '[', '[A', '[A] requires', '[A] starts at [', 'then', '-- --', 'today is', '[A] -> [', '[]] requires 1 day']) {
    assert.doesNotThrow(() => renderDiagram(gantt(src)), src);
  }
});
