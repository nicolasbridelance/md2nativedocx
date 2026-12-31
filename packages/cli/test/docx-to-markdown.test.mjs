import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { crc32, storedZip, writeArchive } from '../src/word/stored-zip.mjs';
import { flatOpcFromDocx, readDocxEntries, streamInflater, WordFileRefusedError, WordFileTooLargeError, WORD_FILE_LIMITS } from '../src/word/docx-file.mjs';
import { zlibInflater } from '../src/word/docx-file-node.mjs';
import { docxToMarkdown } from '../src/docxToMarkdown.mjs';
import { linkTarget } from '../src/word/word-pictures.mjs';
import { pictureAttributes, pictureFormat } from '../src/word/word-pictures.mjs';

const CLI = fileURLToPath(new URL('../bin/md2nativedocx.mjs', import.meta.url));
const enc = new TextEncoder();

const TYPES =
  '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="png" ContentType="image/png"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';

/** A small package; `extra` adds entries. @param {Array<[string, string | Uint8Array]>} [extra] */
const pkg = (extra = []) =>
  storedZip([
    ['[Content_Types].xml', TYPES],
    ['_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'],
    ['word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>'],
    ...extra,
  ]);

/** Offset of the first central directory header of an archive written by `writeArchive`. @param {Uint8Array} zip */
const centralAt = (zip) => new DataView(zip.buffer, zip.byteOffset).getUint32(zip.length - 22 + 16, true);

// The reader is the same on both sides; only the inflating differs: zlib in Node, DecompressionStream in the
// browser (the site's .docx drop). Every case runs with both.
const INFLATERS = /** @type {const} */ ([['zlib', zlibInflater], ['stream', streamInflater]]);
const SMALL = { confirmAbove: 100, refuseAbove: 150, maxEntries: 10 };

for (const [side, inflate] of INFLATERS) {
  /** @param {Uint8Array} bytes @param {Omit<Parameters<typeof readDocxEntries>[1], 'inflate'>} [options] */
  const read = (bytes, options = {}) => readDocxEntries(bytes, { inflate, ...options });
  /** @param {Uint8Array} bytes */
  const flat = (bytes) => flatOpcFromDocx(bytes, { inflate });
  /** A deflated entry. @param {string} name @param {Uint8Array} content @param {number} [size] the size the header announces */
  const deflated = (name, content, size = content.length) =>
    writeArchive([{ name, method: 8, crc: crc32(content), size, compressed: deflateRawSync(content) }]);

  test(`readDocxEntries (${side}): reads stored and deflated entries, directories left out`, async () => {
    const entries = await read(pkg([['word/media/', '']]));
    assert.deepEqual([...entries.keys()].sort(), ['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
    const text = enc.encode('<w:p>deflated</w:p>'.repeat(100));
    assert.deepEqual(new Uint8Array(/** @type {Uint8Array} */ ((await read(deflated('word/document.xml', text))).get('word/document.xml'))), text);
  });

  test(`readDocxEntries (${side}): above confirmAbove, refused unless allowed; above refuseAbove, refused for good`, async () => {
    for (const make of [(/** @type {string} */ x) => storedZip([['a.xml', x]]), (/** @type {string} */ x) => deflated('a.xml', enc.encode(x))]) {
      await assert.rejects(
        read(make('x'.repeat(120)), { limits: SMALL }),
        (err) => err instanceof WordFileTooLargeError && err.canOverride && /--allow-large-input/.test(err.message),
      );
      assert.equal((await read(make('x'.repeat(120)), { allowLarge: true, limits: SMALL })).size, 1);
      await assert.rejects(read(make('x'.repeat(200)), { allowLarge: true, limits: SMALL }), (err) => err instanceof WordFileTooLargeError && !err.canOverride);
    }
  });

  test(`readDocxEntries (${side}): counts the bytes really inflated, not the size the header announces`, async () => {
    const zip = deflated('bomb.xml', new Uint8Array(1024 * 1024), 10); // 1 MB of zeros deflates to about a kilobyte
    assert.ok(zip.length < 4096);
    await assert.rejects(read(zip, { limits: { confirmAbove: 64 * 1024, refuseAbove: 128 * 1024, maxEntries: 10 } }), WordFileTooLargeError);
    // Within the limits, a header that lies about the size is a damaged entry.
    await assert.rejects(read(zip), (err) => err instanceof WordFileRefusedError && /damaged/.test(err.message));
  });

  test(`readDocxEntries (${side}): data that is not deflate is a damaged entry`, async () => {
    const zip = writeArchive([{ name: 'a.xml', method: 8, crc: 0, size: 4, compressed: new Uint8Array([0xff, 0xff, 0xff, 0xff]) }]);
    await assert.rejects(read(zip), (err) => err instanceof WordFileRefusedError && /cannot be decompressed/.test(err.message));
  });

  test(`readDocxEntries (${side}): refuses encryption, ZIP64, multi-disk, too many entries, bad names, non-ZIP input`, async () => {
    const encrypted = pkg();
    encrypted[centralAt(encrypted) + 8] |= 0x01;
    await assert.rejects(read(encrypted), /encrypted/);

    const zip64 = pkg();
    new DataView(zip64.buffer).setUint32(centralAt(zip64) + 24, 0xffffffff, true);
    await assert.rejects(read(zip64), /ZIP64/);

    const multiDisk = pkg();
    new DataView(multiDisk.buffer).setUint16(multiDisk.length - 22 + 4, 1, true);
    await assert.rejects(read(multiDisk), /multi-disk/);

    await assert.rejects(read(pkg(), { limits: { ...WORD_FILE_LIMITS, maxEntries: 2 } }), /more than 2 entries/);
    for (const name of ['../evil.xml', '/abs.xml', 'word\\x.xml', 'word/./x.xml', 'C:/x.xml', 'word//x.xml']) {
      await assert.rejects(read(storedZip([[name, 'x']])), WordFileRefusedError, name);
    }
    await assert.rejects(read(storedZip([['a.xml', 'x'], ['a.xml', 'y']])), /twice/);
    await assert.rejects(read(enc.encode('# not a zip')), /not a ZIP archive/);
  });

  test(`flatOpcFromDocx (${side}): XML parts as XML, others in base64, content types from overrides then defaults`, async () => {
    const out = await flat(pkg([['word/media/a.png', new Uint8Array([1, 2, 3])], ['stray.bin', 'not a part']]));
    assert.match(out, /<pkg:part pkg:name="\/word\/document.xml" pkg:contentType="application\/vnd.openxmlformats-officedocument.wordprocessingml.document.main\+xml"><pkg:xmlData><w:document /);
    assert.match(out, /pkg:name="\/word\/media\/a.png" pkg:contentType="image\/png"><pkg:binaryData>AQID<\/pkg:binaryData>/);
    assert.doesNotMatch(out, /stray\.bin/);
    assert.doesNotMatch(out, /<pkg:xmlData><\?xml/);
  });

  test(`flatOpcFromDocx (${side}): refuses declarations, missing parts and non-UTF-8 XML`, async () => {
    const doctype = storedZip([
      ['[Content_Types].xml', TYPES],
      ['word/document.xml', '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x>&e;</x>'],
    ]);
    await assert.rejects(flat(doctype), /document type or entities/);
    await assert.rejects(flat(storedZip([['word/document.xml', '<x/>']])), /no \[Content_Types\]\.xml/);
    await assert.rejects(flat(storedZip([['[Content_Types].xml', TYPES]])), /no word\/document\.xml/);
    await assert.rejects(flat(pkg([['word/styles.xml', new Uint8Array([0x3c, 0xff, 0xfe])]])), /not UTF-8/);
  });
}

test('readDocxEntries: the default limits are ADR 0014 §B', () => {
  assert.deepEqual({ ...WORD_FILE_LIMITS }, { confirmAbove: 50 * 1024 * 1024, refuseAbove: 200 * 1024 * 1024, maxEntries: 10_000 });
});

test('flatOpcFromDocx: base64 of a picture larger than one slice matches Node\'s', async () => {
  const picture = new Uint8Array(200_000).map((_, i) => (i * 7919) % 256);
  const out = await flatOpcFromDocx(pkg([['word/media/a.png', picture]]), { inflate: zlibInflater });
  assert.ok(out.includes(`<pkg:binaryData>${Buffer.from(picture).toString('base64')}</pkg:binaryData>`));
});

const RICH = [
  '---',
  'title: Round trip',
  '---',
  '',
  'Some **bold** text with a footnote[^1].',
  '',
  '> [!WARNING]',
  '> Mind the gap.',
  '',
  'This is {++added++} and {--removed--} with {>>a remark<<}.',
  '',
  '```mermaid',
  'flowchart LR',
  '  A[Start] --> B[End]',
  '```',
  '',
  '[^1]: The note.',
  '',
].join('\n');

test('docxToMarkdown: a document md2nativedocx wrote comes back as Markdown', async () => {
  const { document } = await convert(RICH);
  const { markdown, report } = await docxToMarkdown(document);
  assert.match(markdown, /^---\ntitle: Round trip\n---/);
  assert.match(markdown, /> \[!WARNING\]\n> Mind the gap\./);
  assert.match(markdown, /\{\+\+ ?added ?\+\+\}/);
  assert.match(markdown, /\{-- ?removed ?--\}/);
  assert.match(markdown, /\{>> ?a remark ?<<\}/);
  // The diagram's text kept in the document (ADR 0018), as written.
  assert.match(markdown, /```mermaid\nflowchart LR\n {2}A\[Start\] --> B\[End\]\n```/);
  assert.match(markdown, /\[\^1\]: The note\./);
  assert.equal(report.revisions, 2);
  assert.equal(report.comments, 1);
  assert.equal(report.keptSources, 1);
});

test('docxToMarkdown: without a kept text, a diagram is read from its drawing', async () => {
  const { document } = await convert(RICH, { diagramSource: false });
  const { markdown, report } = await docxToMarkdown(document);
  assert.match(markdown, /```mermaid\nflowchart LR\n[\s\S]*"Start"[\s\S]*"End"[\s\S]*```/);
  assert.equal(report.keptSources, undefined);
});

/** A `.docx` with one of its parts rewritten. @param {Uint8Array} docx @param {string} name @param {(xml: string) => string} change */
async function withPart(docx, name, change) {
  const entries = await readDocxEntries(docx, { inflate: zlibInflater });
  const xml = new TextDecoder().decode(entries.get(name));
  const changed = change(xml);
  assert.notEqual(changed, xml, `${name} unchanged`);
  entries.set(name, enc.encode(changed));
  return storedZip([...entries]);
}

test('docxToMarkdown: a kept text keeps what the drawing cannot say, and takes what was changed in Word', async () => {
  const source = '%% only here: a ``` fence and <b>\nflowchart LR\n  A[Start] --> B[Check] --> C[Done]';
  const { document } = await convert(`\`\`\`\`mermaid\n${source}\n\`\`\`\`\n`);
  // A label changed in Word: the SmartArt's data part says it.
  const edited = await withPart(new Uint8Array(document), 'word/diagrams/data1.xml', (xml) => xml.replace('<a:t>Check</a:t>', '<a:t>Verify</a:t>'));
  const { markdown, report, warnings } = await docxToMarkdown(edited);
  assert.equal(markdown.trim(), `\`\`\`\`mermaid\n${source.replace('Check', 'Verify')}\n\`\`\`\``);
  assert.equal(report.keptSources, 1);
  assert.equal(report.keptChanges, 1);
  assert.deepEqual(warnings, []);
});

test('docxToMarkdown: an arrow attached to nothing in Word is said, a kept text or not', async () => {
  const markdown = '```mermaid\nflowchart LR\n  A[One] --> B{Two}\n  B --> C[Three]\n  B --> D[Four]\n  D --> B\n```\n';
  for (const diagramSource of [true, false]) {
    const docx = new Uint8Array((await convert(markdown, { diagramSource })).document);
    assert.equal((await docxToMarkdown(docx)).report.looseEnds, 0);
    const freed = await withPart(docx, 'word/document.xml', (xml) => xml.replace(/<a:stCxn\b[^>]*\/>/, ''));
    assert.equal((await docxToMarkdown(freed)).report.looseEnds, 1);
  }
});

test('docxToMarkdown: a change its kept text cannot take is said, and a part not in the expected form is set aside', async () => {
  const { document } = await convert('```plantuml\n@startuml\n"Web site" -> Bob : Hello\n@enduml\n```\n\n```mermaid\nflowchart LR\n  A[One] --> B[Two]\n```\n');
  const docx = new Uint8Array(document);
  const entries = await readDocxEntries(docx, { inflate: zlibInflater });
  const items = [...entries.keys()].filter((n) => /^customXml\/item\d+\.xml$/.test(n));
  assert.equal(items.length, 2);
  const changed = await withPart(docx, 'word/document.xml', (xml) => xml.replaceAll('>Web site<', '>Page<'));
  const one = await docxToMarkdown(changed);
  assert.match(one.markdown, /"Web site" -> Bob : Hello\n/);
  assert.equal(one.warnings.length, 1);
  assert.match(one.warnings[0], /changed in Word in a way its kept text cannot take .*Page.*written without that change/);

  // An id out of form: the part is dropped, with a warning, and its diagram read from the drawing.
  const flowchartItem = items.find((n) => new TextDecoder().decode(entries.get(n)).includes('flowchart'));
  const broken = await withPart(docx, /** @type {string} */ (flowchartItem), (xml) => xml.replace(/id="[0-9a-f]{16}"/, 'id="not-an-id"'));
  const two = await docxToMarkdown(broken);
  assert.equal(two.report.keptSources, 1);
  assert.match(two.warnings.join('\n'), /1 diagram text\(s\) kept in the document were not in the form md2nativedocx writes/);
  assert.match(two.markdown, /"One"[\s\S]*"Two"/);
});

test('docxToMarkdown: a diagram that could not be drawn comes back as its text, not as the note in its place', async () => {
  const large = `flowchart TD\n${Array.from({ length: 6000 }, (_, i) => `  n${i} --> n${i + 1}`).join('\n')}`;
  const source = `Before.\n\n\`\`\`mermaid\nwardley-beta\ntitle Empty\n\`\`\`\n\nBetween.\n\n\`\`\`mermaid\n${large}\n\`\`\`\n\nAfter.\n`;
  const { document } = await convert(source);
  const { markdown, report } = await docxToMarkdown(document);
  assert.equal(markdown.trim(), source.trim());
  assert.equal(report.keptSources, 2);

  /** @param {(xml: string) => string} change */
  const reread = async (change) => {
    const zip = new AdmZip(document);
    const xml = zip.readAsText('word/document.xml');
    assert.notEqual(change(xml), xml);
    zip.updateFile('word/document.xml', Buffer.from(change(xml), 'utf8'));
    return (await docxToMarkdown(zip.toBuffer())).markdown;
  };
  // Changed in Word: what was written there stays, with the source.
  assert.match(await reread((xml) => xml.replace('A Wardley map needs', 'TODO: A Wardley map needs')), /\*TODO: A Wardley map needs[^\n]*\*\n\n```mermaid\nwardley-beta/);
  // Deleted in Word: gone, and text typed in its place is that text only.
  const noted = /<w:r>(?:(?!<\/w:r>)[\s\S])*A Wardley map needs[\s\S]*?<\/w:r>/;
  assert.doesNotMatch(await reread((xml) => xml.replace(noted, '')), /wardley/i);
  assert.match(await reread((xml) => xml.replace(noted, '<w:r><w:t>Typed.</w:t></w:r>')), /^Before\.\n\nTyped\.\n\nBetween\./);
});

test('docxToMarkdown: a horizontal rule is a rule, not a drawing', async () => {
  const { document } = await convert('Before.\n\n---\n\nAfter.\n');
  const { markdown, report } = await docxToMarkdown(document);
  assert.match(markdown, /^Before\.\n\n-{3,}\n\nAfter\.\n$/);
  assert.equal(report.drawings, 0);
});

test('docxToMarkdown: a diagram title stays in its source alone, unless it was changed in Word', async () => {
  // Front matter, above shapes; a statement, above a SmartArt whose drawing does not name it.
  for (const source of ['---\ntitle: "Q&A <1>"\n---\nerDiagram\n  A ||--o{ B : has', 'timeline\n    title My years\n    2002 : One\n    2004 : Two']) {
    const markdown = `Before.\n\n**Bold**\n\n\`\`\`mermaid\n${source}\n\`\`\`\n`;
    const { document } = await convert(markdown);
    assert.equal((await docxToMarkdown(document)).markdown, markdown);
  }
  const { document } = await convert('```mermaid\n---\ntitle: Orders\n---\nerDiagram\n  A ||--o{ B : has\n```\n');
  const changed = await withPart(new Uint8Array(document), 'word/document.xml', (xml) => xml.replace('>Orders</w:t>', '>All orders</w:t>'));
  assert.match((await docxToMarkdown(changed)).markdown, /^\*\*All orders\*\*\n\n```mermaid/);
});

// What Word 16 made of these two documents once a letter was typed at their end and they were saved (2026-12-29).
test('docxToMarkdown: a diagram ending the document keeps its title once, its control moved into the paragraph by Word', async () => {
  const markdown = '```mermaid\njourney\n    title My day\n    section Work\n      Make tea: 5: Me\n```\n';
  const zip = new AdmZip(Buffer.from((await convert(markdown)).document));
  const xml = zip.readAsText('word/document.xml');
  const moved = xml.replace(/(<w:sdt\b[^>]*>[\s\S]*?<w:sdtContent>)(<w:p\b[^>]*>\s*<w:pPr>[\s\S]*?<\/w:pPr>)([\s\S]*?)<\/w:p>(<\/w:sdtContent><\/w:sdt>)/, '$2$1$3$4</w:p>');
  assert.notEqual(moved, xml);
  zip.updateFile('word/document.xml', Buffer.from(moved));
  assert.equal((await docxToMarkdown(zip.toBuffer())).markdown, markdown);
});

test("docxToMarkdown: a line feed in a SmartArt's text, as versions before 2026-12-29 wrote it and Word saves it, is no change", async () => {
  const markdown = '```mermaid\ntimeline\n    section 2023 Q1 <br> Release\n      One : a : b\n      Two : c\n```\n';
  const { document } = await convert(markdown);
  const lineBreak = 'Q1</a:t></a:r><a:br><a:rPr lang="en-US"/></a:br><a:r><a:rPr lang="en-US"/><a:t>Release';
  const name = new AdmZip(Buffer.from(document)).getEntries().map((e) => e.entryName).find((n) => /^word\/diagrams\/data\d+\.xml$/.test(n)) ?? '';
  for (const lineEnd of ['\n', '\r\n']) {
    const saved = await withPart(new Uint8Array(document), name, (xml) => {
      assert.ok(xml.includes(lineBreak));
      return xml.replace(lineBreak, `Q1${lineEnd}Release`);
    });
    const { markdown: back, report } = await docxToMarkdown(saved);
    assert.equal(back, markdown);
    assert.equal(report.keptChanges ?? 0, 0);
  }
});

test('docxToMarkdown: a line break written <br> keeps its words apart', async () => {
  const { document } = await convert('One<br>two.\n\n| A | B |\n|---|---|\n| three<br/>four | 5 |\n');
  const { markdown, report } = await docxToMarkdown(document);
  assert.match(markdown, /^One(\\|  )\ntwo\.\n/);
  assert.match(markdown, /\| three<br>four +\| 5/);
  assert.equal(report.tablesFlattened, 0);
});

test('CLI: .docx to .md, refusals and usage errors', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-docx2md-'));
  try {
    writeFileSync(join(dir, 'in.docx'), (await convert(RICH)).document);
    const ok = spawnSync(process.execPath, [CLI, 'in.docx', '-o', 'out.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /Wrote out\.md/);
    assert.match(readFileSync(join(dir, 'out.md'), 'utf8'), /```mermaid/);

    writeFileSync(join(dir, 'fake.docx'), '# not a Word file');
    const refused = spawnSync(process.execPath, [CLI, 'fake.docx', '-o', 'fake.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /refused: it is not a ZIP archive/);
    assert.ok(!existsSync(join(dir, 'fake.md')));

    writeFileSync(join(dir, 'notes.txt'), 'x');
    const wrongInput = spawnSync(process.execPath, [CLI, 'notes.txt', '-o', 'notes.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(wrongInput.status, 2);
    assert.match(wrongInput.stderr, /needs a \.docx input/);

    const unknown = spawnSync(process.execPath, [CLI, 'in.docx', '-o', 'x.md', '--toc'], { cwd: dir, encoding: 'utf8' });
    assert.equal(unknown.status, 2);

    const missing = spawnSync(process.execPath, [CLI, 'nope.docx', '-o', 'nope.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /not found/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI help names the way back from Word', () => {
  const help = execFileSync(process.execPath, [CLI, '--help'], { encoding: 'utf8' });
  assert.match(help, /<input\.docx> -o <output\.md>/);
  assert.match(help, /--allow-large-input/);
});

test('docxToMarkdown: captions come back with their label, cited or not, whatever the Pandoc', async () => {
  const source = [
    '```{.mermaid #fig:flow caption="Order flow"}\nflowchart LR\n  A --> B\n```',
    'See @tbl:costs, @Tbl:costs and [-@tbl:costs].',
    '| a |\n|---|\n| 1 |\n\n: Costs {#tbl:costs}',
    '| b |\n|---|\n| 2 |\n\n: Never cited {#tbl:other}',
    'End.',
  ].join('\n\n');
  const { document } = await convert(source);
  const { markdown, warnings } = await docxToMarkdown(document);
  assert.deepEqual(warnings, []);
  assert.match(markdown, /^```\{\.mermaid #fig:flow caption="Order flow"\}$/m);
  assert.match(markdown, /^See @tbl:costs, @Tbl:costs and \[-@tbl:costs\]\.$/m);
  assert.match(markdown, /^: Costs \{#tbl:costs\}$/m);
  assert.match(markdown, /^: Never cited \{#tbl:other\}$/m);
  assert.equal(markdown.match(/Costs|Never cited/g)?.length, 2, markdown);
  assert.doesNotMatch(markdown, /md2n-keep|_Ref_md2n|_md2nName|Table \d/);
});

test('docxToMarkdown: the table of contents Word has not filled yet leaves nothing, its title included', async () => {
  const { document } = await convert('---\nlang: fr\n---\n\n# Introduction\n\nTexte.\n', { toc: true });
  const { markdown } = await docxToMarkdown(document);
  assert.equal(markdown.trim(), '---\nlang: fr\n---\n\n# Introduction\n\nTexte.');
});

/** A 1 x 1 PNG. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('pictureFormat: read from the bytes, bitmap formats only', () => {
  const ascii = (/** @type {string} */ s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  assert.equal(pictureFormat(PNG), 'png');
  assert.equal(pictureFormat(ascii('\xff\xd8\xff\xe0')), 'jpg');
  assert.equal(pictureFormat(ascii('GIF89a')), 'gif');
  assert.equal(pictureFormat(ascii('RIFF....WEBP')), 'webp');
  assert.equal(pictureFormat(ascii('BM\x46\x00\x00\x00\x00\x00\x00\x00')), 'bmp');
  for (const other of ['', 'MZ', 'BM is text', '<svg onload="alert(1)"/>', 'RIFF....WAVE', '\x01\x00\x00\x00']) assert.equal(pictureFormat(ascii(other)), null);
});

test('pictures: names and alternative texts cannot end or change the Markdown around them', () => {
  assert.equal(linkTarget('été (1) <a>-images'), 'été%20%281%29%20%3Ca%3E-images');
  const picture = { t: 'Image', c: [['', [], [['width', '1.9685in']]], [{ t: 'Str', c: '"}<img/onerror=x>[a](javascript:b)' }], ['x.png', '']] };
  assert.equal(pictureAttributes('fig:a', picture, 'Caption'), '{#fig:a width=5cm alt="\\"\\}\\<img/onerror=x\\>\\[a\\](javascript:b)"}');
});

test('CLI: pictures written beside the Markdown, once each, and never over a file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-pictures-'));
  const run = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  try {
    writeFileSync(join(dir, 'p.png'), PNG);
    writeFileSync(join(dir, 'in.md'), 'A ![small](p.png) one.\n\n![A *cat*](p.png)\n\nEnd.\n');
    run('in.md', '-o', 'in.docx');
    // Someone else's file under the first name, kept; a second conversion reuses the picture of the first.
    mkdirSync(join(dir, 'out-images'));
    writeFileSync(join(dir, 'out-images', 'image-1.png'), 'mine');
    for (let i = 0; i < 2; i++) {
      run('in.docx', '-o', 'out.md');
      assert.equal(readFileSync(join(dir, 'out.md'), 'utf8'), 'A ![small](out-images/image-2.png) one.\n\n![A *cat*](out-images/image-2.png)\n\nEnd.\n');
      assert.deepEqual(readdirSync(join(dir, 'out-images')).sort(), ['image-1.png', 'image-2.png']);
    }
    assert.equal(readFileSync(join(dir, 'out-images', 'image-1.png'), 'utf8'), 'mine');
    assert.deepEqual(readFileSync(join(dir, 'out-images', 'image-2.png')), PNG);

    const piped = run('in.docx', '-o', '-', '--images', 'pics');
    assert.match(piped.stdout, /^A !\[small\]\(pics\/image-1\.png\) one\./);
    const without = run('in.docx', '-o', '-');
    assert.match(without.stdout, /^A \\\[image: small\\\] one\./);
    assert.match(without.stderr, /2 picture\(s\) written as \[image: …\]/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('docxToMarkdown: imageFolder names the pictures and gives their bytes; a linked one is counted', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-pictures-'));
  try {
    writeFileSync(join(dir, 'p.png'), PNG);
    const { document } = await convert('![Here](p.png) and ![there](p.png)\n', { resourcePath: dir, cwd: dir });
    const { markdown, images, report } = await docxToMarkdown(document, { imageFolder: 'i' });
    assert.equal(markdown.trim(), '![Here](i/image-1.png) and ![there](i/image-1.png)');
    assert.deepEqual(images.map((i) => [i.name, Buffer.from(i.data).equals(PNG)]), [['image-1.png', true]]);
    assert.equal(report.images, 0);

    const entries = await readDocxEntries(document, { inflate: zlibInflater });
    const xml = new TextDecoder().decode(entries.get('word/document.xml')).replace(/ r:embed="/, ' r:link="');
    entries.set('word/document.xml', enc.encode(xml));
    const linked = await docxToMarkdown(storedZip([...entries]), { imageFolder: 'i' });
    assert.equal(linked.markdown.trim(), '\\[image: Here\\] and ![there](i/image-1.png)');
    assert.equal(linked.report.images, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('docxToMarkdown: a file that is not there is a ConversionError, the system\'s error as its cause', async () => {
  await assert.rejects(docxToMarkdown({ path: join(tmpdir(), 'md2nativedocx-nope.docx') }), (/** @type {any} */ err) => {
    assert.equal(err.name, 'ConversionError');
    assert.equal(err.stage, 'setup');
    assert.equal(err.cause.code, 'ENOENT');
    return true;
  });
});
