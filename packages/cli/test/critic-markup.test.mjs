import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { markCriticMarkup } from '../src/criticMarkup.mjs';
import { convert } from '../src/convert.mjs';

const mark = (k) => String.fromCodePoint(0xfff80 + k);

test('the delimiters of each complete construct become private-use marks', () => {
  assert.equal(markCriticMarkup('a {++ b ++} c'), `a ${mark(0)} b ${mark(1)} c`);
  assert.equal(markCriticMarkup('{--x--}'), `${mark(2)}x${mark(3)}`);
  assert.equal(markCriticMarkup('{~~ a ~> b ~~}'), `${mark(4)} a ${mark(5)} b ${mark(6)}`);
  assert.equal(markCriticMarkup('{== t ==}{>> c <<}'), `${mark(9)} t ${mark(10)}${mark(7)} c ${mark(8)}`);
  // Over a line break, not over a blank line.
  assert.equal(markCriticMarkup('{++ a\nb ++}'), `${mark(0)} a\nb ${mark(1)}`);
  assert.equal(markCriticMarkup('{++ a\n\nb ++}'), '{++ a\n\nb ++}');
});

test('a change inside a commented passage or another change is marked too', () => {
  assert.equal(markCriticMarkup('{== a {++ b ++} ==}{>> c <<}'), `${mark(9)} a ${mark(0)} b ${mark(1)} ${mark(10)}${mark(7)} c ${mark(8)}`);
  assert.equal(markCriticMarkup('{-- a {>> c <<} --} {++ d ++}'), `${mark(2)} a ${mark(7)} c ${mark(8)} ${mark(3)} ${mark(0)} d ${mark(1)}`);
});

test('unclosed constructs, fenced code, and text already holding a mark are left alone', () => {
  for (const text of [
    'no markup',
    '{++ never closed',
    'a ~> alone, {>> unclosed',
    '```mermaid\nA{-- x --} --> B\n```\n',
    `${mark(0)} {++ x ++}`,
  ]) {
    assert.equal(markCriticMarkup(text), text);
  }
  const text = '```\n{++ x ++}\n```\n\n{++ y ++}\r\n';
  assert.equal(markCriticMarkup(text), `\`\`\`\n{++ x ++}\n\`\`\`\n\n${mark(0)} y ${mark(1)}\r\n`);
});

const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;
const SAMPLE = [
  '---',
  'author: Ana < B & Co',
  'revision-date: 2026-12-08',
  '---',
  '',
  'Un {++ ajout ++} et {-- un retrait --}, {~~ avant ~> après ~~}.',
  'Puis {== ce passage ==}{>> À revoir si a < b & c <<}, {>> seul <<} et {== jaune ==}.',
  'Code `{++ x ++}`, {++ **gras** ++} et **{++ coupé** ++}.',
  '',
].join('\n');

test('.docx: Word revisions and comments, author and date from the metadata, code untouched', { skip: !hasPandoc && 'pandoc not on PATH' }, async () => {
  const zip = new AdmZip((await convert(SAMPLE)).document);
  const xml = zip.readAsText('word/document.xml');
  const comments = zip.readAsText('word/comments.xml');
  assert.match(xml, /<w:ins [^>]*w:author="Ana &lt; B &amp; Co" w:date="2026-12-08T00:00:00Z"><w:r><w:t[^>]*>ajout</);
  assert.match(xml, /<w:del [^>]*><w:r><w:delText[^>]*>un retrait<\/w:delText>/);
  assert.match(xml, /<w:delText[^>]*>avant<\/w:delText><\/w:r><\/w:del><w:ins [^>]*><w:r><w:t[^>]*>après</);
  assert.match(xml, /<w:commentRangeStart w:id="1" \/><w:r><w:t[^>]*>ce passage<\/w:t><\/w:r><w:commentRangeEnd w:id="1" \/>/);
  assert.match(comments, /À revoir si a &lt; b &amp; c/);
  assert.match(comments, />seul</);
  assert.match(xml, /<w:highlight w:val="yellow" \/><\/w:rPr><w:t[^>]*>jaune</);
  assert.match(xml, />\{\+\+ x \+\+\}</, 'inline code keeps its delimiters');
  assert.match(xml, /<w:ins [^>]*><w:r><w:rPr>(?:<w:bCs \/><w:b \/>|<w:b \/><w:bCs \/>)<\/w:rPr><w:t[^>]*>gras</, 'formatting inside a revision is kept (Pandoc 3.14 writes w:b first, 3.1.3 w:bCs)');
  assert.match(xml, />\{\+\+ coupé</, 'a construct cut by bold keeps its delimiters as text');
  assert.doesNotMatch(xml, /[\u{FFF80}-\u{FFF8A}]/u, 'no mark left');
});

test('.odt: tracked changes first in office:text, annotations with escaped text, highlight style', { skip: !hasPandoc && 'pandoc not on PATH' }, async () => {
  const xml = new AdmZip((await convert(SAMPLE, { format: 'odt' })).document).readAsText('content.xml');
  // ODF puts the tracked-changes block before any paragraph; recording stays off, as in the .docx.
  assert.match(xml, /<office:text>\s*<text:tracked-changes text:track-changes="false"><text:changed-region /);
  assert.equal(xml.match(/<text:changed-region /g)?.length, 5, 'ajout, un retrait, avant, après, gras');
  const info = '<office:change-info><dc:creator>Ana &lt; B &amp; Co</dc:creator><dc:date>2026-12-08T00:00:00Z</dc:date></office:change-info>';
  assert.ok(xml.includes(`<text:changed-region xml:id="md2n-change-1" text:id="md2n-change-1"><text:insertion>${info}</text:insertion></text:changed-region>`));
  assert.ok(xml.includes(`<text:changed-region xml:id="md2n-change-2" text:id="md2n-change-2"><text:deletion>${info}<text:p>un retrait</text:p></text:deletion></text:changed-region>`));
  assert.match(xml, /Un <text:change-start text:change-id="md2n-change-1"\/>ajout<text:change-end text:change-id="md2n-change-1"\/> et <text:change text:change-id="md2n-change-2"\/>,/);
  assert.doesNotMatch(xml, /style:text-underline-style|style:text-line-through-style/, 'revisions are real ones, not underline and strike-through');
  assert.match(xml, /<office:annotation office:name="md2n-comment-1"><dc:creator>Ana &lt; B &amp; Co<\/dc:creator><dc:date>2026-12-08T00:00:00Z<\/dc:date><text:p>À revoir si a &lt; b &amp; c<\/text:p><\/office:annotation>ce passage<office:annotation-end office:name="md2n-comment-1"\/>/);
  assert.match(xml, /<style:style style:name="md2n-mark" style:family="text">/);
  assert.match(xml, /<text:span text:style-name="md2n-mark">jaune<\/text:span>/);
  assert.doesNotMatch(xml, /[\u{FFF80}-\u{FFF8A}]/u, 'no mark left');
});

test('a diagram whose source looks like CriticMarkup is drawn from its own text', { skip: !hasPandoc && 'pandoc not on PATH' }, async () => {
  const xml = new AdmZip((await convert('{++ a ++}\n\n```mermaid\nflowchart LR\n  A{-- x --} --> B\n```\n', { smartArt: false })).document).readAsText('word/document.xml');
  assert.match(xml, />-- x --</);
});
