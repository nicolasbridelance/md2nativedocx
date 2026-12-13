/**
 * The smallest edit that brings a change made in Word into the author's own Markdown (ADR 0015).
 *
 * Three texts: `source`, what the author wrote; `base`, the same text once converted and read back; `theirs`,
 * what the edited document reads as. `base` → `theirs` holds the person's edits and nothing else; `base` and
 * `source` say the same thing in two spellings (line wrapping, `*` or `_`, `[@key]` or "(Smith 2020)"). Each edit
 * is put where its neighbours are in `source`, so everything around it keeps the author's spelling. An edit that
 * touches a spot where the two spellings differ by more than typography is not made: it is returned as a conflict.
 */

/** Edits beyond which two texts are not compared word by word: the cost grows with the square of it. */
const MAX_EDITS = 3000;

/** What Word gives back as text: a block holding it is never replaced whole by Word's version. */
export const RICH = /!\[|\[[^\]\n]*@|(?:^|[\s(])@[\w{]|\$|<[A-Za-z!/]|\{[#.=%]|\]\[|`{3}|~{3}|\\[A-Za-z]{2,}|:::|\^\[/;

/**
 * @typedef {{ aStart: number, aEnd: number, bStart: number, bEnd: number }} Hunk
 */

/**
 * What differs between two lists, in order (Myers' shortest edit script), or null when they differ by more than
 * {@link MAX_EDITS} insertions and deletions.
 * @param {readonly string[]} a @param {readonly string[]} b @returns {Hunk[] | null}
 */
export function diff(a, b) {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - head - tail;
  const m = b.length - head - tail;
  if (n === 0 && m === 0) return [];
  if (n === 0 || m === 0) return [{ aStart: head, aEnd: head + n, bStart: head, bEnd: head + m }];

  const max = Math.min(n + m, MAX_EDITS);
  const offset = max + 1;
  const furthest = new Int32Array(2 * max + 3);
  /** @type {Int32Array[]} The state before each round, its used part only (diagonals -d-1 to d+1). */
  const trace = [];
  let found = -1;
  for (let d = 0; d <= max && found < 0; d++) {
    trace.push(furthest.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && furthest[offset + k - 1] < furthest[offset + k + 1]) ? furthest[offset + k + 1] : furthest[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[head + x] === b[head + y]) {
        x++;
        y++;
      }
      furthest[offset + k] = x;
      if (x >= n && y >= m) {
        found = d;
        break;
      }
    }
  }
  if (found < 0) return null;

  /** @type {Hunk[]} */
  const hunks = [];
  let x = n;
  let y = m;
  for (let d = found; d > 0; d--) {
    const before = trace[d];
    const at = (/** @type {number} */ k) => before[k + d + 1];
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const prevK = down ? k + 1 : k - 1;
    const prevX = at(prevK);
    const prevY = prevX - prevK;
    const step = { aStart: head + prevX, aEnd: head + (down ? prevX : prevX + 1), bStart: head + prevY, bEnd: head + (down ? prevY + 1 : prevY) };
    const next = hunks[0];
    if (next && next.aStart === step.aEnd && next.bStart === step.bEnd) {
      next.aStart = step.aStart;
      next.bStart = step.bStart;
    } else {
      hunks.unshift(step);
    }
    x = prevX;
    y = prevY;
  }
  return hunks;
}

/**
 * For each item of `a`, the index of the same item in `b`, or -1. Null when they are too different.
 * @param {readonly string[]} a @param {readonly string[]} b @returns {Int32Array | null}
 */
export function matches(a, b) {
  const hunks = diff(a, b);
  if (!hunks) return null;
  const to = new Int32Array(a.length).fill(-1);
  let x = 0;
  let y = 0;
  for (const h of [...hunks, { aStart: a.length, aEnd: a.length, bStart: b.length, bEnd: b.length }]) {
    while (x < h.aStart) to[x++] = y++;
    x = h.aEnd;
    y = h.bEnd;
  }
  return to;
}

/** Words, runs of white space, footnote marks, rules (`---`), and every other character by itself. */
const TOKEN = /\[\^[^\]\s]+\]|[\p{L}\p{M}\p{N}]+|\s+|-{3,}|[\s\S]/gu;

/** @param {string} text @returns {string[]} */
export const tokens = (text) => text.match(TOKEN) ?? [];

/** A token as the two spellings share it: any white space, straight quotes. @param {string} token */
function spelling(token) {
  if (/^\s/.test(token)) return ' ';
  if (/^-{3,}$/.test(token)) return '---';
  if (token === '’' || token === '‘') return "'";
  if (token === '“' || token === '”') return '"';
  return token;
}

/** Tokens that may differ between the two spellings without meaning anything else: emphasis, escapes, typography. */
const TYPOGRAPHY = /^(?:\s+|[*_\\'"‘’“”.…–—-])$/u;

/**
 * @typedef {{ base: string, theirs: string }} Conflict What the text said where the edit was made, and what it says now.
 */

/**
 * `source` with the edits that lead from `base` to `theirs`.
 * @param {string} source @param {string} base @param {string} theirs
 * @returns {{ text: string, applied: number, conflicts: Conflict[] }}
 */
export function mergeText(source, base, theirs) {
  if (base === theirs) return { text: source, applied: 0, conflicts: [] };
  if (source === base) return { text: theirs, applied: 1, conflicts: [] };
  const s = tokens(source);
  const b = tokens(base);
  const t = tokens(theirs);
  const edits = diff(b, t);
  const inSource = matches(b.map(spelling), s.map(spelling));
  if (!edits || !inSource) return { text: source, applied: 0, conflicts: [{ base, theirs }] };

  /** @type {Conflict[]} */
  const conflicts = [];
  let applied = 0;
  let out = '';
  let at = 0;
  for (const { aStart, aEnd, bStart, bEnd } of edits) {
    const now = t.slice(bStart, bEnd).join('');
    const conflict = () => {
      // With a word on each side, so that the message can be found in the text.
      conflicts.push({ base: b.slice(Math.max(0, aStart - 4), aEnd + 4).join('').trim(), theirs: t.slice(Math.max(0, bStart - 4), bEnd + 4).join('').trim() });
    };
    // Where the edit's neighbours are in the source. Emphasis spelled otherwise there (`_` for `*`) gives no place:
    // the neighbour beyond it does.
    let before = aStart - 1;
    while (before >= 0 && inSource[before] < 0 && TYPOGRAPHY.test(b[before])) before--;
    let after = aEnd;
    while (after < b.length && inSource[after] < 0 && TYPOGRAPHY.test(b[after])) after++;
    const left = before < 0 ? -1 : inSource[before];
    const right = after === b.length ? s.length : inSource[after];
    if ((before >= 0 && left < 0) || right < 0) {
      conflict();
      continue;
    }
    const nextToLeft = before === aStart - 1;
    const nextToRight = after === aEnd;
    const kept = new Set();
    let whole = true;
    for (let i = aStart; i < aEnd; i++) {
      if (inSource[i] >= 0) kept.add(inSource[i]);
      else if (!TYPOGRAPHY.test(b[i])) whole = false;
    }
    for (let i = left + 1; i < right; i++) if (!kept.has(i) && !TYPOGRAPHY.test(s[i])) whole = false;
    let from = left + 1;
    let to = right;
    if (aStart === aEnd) {
      // Nothing replaced: next to the neighbour that is spelled the same, the new text on its own side of any
      // typography the source has there (`**`).
      if (nextToLeft && (/^\s/.test(now) || right === s.length || !nextToRight)) to = from;
      else if (nextToRight) from = to;
      else whole = false;
    } else if (kept.size === aEnd - aStart) {
      from = Math.min(...kept);
      to = Math.max(...kept) + 1;
    } else if (!nextToLeft || !nextToRight) whole = false;
    if (!whole || from < at) {
      conflict();
      continue;
    }
    out += s.slice(at, from).join('') + now;
    at = to;
    applied++;
  }
  return { text: out + s.slice(at).join(''), applied, conflicts };
}

/**
 * How much two texts share, from 0 to 1, by their words.
 * @param {string} a @param {string} b
 */
export function similarity(a, b) {
  const words = (/** @type {string} */ text) => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const wa = words(a);
  const wb = words(b);
  if (wa.length + wb.length === 0) return a === b ? 1 : 0;
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const w of wa) counts.set(w, (counts.get(w) ?? 0) + 1);
  let shared = 0;
  for (const w of wb) {
    const left = counts.get(w) ?? 0;
    if (left > 0) {
      shared++;
      counts.set(w, left - 1);
    }
  }
  return (2 * shared) / (wa.length + wb.length);
}

/** Below this, two blocks are not the same one rewritten. */
const SAME_BLOCK = 0.4;

/**
 * Pairs two lists of texts in order: equal ones, then, between them, those that say nearly the same.
 * @param {readonly string[]} a @param {readonly string[]} b
 * @returns {Int32Array} For each text of `b`, its counterpart in `a`, or -1.
 */
export function pairTexts(a, b) {
  const pairs = new Int32Array(b.length).fill(-1);
  const hunks = diff(a, b) ?? [{ aStart: 0, aEnd: a.length, bStart: 0, bEnd: b.length }];
  let x = 0;
  let y = 0;
  for (const h of [...hunks, { aStart: a.length, aEnd: a.length, bStart: b.length, bEnd: b.length }]) {
    while (y < h.bStart) pairs[y++] = x++;
    const n = h.aEnd - h.aStart;
    const m = h.bEnd - h.bStart;
    // The pairing in order that shares the most words; not looked for in a hunk so large that it means nothing.
    if (n > 0 && m > 0 && n * m <= 40_000) {
      const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
      const score = Array.from({ length: n }, (_, i) => Float64Array.from({ length: m }, (_, j) => similarity(a[h.aStart + i], b[h.bStart + j])));
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          const together = score[i][j] >= SAME_BLOCK ? score[i][j] + best[i + 1][j + 1] : -1;
          best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], together);
        }
      }
      for (let i = 0, j = 0; i < n && j < m; ) {
        if (score[i][j] >= SAME_BLOCK && best[i][j] === score[i][j] + best[i + 1][j + 1]) pairs[h.bStart + j++] = h.aStart + i++;
        else if (best[i][j] === best[i + 1][j]) i++;
        else j++;
      }
    }
    x = h.aEnd;
    y = h.bEnd;
  }
  return pairs;
}

/**
 * {@link pairTexts}, then, between two paired ones, those left when there are as many on each side: changed beyond
 * recognition, not replaced.
 * @param {readonly string[]} a @param {readonly string[]} b
 */
export function pairInPlace(a, b) {
  const pairs = pairTexts(a, b);
  for (let start = 0; start < pairs.length; ) {
    if (pairs[start] >= 0) {
      start++;
      continue;
    }
    let end = start;
    while (end < pairs.length && pairs[end] < 0) end++;
    const first = start === 0 ? 0 : pairs[start - 1] + 1;
    const last = end < pairs.length ? pairs[end] : a.length;
    if (last - first === end - start) for (let k = start; k < end; k++) pairs[k] = first + k - start;
    start = end;
  }
  return pairs;
}

/**
 * The texts found unchanged in both lists: in their order first, then wherever they were moved to.
 * @param {readonly string[]} a @param {readonly string[]} b
 * @returns {number[]} For each text of `b`, its counterpart in `a`, or -1.
 */
export function pairOneToOne(a, b) {
  const pairs = b.map(() => -1);
  matches(a, b)?.forEach((j, i) => j >= 0 && (pairs[j] = i));
  b.forEach((text, j) => {
    if (pairs[j] < 0) pairs[j] = a.findIndex((t, i) => t === text && !pairs.includes(i));
  });
  return pairs;
}
