/**
 * Parser for PlantUML's `@startgantt` into the Gantt AST (`../gantt/types.ts`), drawn by the same translator as
 * Mermaid's `gantt`. PlantUML writes a schedule in sentences (`[Test] requires 10 days`, `[Test] starts at
 * [Design]'s end`), so this parser does what PlantUML's own solver does: it reads every sentence, then computes
 * each task's days. Line-oriented and forgiving: an unrecognized line or clause is a warning, never a throw.
 *
 * Days are whole days. A duration counts **open** days: a task that meets a closed day (`saturday are closed`,
 * `2020-07-14 is closed`, a `pauses on` of its own) goes on past it, and a task starts on the first open day.
 * `[X]'s end` is the boundary after X's last day, so `[B] starts at [A]'s end` puts B right after A and `[B] ends
 * at [A]'s start` makes B end the day before A starts. `N days after` counts calendar days, `N working days
 * after` open days. When a task has several constraints of one kind (`[M] happens at [A]'s end`, then at
 * `[B]'s end`), the latest wins. Constraints are resolved in passes, so a sentence may name a task declared
 * further down; a task still unresolved then is part of a cycle and is left out, with a warning.
 *
 * Supported: `Project starts` (`2020-07-01`, `2020/07/01`, `the 1st of july 2020`); tasks with `as` aliases,
 * `on {resource}` (names shown after the task, as PlantUML shows them, unless `hide resources names`),
 * `requires` / `lasts` (days, weeks, months, combined with `and`), `starts` / `ends` / `happens` (milestones) at
 * a date, `D+n`, `[X]'s start|end`, with `N (working) days after|before`, or `N days after start`;
 * `occurs from [A] to [B]`; `then`; `[A] -> [B]` (B starts at A's end); `is colored in fill/line`;
 * `is N% complete` (shown as the task's state: done at 100 %, in progress above 0); `is deleted`; `pauses on`;
 * `-- separators --` as sections; closed and open weekdays, dates and ranges; `today is` and `Separator just`
 * as vertical markers; `printscale` / `projectscale` as the axis interval; `title`.
 * Ignored with a warning: dependency arrows are not drawn (as in Mermaid's Gantt, positions carry them), notes,
 * coloured or named date ranges, `displays on same row as`, resources' days off, links (never emitted),
 * `<style>`, `skinparam`, the other display commands, the preprocessor; `!include` is never followed.
 *
 * Without any date, PlantUML numbers the days: the chart then starts on 1 January 2001 (a Monday, in a common
 * year) and the axis shows the day of the year, which is the day number. Capped (hostile input): 400 tasks,
 * 2,000 characters a line, a hundred years for any date, duration or offset; no shaded days past five years.
 */

import type { GanttChart, GanttTag, GanttTask, GanttTickInterval } from '../gantt/types.js';
import { MS_PER_DAY, WEEKDAY_NAMES } from '../gantt/date-utils.js';
import { parseHexColor } from '../../parser/css-style.js';

export interface PlantUmlGanttParseResult {
  ast: GanttChart;
  warnings: string[];
}

const MAX_TASKS = 400;
const MAX_LINE = 2000;
/** A hundred years, in days: bounds every date, duration, offset and day-counting loop. */
const MAX_DAYS = 36_600;
/** As Mermaid: no shading past five years. */
const MAX_SHADED_SPAN = 5 * 366;
/** The first day of an undated chart: a Monday, first day of a common year, so `%-j` numbers its days from 1. */
const UNDATED_ORIGIN = Date.UTC(2001, 0, 1) / MS_PER_DAY;

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, month: 30 };

/** A day: absolute (days since 1970-01-01) or `D+n` from the project's start, known only at the end. */
type DayRef = { abs: number } | { rel: number };

type Instant = { kind: 'day'; day: DayRef } | { kind: 'task'; name: string; edge: 'start' | 'end'; offset: number; working: boolean };

interface TaskDef {
  key: string;
  text: string;
  section?: string;
  /** In open days. */
  duration?: number;
  starts: Instant[];
  ends: Instant[];
  milestone: boolean;
  deleted: boolean;
  progress?: number;
  fill?: string;
  line?: string;
  resources: string[];
  pausedDays: DayRef[];
  pausedWeekdays: Set<number>;
}

/** A day of a written date (`2020-07-01`, `2020/7/1`, `the 1st of july 2020`), in days since 1970-01-01. */
function parseDate(text: string): number | undefined {
  const t = text.trim().replace(/^the\s+/i, '');
  let year: number;
  let month: number;
  let day: number;
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(t);
  if (m) {
    [year, month, day] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  } else if ((m = /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)\s+(\d{4})$/i.exec(t))) {
    [day, month, year] = [Number(m[1]), MONTHS.indexOf((m[2] ?? '').toLowerCase()), Number(m[3])];
    if (month < 0) return undefined;
  } else {
    return undefined;
  }
  const ms = Date.UTC(year, month, day);
  const date = new Date(ms);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return undefined;
  return ms / MS_PER_DAY;
}

/** `monday` or `mondays`, as a `getUTCDay()` number. */
function parseWeekday(text: string): number | undefined {
  const index = (WEEKDAY_NAMES as readonly string[]).indexOf(text.toLowerCase().replace(/s$/, ''));
  return index < 0 ? undefined : index;
}

/** A length (`10 days`, `1 week and 4 days`, `2 working days`) in days, and whether it counts open days only. */
function parseLength(text: string): { days: number; working: boolean } | undefined {
  let days = 0;
  let working = false;
  for (const part of text.trim().split(/\s+and\s+/i)) {
    const m = /^(\d{1,6})\s+(working\s+)?(day|week|month)s?$/i.exec(part.trim());
    if (!m) return undefined;
    days += Number(m[1]) * (UNIT_DAYS[(m[3] ?? '').toLowerCase()] ?? 1);
    if (m[2]) working = true;
  }
  return days <= MAX_DAYS ? { days, working } : undefined;
}

/** What follows `starts`, `ends`, `happens` or `today is`: a date, `D+n`, a task's edge with an offset. */
function parseInstant(text: string): Instant | undefined {
  const t = text
    .trim()
    .replace(/\s+with\s+[\w\s#]*\blink$/i, '')
    .replace(/^(?:on|at)\s+/i, '');
  let m = /^\[([^\]]+)\]'s\s+(start|end)$/i.exec(t);
  if (m) return { kind: 'task', name: m[1] ?? '', edge: (m[2] ?? '').toLowerCase() as 'start' | 'end', offset: 0, working: false };
  if ((m = /^(.+?)\s+(after|before)\s+\[([^\]]+)\]'s\s+(start|end)$/i.exec(t))) {
    const length = parseLength(m[1] ?? '');
    if (!length) return undefined;
    const sign = (m[2] ?? '').toLowerCase() === 'after' ? 1 : -1;
    return { kind: 'task', name: m[3] ?? '', edge: (m[4] ?? '').toLowerCase() as 'start' | 'end', offset: sign * length.days, working: length.working };
  }
  if ((m = /^(.+?)\s+after\s+start$/i.exec(t))) {
    const length = parseLength(m[1] ?? '');
    return length ? { kind: 'day', day: { rel: length.days } } : undefined;
  }
  if ((m = /^D\+(\d{1,6})$/i.exec(t))) {
    const rel = Number(m[1]);
    return rel <= MAX_DAYS ? { kind: 'day', day: { rel } } : undefined;
  }
  const abs = parseDate(t);
  return abs === undefined ? undefined : { kind: 'day', day: { abs } };
}

/**
 * `2020-07-07 is closed`, `2020-07-07 to 2020-07-17 are colored in salmon`: the days, and what is said of them.
 * The tail is found first and the days split by hand, so a long hostile line costs no nested backtracking.
 */
function parseDateLine(line: string): { from: number; to: number | undefined; what: string } | undefined {
  const tail = DATE_LINE_TAIL.exec(line);
  if (!tail) return undefined;
  const days = line.slice(0, tail.index).split(/\s+to\s+/i);
  const from = days.length <= 2 ? parseDate(days[0] ?? '') : undefined;
  if (from === undefined) return undefined;
  return { from, to: days.length === 2 ? parseDate(days[1] ?? '') : from, what: (tail[1] ?? '').toLowerCase() };
}

/** Clauses joined by `and`, a length's own `and` (`1 week and 4 days`) kept inside its clause. */
function splitClauses(text: string): string[] {
  const clauses: string[] = [];
  for (const part of text.split(/\s+and\s+/i)) {
    const previous = clauses.length - 1;
    if (previous >= 0 && /^\d+\s+(?:working\s+)?(?:day|week|month)s?\b/i.test(part)) clauses[previous] += ` and ${part}`;
    else clauses.push(part.trim());
  }
  return clauses;
}

const TASK_LINE = /^(then\s+)?\[([^\]]+)\](?:\s+as\s+\[([^\]]+)\])?((?:\s+on\s*(?:\{[^}]*\}\s*)+)?)\s*(.*)$/i;
const ARROW_LINE = /^\[([^\]]+)\]\s*-(?:\[[^\]]*\]-)?>\s*\[([^\]]+)\]$/;
const DATE_LINE_TAIL = /\s(?:is|are)\s+(closed?|open(?:ed)?|colou?red\s.*|named\s.*)$/i;
const SCALE_LINE = /^(?:printscale|projectscale|ganttscale)\s+(daily|weekly|monthly|quarterly|yearly)\b(.*)$/i;
const DISPLAY_LINE = /^(?:hide|show|header|footer|caption|language|label\s+on|weeks?\s+starts?|print\s+between|scale|mainframe)\b/i;

const SCALES: Record<string, { tick: GanttTickInterval; format?: string }> = {
  daily: { tick: { every: 1, unit: 'day' } },
  weekly: { tick: { every: 1, unit: 'week' } },
  monthly: { tick: { every: 1, unit: 'month' }, format: '%b %Y' },
  quarterly: { tick: { every: 3, unit: 'month' }, format: '%b %Y' },
  yearly: { tick: { every: 12, unit: 'month' }, format: '%Y' },
};

/** Parse `@startgantt` text into the Gantt AST. Never throws on malformed input. */
export function parsePlantUmlGantt(source: string): PlantUmlGanttParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };

  const tasks: TaskDef[] = [];
  const byKey = new Map<string, TaskDef>();
  const byText = new Map<string, TaskDef>();
  const sections: string[] = [];
  let section: string | undefined;
  let title: string | undefined;
  let projectStart: number | undefined;
  let scale: (typeof SCALES)[string] | undefined;
  let hideResourceNames = false;
  const closedWeekdays = new Set<number>();
  const closedRanges: Array<[DayRef, DayRef]> = [];
  const openRanges: Array<[DayRef, DayRef]> = [];
  const markers: Array<{ text: string; at: Instant }> = [];
  /** The task named by the last task line, for `then`. */
  let previous: TaskDef | undefined;

  const find = (name: string): TaskDef | undefined => byKey.get(name) ?? byText.get(name);
  const create = (name: string, alias: string | undefined): TaskDef | undefined => {
    const existing = alias === undefined ? find(name) : byKey.get(alias);
    if (existing) return existing;
    if (tasks.length >= MAX_TASKS) {
      warnOnce('tasks', `Diagram limited to ${MAX_TASKS} tasks; the rest were ignored.`);
      return undefined;
    }
    const task: TaskDef = {
      key: alias ?? name,
      text: name,
      ...(section !== undefined ? { section } : {}),
      starts: [],
      ends: [],
      milestone: false,
      deleted: false,
      resources: [],
      pausedDays: [],
      pausedWeekdays: new Set(),
    };
    tasks.push(task);
    byKey.set(task.key, task);
    if (!byText.has(name)) byText.set(name, task);
    return task;
  };

  const applyClause = (task: TaskDef, clause: string): void => {
    let m: RegExpExecArray | null;
    if ((m = /^(?:requires|lasts)\s+(.+)$/i.exec(clause))) {
      const length = parseLength(m[1] ?? '');
      if (length) task.duration = length.days;
      else warnings.push(`Unsupported duration ignored: ${clause}`);
    } else if ((m = /^(starts|ends|happens)\s+(.+)$/i.exec(clause))) {
      const instant = parseInstant(m[2] ?? '');
      const verb = (m[1] ?? '').toLowerCase();
      if (verb === 'happens') task.milestone = true;
      if (!instant) warnings.push(`Unsupported date ignored: ${clause}`);
      else (verb === 'ends' ? task.ends : task.starts).push(instant);
    } else if ((m = /^occurs\s+from\s+\[([^\]]+)\]\s+to\s+\[([^\]]+)\]$/i.exec(clause))) {
      task.starts.push({ kind: 'task', name: m[1] ?? '', edge: 'start', offset: 0, working: false });
      task.ends.push({ kind: 'task', name: m[2] ?? '', edge: 'end', offset: 0, working: false });
    } else if ((m = /^is\s+colou?red\s+in\s+([#\w]+)(?:\/([#\w]+))?$/i.exec(clause))) {
      const fill = parseHexColor(m[1] ?? '');
      const line = m[2] === undefined ? undefined : parseHexColor(m[2]);
      if (fill) task.fill = fill;
      if (line) task.line = line;
      if (!fill || line === null) warnOnce('colour', 'An unknown colour is ignored.');
    } else if ((m = /^is\s+(\d{1,3})\s*%\s+complete(?:d)?$/i.exec(clause))) {
      task.progress = Math.min(100, Number(m[1]));
      warnOnce('progress', 'A completion percentage is shown as the task\'s state: done at 100 %, in progress above 0.');
    } else if (/^is\s+deleted$/i.test(clause)) {
      task.deleted = true;
    } else if ((m = /^pauses\s+on\s+(.+)$/i.exec(clause))) {
      const weekday = parseWeekday(m[1] ?? '');
      const abs = parseDate(m[1] ?? '');
      if (weekday !== undefined) task.pausedWeekdays.add(weekday);
      else if (abs !== undefined) task.pausedDays.push({ abs });
      else warnings.push(`Unsupported date ignored: ${clause}`);
    } else if (/^displays\s+on\s+same\s+row\s+as\b/i.test(clause)) {
      warnOnce('same-row', 'Tasks sharing a row (`displays on same row as`) are drawn on rows of their own.');
    } else if (/^links\s+to\b/i.test(clause)) {
      warnOnce('links', 'Links (`links to`) are not kept: a diagram never carries a link.');
    } else if (clause.length > 0) {
      warnings.push(`Unsupported clause ignored: ${clause}`);
    }
  };

  let inBlockComment = false;
  let block: RegExp | undefined;
  for (const raw of source.split(/\r?\n/)) {
    if (raw.length > MAX_LINE) {
      warnOnce('long-line', `Lines longer than ${MAX_LINE} characters are ignored.`);
      continue;
    }
    const line = raw.trim();
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (block) {
      if (block.test(line)) block = undefined;
      continue;
    }
    if (line.length === 0 || line.startsWith("'") || /^@(?:start|end)(?:gantt|uml)\b/i.test(line)) continue;
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    let m: RegExpExecArray | null;
    let dateLine: ReturnType<typeof parseDateLine>;
    if ((m = TASK_LINE.exec(line)) && !ARROW_LINE.test(line)) {
      const [, then, name = '', alias, on = '', rest = ''] = m;
      const task = create(name.trim(), alias?.trim());
      if (!task) continue;
      if (then && previous && previous !== task) {
        task.starts.push({ kind: 'task', name: previous.key, edge: 'end', offset: 0, working: false });
      } else if (then && !previous) {
        warnings.push(`\`then\` with no task before it: ${line}`);
      }
      for (const r of on.matchAll(/\{([^}]*)\}/g)) {
        const resource = (r[1] ?? '').replace(/\s*:\s*/, ' ').trim();
        if (resource.length > 0 && !task.resources.includes(resource)) task.resources.push(resource);
      }
      for (const clause of splitClauses(rest)) applyClause(task, clause);
      previous = task;
    } else if ((m = ARROW_LINE.exec(line))) {
      const from = create((m[1] ?? '').trim(), undefined);
      const to = create((m[2] ?? '').trim(), undefined);
      if (from && to) to.starts.push({ kind: 'task', name: from.key, edge: 'end', offset: 0, working: false });
      warnOnce('arrows', 'Dependency arrows are not drawn: each task is placed after the one it depends on.');
      previous = to;
    } else if ((m = /^title\s+(.+)$/i.exec(line))) {
      title = m[1]?.trim();
    } else if ((m = /^project\s+starts?\s+(?:on\s+|at\s+)?(.+)$/i.exec(line))) {
      const day = parseDate(m[1] ?? '');
      if (day === undefined) warnings.push(`Unsupported date ignored: ${line}`);
      else projectStart = day;
    } else if ((m = /^--\s*(.*?)\s*--$/.exec(line))) {
      section = m[1] ?? '';
      if (!sections.includes(section)) sections.push(section);
    } else if ((m = /^([a-z]+)\s+(?:are|is)\s+(closed?|open(?:ed)?)$/i.exec(line)) && parseWeekday(m[1] ?? '') !== undefined) {
      const weekday = parseWeekday(m[1] ?? '') as number;
      if (/^close/i.test(m[2] ?? '')) closedWeekdays.add(weekday);
      else closedWeekdays.delete(weekday);
    } else if ((dateLine = parseDateLine(line))) {
      const { from, to, what } = dateLine;
      if (to === undefined) warnings.push(`Unsupported date ignored: ${line}`);
      else if (what.startsWith('close')) closedRanges.push([{ abs: from }, { abs: to }]);
      else if (what.startsWith('open')) openRanges.push([{ abs: from }, { abs: to }]);
      else warnOnce('day-style', 'Coloured or named days are not drawn.');
    } else if ((m = /^today\s+is\s+(.+)$/i.exec(line))) {
      const [when = '', ...rest] = splitClauses(m[1] ?? '');
      const at = /^colou?red\b/i.test(when) ? undefined : parseInstant(when);
      if (at) markers.push({ text: 'Today', at });
      else warnOnce('today', 'Today\'s colour is not drawn; `today is` needs a date (the document must not depend on the day it is made).');
      if (rest.some((c) => /colou?red/i.test(c))) warnOnce('day-style', 'Coloured or named days are not drawn.');
    } else if ((m = /^separator\s+just\s+(.+)$/i.exec(line))) {
      const at = parseInstant(m[1] ?? '');
      if (at) markers.push({ text: '', at });
      else warnings.push(`Unsupported date ignored: ${line}`);
    } else if ((m = SCALE_LINE.exec(line))) {
      scale = SCALES[(m[1] ?? '').toLowerCase()];
      if ((m[2] ?? '').trim().length > 0) warnOnce('scale-options', 'The scale\'s `zoom` and week numbering options are not kept.');
    } else if (/^hide\s+resources?\s+names$/i.test(line)) {
      hideResourceNames = true;
    } else if (/^\{[^}]+\}\s+is\s+off\b/i.test(line)) {
      warnOnce('resource-off', 'Resources\' days off do not move the tasks.');
    } else if (/^note\s+(?:top|bottom|left|right)\b/i.test(line)) {
      block = /^end\s*note$/i;
      warnOnce('notes', 'Notes are not drawn.');
    } else if (/^legend\b/i.test(line)) {
      block = /^end\s*legend$/i;
      warnOnce('display', 'Headers, footers, captions, legends and the other display commands are not drawn.');
    } else if (/^<style>/i.test(line)) {
      if (!/<\/style>\s*$/i.test(line)) block = /<\/style>\s*$/i;
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
    } else if (DISPLAY_LINE.test(line)) {
      warnOnce('display', 'Headers, footers, captions, legends and the other display commands are not drawn.');
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (line.startsWith('!')) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!theme`, `!define`, variables...) are ignored.');
    } else {
      warnings.push(`Unsupported line ignored: ${line}`);
    }
  }
  if (block) warnings.push('A multi-line block (`note`, `legend`, `<style>`) was never closed; the rest was ignored.');

  // Every written date is known now: the chart starts on the project's start, else on the earliest date.
  const absolutes: number[] = [];
  const collect = (ref: DayRef): void => {
    if ('abs' in ref) absolutes.push(ref.abs);
  };
  for (const t of tasks) for (const i of [...t.starts, ...t.ends]) if (i.kind === 'day') collect(i.day);
  for (const r of [...closedRanges, ...openRanges]) collect(r[0]);
  const dated = projectStart !== undefined || absolutes.length > 0;
  const origin = projectStart ?? (absolutes.length > 0 ? Math.min(...absolutes) : UNDATED_ORIGIN);
  const dayOf = (ref: DayRef): number => ('abs' in ref ? ref.abs : origin + ref.rel);
  const tooFar = (day: number): boolean => Math.abs(day - origin) > MAX_DAYS;

  const closedDays = new Set<number>();
  const openDays = new Set<number>();
  for (const [ranges, into] of [
    [closedRanges, closedDays],
    [openRanges, openDays],
  ] as const) {
    for (const [a, b] of ranges) {
      const [from, to] = [dayOf(a), dayOf(b)];
      if (tooFar(from) || tooFar(to) || to - from > MAX_DAYS) continue;
      for (let d = from; d <= to; d += 1) into.add(d);
    }
  }
  const weekdayOf = (day: number): number => new Date(day * MS_PER_DAY).getUTCDay();
  const calendarClosed = (day: number): boolean => !openDays.has(day) && (closedDays.has(day) || closedWeekdays.has(weekdayOf(day)));
  const pausedSets = new Map<TaskDef, Set<number>>(tasks.map((t) => [t, new Set(t.pausedDays.map(dayOf))]));
  const closedFor = (task: TaskDef | undefined, day: number): boolean =>
    calendarClosed(day) || (task !== undefined && (task.pausedWeekdays.has(weekdayOf(day)) || (pausedSets.get(task)?.has(day) ?? false)));
  let neverOpen = false;
  /** The first open day from `day` on, or `undefined` past a hundred years of closed days. */
  const snap = (task: TaskDef | undefined, day: number): number | undefined => {
    for (let d = day, n = 0; n <= MAX_DAYS; d += 1, n += 1) if (!closedFor(task, d)) return d;
    neverOpen = true;
    return undefined;
  };
  /** `count` open days on from `day` (backwards when `step` is -1): the day after the last one counted. */
  const walkOpen = (task: TaskDef | undefined, day: number, count: number, step: 1 | -1): number | undefined => {
    let d = day;
    for (let counted = 0, n = 0; counted < count; n += 1) {
      if (n > MAX_DAYS) {
        neverOpen = true;
        return undefined;
      }
      if (step === -1) d -= 1;
      if (!closedFor(task, d)) counted += 1;
      if (step === 1) d += 1;
    }
    return d;
  };

  const spans = new Map<TaskDef, { s: number; e: number }>();
  const unknown = new Set<string>();
  /** An instant's day; `undefined` while the task it names is not placed yet, `null` when it never will be. */
  const instantDay = (i: Instant): number | undefined | null => {
    if (i.kind === 'day') return dayOf(i.day);
    const target = find(i.name);
    if (!target) {
      unknown.add(i.name);
      return null;
    }
    const span = spans.get(target);
    if (!span) return undefined;
    const base = i.edge === 'start' ? span.s : span.e;
    if (!i.working || i.offset === 0) return base + i.offset;
    return walkOpen(undefined, base, Math.abs(i.offset), i.offset > 0 ? 1 : -1) ?? null;
  };
  /** The latest of `instants`. For an end, a written day (`ends 2020-07-15`, `ends D+14`) is the task's last
   * day, so its end is the boundary after it; a task's edge already is a boundary. */
  const latest = (instants: Instant[], isEnd: boolean): number | undefined | null => {
    let day: number | undefined | null = null;
    for (const instant of instants) {
      let d = instantDay(instant);
      if (d === undefined) return undefined;
      if (d !== null && isEnd && instant.kind === 'day') d += 1;
      if (d !== null) day = day === null ? d : Math.max(day, d);
    }
    return day;
  };
  const place = (task: TaskDef): { s: number; e: number } | undefined | null => {
    const start = latest(task.starts, false);
    const end = latest(task.ends, true);
    if (start === undefined || end === undefined) return undefined;
    if (task.milestone) {
      const day = start ?? end ?? origin;
      return { s: day, e: day };
    }
    const length = task.duration ?? 1;
    if (start !== null) {
      const s = snap(task, start);
      if (s === undefined) return null;
      if (end !== null) return { s, e: Math.max(s, end) };
      const e = walkOpen(task, s, length, 1);
      return e === undefined ? null : { s, e };
    }
    if (end !== null) {
      const s = walkOpen(task, end, length, -1);
      return s === undefined ? null : { s, e: end };
    }
    const s = snap(task, origin);
    if (s === undefined) return null;
    const e = walkOpen(task, s, length, 1);
    return e === undefined ? null : { s, e };
  };
  const pending = new Set(tasks);
  for (let progress = true; progress && pending.size > 0; ) {
    progress = false;
    for (const task of pending) {
      const span = place(task);
      if (span === undefined) continue;
      pending.delete(task);
      progress = true;
      if (span !== null && !tooFar(span.s) && !tooFar(span.e)) spans.set(task, span);
      else if (span !== null) warnings.push(`Task more than a hundred years away from the start, left out: ${task.text}`);
    }
  }
  for (const name of unknown) warnings.push(`Unknown task \`[${name}]\`: the constraint naming it is ignored.`);
  for (const task of pending) warnings.push(`Task left out: its constraints form a cycle: ${task.text}`);
  if (neverOpen) warnings.push('A task never meets an open day within a hundred years: it is left out.');

  const date = (day: number): Date => new Date(day * MS_PER_DAY);
  const ganttTasks: GanttTask[] = [];
  for (const task of tasks) {
    const span = spans.get(task);
    if (!span || task.deleted) continue;
    const tags: GanttTag[] = [];
    if (task.milestone) tags.push('milestone');
    if (task.progress !== undefined && task.progress >= 100) tags.push('done');
    else if (task.progress !== undefined && task.progress > 0) tags.push('active');
    const resources = !hideResourceNames && task.resources.length > 0 ? ` (${task.resources.join(', ')})` : '';
    ganttTasks.push({
      id: task.key,
      text: task.text + resources,
      ...(task.section !== undefined ? { section: task.section } : {}),
      start: date(span.s),
      // A milestone is drawn on its day, as PlantUML draws it: the middle of that day.
      end: date(task.milestone ? span.e + 1 : span.e),
      tags,
      ...(task.fill !== undefined ? { fill: task.fill } : {}),
      ...(task.line !== undefined ? { line: task.line } : {}),
    });
  }
  for (const marker of markers) {
    const day = instantDay(marker.at);
    if (typeof day !== 'number' || tooFar(day)) {
      warnings.push(`Marker left out: its date cannot be computed${marker.text ? ` (${marker.text})` : ''}.`);
      continue;
    }
    ganttTasks.push({ id: `marker-${ganttTasks.length}`, text: marker.text, start: date(day), end: date(day), tags: ['vert'] });
  }

  // Closed days are shaded within the chart's span, as PlantUML greys them; nothing else is.
  const shadedDays: Date[] = [];
  const placed = [...spans.values()];
  if (placed.length > 0) {
    const first = Math.min(...placed.map((p) => p.s));
    const last = Math.max(...placed.map((p) => p.e + 1));
    if (last - first <= MAX_SHADED_SPAN) for (let d = first; d < last; d += 1) if (calendarClosed(d)) shadedDays.push(date(d));
  }

  const ast: GanttChart = {
    ...(title !== undefined ? { title } : {}),
    sections,
    tasks: ganttTasks,
    shadedDays,
    ...(scale ? { tickInterval: scale.tick } : {}),
    ...(!dated ? { axisFormat: '%-j' } : scale?.format !== undefined ? { axisFormat: scale.format } : {}),
  };
  return { ast, warnings };
}
