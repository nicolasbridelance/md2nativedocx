import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { docxToMarkdown } from '../src/docxToMarkdown.mjs';
import { relativePath, withPlainLinkFields, withRelativeLinks } from '../src/word/word-links.mjs';

const LINKS = '[a](other.md) [b](../../up.md) [c](sub/x.md#part) [d](my%20file.md) [e](./dot.md) [f](/docs/x.md) [g](docs/) [h](été/Ça.md?x=1&y=2) [i](a%3Fb.md)';
const HEADING = '## [first](h%20h.md) in a heading';

/** The document after Word's *Save As*: each relative link absolute, from `folder`; the one that starts a heading as a field. @param {Buffer} document @param {string} folder @param {(target: string) => string} [change] */
function savedAs(document, folder, change = (target) => target) {
  const zip = new AdmZip(document);
  let xml = zip.readAsText('word/document.xml');
  const absolute = (/** @type {string} */ target) => {
    const at = [...folder.split('\\')];
    if (target.startsWith('/')) return `${at[0]}${target.replace(/\//g, '\\')}`;
    for (const segment of change(target).split('/')) if (segment === '..') at.pop();
    else if (segment !== '.') at.push(segment);
    return at.join('\\');
  };
  const rels = zip.readAsText('word/_rels/document.xml.rels').replace(/<Relationship\s[^>]*hyperlink[^>]*>/g, (tag) => {
    const target = /\sTarget="([^"]*)"/.exec(tag)?.[1] ?? '';
    const id = /\sId="([^"]*)"/.exec(tag)?.[1];
    if (target === 'h%20h.md') {
      const code = absolute('h h.md').replace(/\\/g, '\\\\');
      xml = xml.replace(new RegExp(`<w:hyperlink r:id="${id}"[^>]*>([\\s\\S]*?)</w:hyperlink>`), (_, content) =>
        `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve">HYPERLINK "${code}" \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${content}<w:r><w:fldChar w:fldCharType="end"/></w:r>`);
    }
    return tag.replace(/\sTarget="[^"]*"/, () => ` Target="file:///${absolute(target).replace(/\?|%3F/g, '%3f')}"`);
  });
  zip.updateFile('word/document.xml', Buffer.from(xml));
  zip.updateFile('word/_rels/document.xml.rels', Buffer.from(rels));
  return zip.toBuffer();
}

test('relative links Save As made absolute come back as written, wherever the document was', async () => {
  const { document } = await convert(`${HEADING}\n\n${LINKS}\n`);
  for (const folder of ['C:\\Users\\someone\\Documents', 'D:\\a\\docs\\docs']) {
    const { markdown, report } = await docxToMarkdown(savedAs(document, folder));
    assert.equal(markdown.trim(), `${HEADING}\n\n${LINKS}`, folder);
    assert.equal(report.unsafeLinks, 0);
  }
});

test('a target changed in Word is not taken for the one written, and a link to a file stays out', async () => {
  const { document } = await convert('See [this](other.md).\n');
  const { markdown, report } = await docxToMarkdown(savedAs(document, 'C:\\Users\\someone', () => 'another.md'));
  assert.equal(markdown.trim(), 'See this.');
  assert.equal(report.unsafeLinks, 1);
});

test('an address in the cloud gives its relative path too; one that matches nothing gives none', () => {
  const xml = '<w:hyperlink r:id="r1"><w:bookmarkStart w:id="1" w:name="_md2nLink_00000000_c1866ce0"/><w:r/><w:bookmarkEnd w:id="1"/></w:hyperlink>';
  const rels = '<Relationships><Relationship Id="r1" Target="https://example.com/me/other.md" TargetMode="External"/></Relationships>';
  const read = withRelativeLinks(xml, rels);
  assert.match(read.rels, /Id="md2nLink1"[^>]* Target="other\.md" TargetMode="External"/);
  assert.equal(read.xml, '<w:hyperlink r:id="md2nLink1"><w:r/></w:hyperlink>');
  assert.equal(relativePath('https://example.com/me/x.md', 'c1866ce0'), null);
  assert.equal(relativePath('other.md', 'c1866ce0'), null);
});

test('a target that would run something never comes back from a forged checksum', async () => {
  const { document } = await convert('See [this](javascript%3Aalert(1)).\n');
  const { markdown } = await docxToMarkdown(savedAs(document, 'C:\\x', () => 'javascript:alert(1)'));
  assert.doesNotMatch(markdown, /javascript:/);
});

test('a link field keeps its address and its place, without the switches Pandoc 3.1.3 stops at', () => {
  const field = (/** @type {string} */ code) => `<w:instrText xml:space="preserve">${code}</w:instrText>`;
  const plain = (/** @type {string} */ code) => withPlainLinkFields(field(code)).replace(/<[^>]*>/g, '').trim().replace(/\s+/g, ' ');
  assert.equal(plain(' HYPERLINK "https://a.b/x" \\h '), 'HYPERLINK "https://a.b/x"');
  assert.equal(plain('HYPERLINK "https://a.b/x" \\o "a \\"tip\\" \\h" \\t "_blank"'), 'HYPERLINK "https://a.b/x"');
  assert.equal(plain('HYPERLINK "C:\\\\here\\\\o.md" \\l "part" \\h'), 'HYPERLINK "C:\\\\here\\\\o.md" \\l "part"');
  assert.equal(plain('HYPERLINK \\h \\l "part"'), 'HYPERLINK \\l "part"');
  assert.equal(plain('TOC \\o "1-3" \\h'), 'TOC \\o "1-3" \\h');
});
