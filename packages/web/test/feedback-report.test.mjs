import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDiagramType } from '@md2nativedocx/core';
import { MAX_URL_LENGTH, diagramTypeCounts, feedbackBody, feedbackIssueUrl, feedbackTitle } from '../src/feedback-report.mjs';

const text = { commentPrompt: 'What did you expect?', notesCaution: 'The notes can quote your document.' };
/** @type {import('../src/feedback-report.mjs').FeedbackFacts} */
const facts = {
  verdict: 'bad',
  surface: 'site',
  format: 'docx',
  types: { sequence: 1, flowchart: 2 },
  kinds: { shapes: 2, smartart: 1, chart: 0, code: 0 },
  warnings: ['image not included (this page reads no file or URL): secret-plan.png'],
  ms: 1432,
  versions: { core: '0.10.0', commit: 'a598ac2', pandoc: '3.8.3' },
  environment: 'Mozilla/5.0 (Windows NT 10.0) | test',
};

/** The parameters of an issue URL. */
const paramsOf = (url) => new URL(url).searchParams;

test('the diagram types come from the core, by name, never from the diagram text', () => {
  const sources = ['flowchart LR\n  Secret-->Plan', 'sequenceDiagram\n  Alice->>Bob: password', 'graph TD\nA-->B', 'not a diagram at all'];
  assert.deepEqual(diagramTypeCounts(sources, detectDiagramType), { flowchart: 2, sequence: 1, unknown: 1 });
});

test('the title says the verdict, the format and the diagram types, most frequent first', () => {
  assert.equal(feedbackTitle(facts), 'Feedback 👎: Word, 3 diagrams (flowchart ×2, sequence)');
  assert.equal(feedbackTitle({ ...facts, verdict: 'good', format: 'odt', types: {} }), 'Feedback 👍: LibreOffice, no diagram');
  assert.equal(feedbackTitle({ ...facts, verdict: 'problem', error: 'boom' }), 'Feedback ⚠️: Word, conversion failed');
});

test('the body holds the facts and the notes, behind the caution, and the person\'s prompt in a comment', () => {
  const body = feedbackBody(facts, text);
  assert.match(body, /^<!-- What did you expect\? -->/);
  assert.match(body, /\| Where \| browser converter \|/);
  assert.match(body, /\| Diagrams \| flowchart ×2, sequence \|/);
  assert.match(body, /\| Became \| shapes ×2, smartart \|/);
  assert.match(body, /\| Duration \| 1\.4 s \|/);
  assert.match(body, /\| Versions \| core 0\.10\.0, commit a598ac2, Pandoc 3\.8\.3 \|/);
  // A pipe in the environment cannot break the table.
  assert.match(body, /\| Environment \| Mozilla\/5\.0 \(Windows NT 10\.0\) \\\| test \|/);
  assert.ok(body.indexOf('> The notes can quote your document.') < body.indexOf('secret-plan.png'));
});

test('nothing the person typed can close the comment or the notes block', () => {
  const body = feedbackBody({ ...facts, warnings: ['label ``` end', 'x'.repeat(1000)] }, { ...text, commentPrompt: 'a --> b' });
  assert.match(body, /^<!-- a —> b -->/);
  assert.equal(body.match(/```/g)?.length, 2); // the block's own fences only
  assert.ok(!body.includes('x'.repeat(301)));
});

test('the URL opens a new issue, labelled, with the title and body', () => {
  const params = paramsOf(feedbackIssueUrl(facts, text));
  assert.equal(params.get('labels'), 'feedback');
  assert.equal(params.get('title'), feedbackTitle(facts));
  assert.equal(params.get('body'), feedbackBody(facts, text));
  assert.ok(feedbackIssueUrl(facts, text).startsWith('https://github.com/nicolasbridelance/md2nativedocx/issues/new?'));
});

test('many notes are dropped from the last to keep the URL short enough for GitHub', () => {
  const warnings = Array.from({ length: 80 }, (_, i) => `note ${i} ${'é'.repeat(200)}`);
  const url = feedbackIssueUrl({ ...facts, warnings }, text);
  assert.ok(url.length <= MAX_URL_LENGTH);
  const body = paramsOf(url).get('body') ?? '';
  assert.match(body, /note 0 /);
  assert.ok(!body.includes('note 79 '));
  assert.match(body, /\(\d+ more not included\)/);
  assert.match(body, /\| Notes \| 80 \|/);
});

test('a failed conversion reports its error, behind the caution', () => {
  const body = feedbackBody({ ...facts, verdict: 'problem', types: {}, kinds: undefined, warnings: [], error: 'Pandoc could not read the Markdown' }, text);
  assert.match(body, /> The notes can quote your document\.\n\nError:\n```text\nPandoc could not read the Markdown\n```/);
  assert.doesNotMatch(body, /Became/);
});
