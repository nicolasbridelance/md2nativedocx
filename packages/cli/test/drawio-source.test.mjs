import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { DrawioRefusedError, renderDrawioFile } from '@md2nativedocx/core';
import { ConversionError, convert } from '../src/convert.mjs';
import { MAX_DRAWIO_FILE_BYTES } from '../src/drawioMarkdown.mjs';

/** A `.drawio` file as the source of a `.docx` or a `.odt` (ADR 0017). */

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'md2nativedocx.mjs');
const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-drawio-source-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const box = (id, x, label) => `<mxCell id="${id}" value="${escape(label)}" style="html=1;" vertex="1" parent="1"><mxGeometry x="${x}" width="120" height="60" as="geometry"/></mxCell>`;
const link = '<mxCell id="e" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>';
const page = (name, cells) => `<diagram name="${escape(name)}"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel></diagram>`;
const write = (name, ...pages) => {
  const path = join(dir, name);
  writeFileSync(path, `<mxfile>${pages.join('')}</mxfile>`);
  return path;
};
const part = (document, name) => new AdmZip(document).readAsText(name);

const one = write('one.drawio', page('Page-1', box('a', 0, 'Start <font color="#ffffff">white</font>') + box('b', 300, 'End') + link));
/** Texts that would be Markdown, CriticMarkup, a fence, front matter or XML if anything read them as such. */
const HOSTILE = '`````\n{++x++} </w:t> "q"';
const HOSTILE_NAME = '*A* `b` [c](http://evil.example) {++d++} {#e} $f$ <g> @h -- "i"...';
const hostile = write('hostile.drawio', page(HOSTILE_NAME, box('a', 0, escape(HOSTILE)) + box('b', 300, 'B') + link), page('Empty', ''), page('2. Next', box('a', 0, 'A')));

test('one page becomes one native drawing with its connector attached, and no heading', async () => {
  const { document, warnings } = await convert({ path: one });
  const xml = part(document, 'word/document.xml');
  assert.equal(xml.match(/<w:drawing>/g).length, 1);
  assert.match(xml, /<a:stCxn id="\d+" idx="3"\s*\/><a:endCxn id="\d+" idx="1"\s*\/>/);
  assert.match(xml, /w:val="FFFFFF"/);
  assert.doesNotMatch(xml, /Heading1/);
  assert.deepEqual(warnings, []);
});

test('several pages: a heading each, names and labels read as plain text, the empty page said', async () => {
  const { document, diagnostics } = await convert({ path: hostile });
  const xml = part(document, 'word/document.xml');
  assert.equal(xml.match(/<w:drawing>/g).length, 2);
  const headings = [...xml.matchAll(/<w:p>(?:(?!<\/w:p>)[\s\S])*?"Heading1"[\s\S]*?<\/w:p>/g)].map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)</g)].map((t) => t[1]).join(''));
  assert.deepEqual(headings.map((h) => h.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')), [HOSTILE_NAME, '2. Next']);
  assert.match(xml, /`````/);
  assert.match(xml, /\{\+\+x\+\+\} &lt;\/w:t&gt;/);
  assert.doesNotMatch(xml, /<w:ins |<w:hyperlink/);
  assert.doesNotMatch(part(document, 'word/_rels/document.xml.rels'), /External|evil/);
  assert.deepEqual(diagnostics, [{ message: 'page 2 (Empty): empty page left out.' }]);
});

test('a .odt carries the drawings and their styles', async () => {
  const { document } = await convert({ path: hostile }, { format: 'odt' });
  const xml = part(document, 'content.xml');
  assert.equal(xml.match(/<draw:g /g).length, 2);
  assert.match(xml, /<draw:connector /);
  const [styles, body] = xml.split('</office:automatic-styles>');
  for (const [, name] of body.matchAll(/draw:style-name="(drawio-[^"]+)"/g)) assert.ok(styles.includes(`style:name="${name}"`), name);
  assert.doesNotMatch(xml, /evil\.example"/);
});

test('refused at setup: a hostile or empty file, one too large, and any other format', async () => {
  const refused = (path, options, message) => assert.rejects(convert({ path }, options), (err) => err instanceof ConversionError && err.stage === 'setup' && message.test(err.message));
  const doctype = join(dir, 'doctype.drawio');
  writeFileSync(doctype, '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><mxfile/>');
  await refused(doctype, {}, /refused.*document type/);
  await refused(write('empty.drawio', page('P', '')), {}, /nothing to draw/);
  await refused(one, { format: 'pdf' }, /"docx" or "odt"/);
  await refused(one, { format: 'drawio' }, /"docx" or "odt"/);
  const large = join(dir, 'large.drawio');
  writeFileSync(large, Buffer.alloc(MAX_DRAWIO_FILE_BYTES + 1, 0x20));
  await refused(large, {}, /larger than 20 MB/);
  // The limit measured on the disk is core's own.
  const inflate = () => null;
  await assert.rejects(renderDrawioFile(readFileSync(large), { format: 'docx', inflate }), /larger than 20 MB/);
  await assert.rejects(renderDrawioFile(readFileSync(large).subarray(1), { format: 'docx', inflate }), (err) => err instanceof DrawioRefusedError && !/larger/.test(err.message));
});

test('a Markdown naming a .drawio never has it read', async () => {
  const { document } = await convert(`![](${one.replace(/\\/g, '/')})\n`, { sandbox: true });
  assert.doesNotMatch(part(document, 'word/document.xml'), /<wps:wsp>/);
});

test('the command line: written with its log; any other output is a usage error, nothing written', () => {
  const run = (output) => spawnSync('node', [cli, 'one.drawio', '-o', output], { cwd: dir, encoding: 'utf8' });
  const ok = run('one.docx');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Wrote one\.docx/);
  assert.match(readFileSync(join(dir, 'one.log'), 'utf8'), /^Warnings: 0$/m);
  for (const output of ['bad.pdf', 'bad.pptx', 'bad.drawio']) {
    const bad = run(output);
    assert.equal(bad.status, 2, output);
    assert.match(bad.stderr, /needs a \.docx or \.odt output/);
    assert.ok(!existsSync(join(dir, output)));
  }
});
