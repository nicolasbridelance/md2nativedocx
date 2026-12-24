/**
 * Feedback without tracking (maintainer's decision, 2026-12-05): the page sends nothing anywhere. Under a
 * conversion, 👍, 👎 and "Report a problem" open a GitHub issue prefilled with what this module writes, in a
 * new tab; the person reads it there, edits it, and sends it or not.
 *
 * What goes in, and only this: the verdict, where the conversion ran, the format, how many diagrams of each
 * type (`detectDiagramType`'s fixed names, never a word of the diagram), what they became, the notes the
 * conversion gave, its duration, the build's versions and the browser's or Word's description. Never the
 * document. The notes can quote it (an image path, a label the core could not read): the issue says so
 * above them, so the person checks before sending.
 *
 * Shared by the site (main.mjs) and the Word add-in's pane (packages/word-addin/src/pane.mjs).
 */

const NEW_ISSUE = 'https://github.com/nicolasbridelance/md2nativedocx/issues/new';

/**
 * GitHub answers "414 URI Too Long" a little above 8 KB; the notes are cut, from the last, to stay well
 * under it.
 */
export const MAX_URL_LENGTH = 7000;
/** Each note is cut to this many characters: the start says what it is about. */
const MAX_NOTE_LENGTH = 300;

/** @typedef {'good' | 'bad' | 'problem'} Verdict */

/**
 * @typedef {object} FeedbackFacts
 * @property {Verdict} verdict
 * @property {'site' | 'word-addin'} surface Where the conversion ran.
 * @property {string} [action] What was done there, when the surface has several ("paste", "open").
 * @property {'docx' | 'pptx' | 'odt' | 'drawio' | 'md'} format The document written: `md` for the add-in's way back (Word to Markdown).
 * @property {Record<string, number>} types Diagram blocks per `detectDiagramType` type.
 * @property {Record<string, number>} [kinds] For a `.docx`: what the diagrams became (engine.mjs `kinds`).
 * @property {string[]} warnings The conversion's notes, as shown to the person.
 * @property {string} [error] The failure's message, when the conversion failed.
 * @property {number} [ms] How long the conversion took.
 * @property {{ core: string, commit: string, pandoc: string }} versions
 * @property {string} environment The browser's user agent, or Word's platform and version.
 */

/**
 * The texts of the issue that the person reads in their own language: the rest is data, in English, for
 * the maintainer.
 * @typedef {object} FeedbackText
 * @property {string} commentPrompt Where the person writes what happened, in an HTML comment of the body.
 * @property {string} notesCaution Above the notes: they may quote the document.
 */

const VERDICT = { good: { emoji: '👍', label: 'works' }, bad: { emoji: '👎', label: 'not right' }, problem: { emoji: '⚠️', label: 'problem' } };
const FORMAT = { docx: 'Word', pptx: 'PowerPoint', odt: 'LibreOffice', drawio: 'draw.io', md: 'Markdown' };
const SURFACE = { site: 'browser converter', 'word-addin': 'Word add-in' };

/** `flowchart ×2, sequence` from `{ flowchart: 2, sequence: 1 }`, most frequent first. */
function counts(record) {
  return Object.entries(record)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n]) => (n > 1 ? `${name} ×${n}` : name))
    .join(', ');
}

/** A table cell: one line, no pipe to break the table. */
function cell(text) {
  return String(text).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
}

/** A note inside a fenced block: cut, and with no backtick fence that could close it. */
function note(text) {
  const one = String(text).replace(/`{3,}/g, "'''");
  return one.length > MAX_NOTE_LENGTH ? `${one.slice(0, MAX_NOTE_LENGTH)}…` : one;
}

/**
 * The issue's title.
 * @param {FeedbackFacts} facts
 */
export function feedbackTitle(facts) {
  const total = Object.values(facts.types).reduce((a, b) => a + b, 0);
  const types = counts(facts.types);
  const what = facts.error !== undefined ? 'conversion failed' : total === 0 ? 'no diagram' : `${total} diagram${total > 1 ? 's' : ''} (${types})`;
  return `Feedback ${VERDICT[facts.verdict].emoji}: ${FORMAT[facts.format]}, ${what}`;
}

/**
 * The issue's body, with the first `keptNotes` notes.
 * @param {FeedbackFacts} facts
 * @param {FeedbackText} text
 * @param {number} [keptNotes]
 */
export function feedbackBody(facts, text, keptNotes = facts.warnings.length) {
  const where = facts.action ? `${SURFACE[facts.surface]} (${facts.action})` : SURFACE[facts.surface];
  const rows = [
    ['Verdict', `${VERDICT[facts.verdict].emoji} ${VERDICT[facts.verdict].label}`],
    ['Where', where],
    ['Format', `${FORMAT[facts.format]} (.${facts.format})`],
    ['Diagrams', counts(facts.types) || 'none'],
  ];
  if (facts.kinds && counts(facts.kinds)) rows.push(['Became', counts(facts.kinds)]);
  rows.push(['Notes', String(facts.warnings.length)]);
  if (facts.ms !== undefined) rows.push(['Duration', `${(facts.ms / 1000).toFixed(1)} s`]);
  rows.push(['Versions', `core ${facts.versions.core}, commit ${facts.versions.commit}, Pandoc ${facts.versions.pandoc}`]);
  rows.push(['Environment', facts.environment]);

  const lines = [`<!-- ${text.commentPrompt.replace(/--/g, '—')} -->`, '', '', '', '| | |', '|---|---|', ...rows.map(([k, v]) => `| ${k} | ${cell(v)} |`)];
  const notes = facts.warnings.slice(0, keptNotes);
  if (facts.error !== undefined || notes.length > 0) lines.push('', `> ${text.notesCaution}`);
  if (facts.error !== undefined) lines.push('', 'Error:', '```text', note(facts.error), '```');
  if (notes.length > 0) {
    lines.push('', 'Notes:', '```text', ...notes.map((w) => `- ${note(w)}`));
    if (notes.length < facts.warnings.length) lines.push(`(${facts.warnings.length - notes.length} more not included)`);
    lines.push('```');
  }
  return lines.join('\n');
}

/**
 * The address that opens the prefilled issue on GitHub, under `MAX_URL_LENGTH` (notes dropped from the
 * last when needed).
 * @param {FeedbackFacts} facts
 * @param {FeedbackText} text
 */
export function feedbackIssueUrl(facts, text) {
  const title = feedbackTitle(facts);
  for (let kept = facts.warnings.length; ; kept--) {
    const query = new URLSearchParams({ title, body: feedbackBody(facts, text, kept), labels: 'feedback' });
    const url = `${NEW_ISSUE}?${query}`;
    if (url.length <= MAX_URL_LENGTH || kept === 0) return url;
  }
}

/**
 * Diagram blocks per type, from their sources.
 * @param {string[]} sources
 * @param {(source: string) => { type: string }} detect `detectDiagramType` of the core.
 * @returns {Record<string, number>}
 */
export function diagramTypeCounts(sources, detect) {
  /** @type {Record<string, number>} */
  const result = {};
  for (const source of sources) {
    const { type } = detect(source);
    result[type] = (result[type] ?? 0) + 1;
  }
  return result;
}
