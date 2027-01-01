import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  injectNamespaces,
  renumberDrawingIds,
  uniqueDrawingNames,
  repositionTocAfterTitle,
  forceEmojiColorFont,
  collapseAdjacentSectionBreaks,
  collapseTrailingLandscapeSection,
  collapseLeadingSectionBreak,
  shareHeaderFooterReferences,
  withoutProofState,
  withCurrentWordMode,
} from '../src/postprocess.mjs';
import { injectSmartArtParts, postProcessDocx, resolvePartDir } from '../src/docxFiles.mjs';

/** A `w:document` root as Pandoc emits it: no wpc/wpg/wps declarations. */
const PANDOC_ROOT =
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
  ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"' +
  ' mc:Ignorable="w14 wp14">';

/** Build a minimal `w:drawing` block with the given ids. */
function drawing({ docPr, group, shapes, connector }) {
  return (
    '<w:drawing><wp:inline>' +
    `<wp:docPr id="${docPr}" name="Diagram"/>` +
    `<wpg:wgp><wpg:cNvPr id="${group}" name="Group"/>` +
    shapes.map((id) => `<wps:cNvPr id="${id}" name="Shape"/>`).join('') +
    `<wps:cNvPr id="${connector}" name="Connector"/>` +
    `<wps:cNvCnPr><a:stCxn id="${shapes[0]}" idx="3"/><a:endCxn id="${shapes[1]}" idx="1"/></wps:cNvCnPr>` +
    '</wpg:wgp></wp:inline></w:drawing>'
  );
}

test('injects the extended namespaces onto the document root', () => {
  const out = injectNamespaces(`${PANDOC_ROOT}<w:body/></w:document>`);
  const root = out.slice(0, out.indexOf('>') + 1);
  for (const prefix of ['wpc', 'wpg', 'wps', 'wp14']) {
    assert.ok(root.includes(`xmlns:${prefix}=`), `root is missing xmlns:${prefix}`);
  }
});

test('inline declarations in the body do not suppress the root injection', () => {
  // Regression: the check used to search the whole document, so the translator's
  // own inline `xmlns:wpg=` on `wpg:wgp` made it conclude the root was already
  // correct and skip it — the post-processing was a silent no-op.
  const body = '<w:body><wpg:wgp xmlns:wpg="urn:x" xmlns:wps="urn:y" xmlns:wpc="urn:z"/></w:body>';
  const out = injectNamespaces(`${PANDOC_ROOT}${body}</w:document>`);
  const root = out.slice(0, out.indexOf('>') + 1);
  assert.ok(root.includes('xmlns:wpg='));
  assert.ok(root.includes('xmlns:wps='));
  assert.ok(root.includes('xmlns:wpc='));
});

test('injection is idempotent', () => {
  const once = injectNamespaces(`${PANDOC_ROOT}<w:body/></w:document>`);
  assert.equal(injectNamespaces(once), once);
});

test('an existing mc:Ignorable is preserved', () => {
  const out = injectNamespaces(`${PANDOC_ROOT}<w:body/></w:document>`);
  assert.equal(out.match(/mc:Ignorable=/g).length, 1);
  assert.ok(out.includes('mc:Ignorable="w14 wp14"'));
});

test('every mc:Ignorable prefix resolves to a declared xmlns on the root — real Word rejects the file otherwise', () => {
  // Found opening a generated .docx in real Word for the first time
  // (2026-09-02): "Word found unreadable content" — the old IGNORABLE list
  // referenced w14/w15/w16* prefixes with no matching xmlns:w14 etc.
  // declared anywhere. Invalid per the markup-compatibility spec (ECMA-376
  // Part 3); LibreOffice tolerated it, real Word did not. This is the check
  // that would have caught it: every space-separated mc:Ignorable token must
  // have a corresponding xmlns:<token> in scope.
  //
  // Uses a root with no pre-existing mc:Ignorable (unlike PANDOC_ROOT below)
  // so injectNamespaces actually exercises its own IGNORABLE constant rather
  // than the "preserve what's already there" branch — that's the branch that
  // produced the real bug in production, since Pandoc's own template does
  // not set mc:Ignorable itself.
  const bareRoot = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">';
  const out = injectNamespaces(`${bareRoot}<w:body/></w:document>`);
  const root = out.slice(0, out.indexOf('>') + 1);
  const ignorable = root.match(/mc:Ignorable="([^"]*)"/);
  assert.ok(ignorable, 'no mc:Ignorable on the root');
  const declaredPrefixes = new Set([...root.matchAll(/xmlns:(\w+)=/g)].map((m) => m[1]));
  for (const prefix of ignorable[1].split(/\s+/).filter(Boolean)) {
    assert.ok(declaredPrefixes.has(prefix), `mc:Ignorable references undeclared prefix "${prefix}"`);
  }
});

test('rejects a document with no w:document root', () => {
  assert.throws(() => injectNamespaces('<not-a-document/>'), /w:document/);
});

test('renumbers ids so two diagrams never collide', () => {
  // Each fragment is numbered from 1 independently by the (pure) translator, so
  // an unpatched two-diagram document always collides and Word offers to repair.
  const xml =
    drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 }) +
    drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 });
  const out = renumberDrawingIds(xml);
  const ids = [...out.matchAll(/<(?:wp:docPr|wpg:cNvPr|wps:cNvPr)\s+id="(\d+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 10);
  assert.equal(new Set(ids).size, 10, `duplicate ids after renumbering: ${ids.join(',')}`);
});

test('renumbering keeps each connector attached to its own shapes', () => {
  const xml =
    drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 }) +
    drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 });
  const out = renumberDrawingIds(xml);
  for (const block of out.match(/<w:drawing>[\s\S]*?<\/w:drawing>/g)) {
    const defined = new Set([...block.matchAll(/<wps:cNvPr\s+id="(\d+)"/g)].map((m) => m[1]));
    const referenced = [...block.matchAll(/<a:(?:stCxn|endCxn)\s+id="(\d+)"/g)].map((m) => m[1]);
    assert.equal(referenced.length, 2);
    for (const ref of referenced) {
      assert.ok(defined.has(ref), `connector points outside its drawing: id ${ref}`);
    }
  }
  // The two connectors must not end up pointing at the same shapes.
  const refs = [...out.matchAll(/<a:stCxn\s+id="(\d+)"/g)].map((m) => m[1]);
  assert.notEqual(refs[0], refs[1]);
});

test('every drawing object of the document ends up with its own name, the first of each keeping it', () => {
  // Word writes these names as VML ids when it saves a drawing it can also express in VML; a repeat,
  // in one drawing or across two, fails the Open XML validator (2026-12-04).
  const xml = renumberDrawingIds(
    drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 }) +
      drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 }),
  );
  const out = uniqueDrawingNames(xml);
  const names = [...out.matchAll(/\sid="\d+"\s+name="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(names.length, 10);
  assert.equal(new Set(names).size, 10, names.join(' | '));
  assert.deepEqual(names.slice(0, 5), ['Diagram', 'Group', 'Shape', 'Shape 4', 'Connector']);
  // Only names change: ids and connector references are as renumbering left them.
  assert.equal(out.replace(/ name="[^"]*"/g, ''), xml.replace(/ name="[^"]*"/g, ''));
  assert.equal(uniqueDrawingNames(out), out);
});

test('a renamed object never lands on a name another object already has', () => {
  const xml =
    '<w:drawing><wps:cNvPr id="1" name="Same"/><wps:cNvPr id="2" name="Same 3"/>' +
    '<wps:cNvPr id="3" name="Same" descr="C"/></w:drawing>';
  const names = [...uniqueDrawingNames(xml).matchAll(/name="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Same', 'Same 3', 'Same 3 3']);
});

test('a Pandoc image, whose id comes after descr and title, is renumbered with the diagrams', () => {
  // Pandoc writes `<wp:docPr descr="" title="" id="…"`; left out, its id met a diagram's (2026-12-12).
  const image =
    '<w:drawing><wp:inline><wp:docPr descr="" title="" id="1" name="Picture" />' +
    '<pic:cNvPr descr="" id="0" name="cat.png" /></wp:inline></w:drawing>';
  const out = renumberDrawingIds(drawing({ docPr: 1, group: 2, shapes: [3, 4], connector: 5 }) + image);
  const ids = [...out.matchAll(/<(?:wp:docPr|wpg:cNvPr|wps:cNvPr|pic:cNvPr)\s[^>]*?\bid="(\d+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 7);
  assert.equal(new Set(ids).size, 7, ids.join(','));
  assert.ok(out.includes('<wp:docPr descr="" title="" id="6" name="Picture" />'), 'other attributes kept in place');
  assert.match(uniqueDrawingNames(out + image.replace('id="1"', 'id="9"')), /id="9" name="Picture 9"/);
});

test('renumbering leaves a document with no drawings untouched', () => {
  const xml = '<w:body><w:p><w:r><w:t>plain</w:t></w:r></w:p></w:body>';
  assert.equal(renumberDrawingIds(xml), xml);
});

// -- injectSmartArtParts -----------------------------------------------
//
// Unlike injectNamespaces/renumberDrawingIds (pure string transforms),
// injectSmartArtParts does real ZIP I/O -- it needs an actual .docx on disk.
// These tests build the smallest package that exercises it directly, faster
// and more isolated than going through the whole Pandoc pipeline the way
// corpus.test.mjs's SmartArt tests do.

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="xml" ContentType="application/xml" />' +
  '<Override PartName="/word/document.xml" ' +
  'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" />' +
  '</Types>';

const DOCUMENT_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml" />' +
  '</Relationships>';

const MINIMAL_SETTINGS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"></w:settings>';

/** Build a minimal but valid-enough .docx at `docxPath`, with `documentXml` as
 * `word/document.xml` and `settingsXml` as `word/settings.xml`. Pandoc always
 * writes a settings part and `postProcessDocx` always reads it (it removes
 * `w:proofState`), so the fixture always has one: an empty `w:settings` by default. */
function buildMinimalDocx(docxPath, documentXml, settingsXml = MINIMAL_SETTINGS) {
  // Written with adm-zip, the CLI's own ZIP library, rather than a `zip` binary that Windows does not have.
  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from(CONTENT_TYPES, 'utf8'));
  zip.addFile('word/document.xml', Buffer.from(documentXml, 'utf8'));
  zip.addFile('word/_rels/document.xml.rels', Buffer.from(DOCUMENT_RELS, 'utf8'));
  zip.addFile('word/settings.xml', Buffer.from(settingsXml, 'utf8'));
  zip.writeZip(docxPath);
}

/** Write `content` as `<smartArtDir>/<id>/<name>`. */
function writeSmartArtPart(smartArtDir, id, name, content) {
  const dir = join(smartArtDir, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), content, 'utf8');
}

function withTempFiles(fn) {
  const dir = mktempTestDir();
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function mktempTestDir() {
  return mkdtempSync(join(tmpdir(), 'md2nativedocx-smartart-test-'));
}

test('is a no-op when document.xml has no SmartArt placeholders', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'plain.docx');
    const documentXml = '<w:document><w:body><w:p><w:r><w:t>plain</w:t></w:r></w:p></w:body></w:document>';
    buildMinimalDocx(docx, documentXml);
    const before = readFileSync(docx);
    injectSmartArtParts(docx, join(dir, 'smartart'));
    const after = readFileSync(docx);
    assert.deepEqual(before, after, 'a document with no placeholders must be left byte-for-byte untouched');
  });
});

test('replaces placeholders with real rIds and adds the 4 parts/relationships/content-types', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'chain.docx');
    const documentXml =
      '<w:document><w:body><w:p><w:r><w:drawing>' +
      '<dgm:relIds r:dm="SMARTART_PLACEHOLDER:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:dm" r:lo="SMARTART_PLACEHOLDER:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:lo" ' +
      'r:qs="SMARTART_PLACEHOLDER:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:qs" r:cs="SMARTART_PLACEHOLDER:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:cs"/>' +
      '</w:drawing></w:r></w:p></w:body></w:document>';
    buildMinimalDocx(docx, documentXml);

    const smartArtDir = join(dir, 'smartart');
    writeSmartArtPart(smartArtDir, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'data.xml', '<dgm:dataModel>DATA</dgm:dataModel>');
    writeSmartArtPart(smartArtDir, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'layout.xml', '<dgm:layoutDef>LAYOUT</dgm:layoutDef>');
    writeSmartArtPart(smartArtDir, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'colors.xml', '<dgm:colorsDef>COLORS</dgm:colorsDef>');
    writeSmartArtPart(smartArtDir, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'quickStyle.xml', '<dgm:styleDef>STYLE</dgm:styleDef>');

    injectSmartArtParts(docx, smartArtDir);

    const outDocumentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(!outDocumentXml.includes('SMARTART_PLACEHOLDER'), 'no placeholder text should remain');
    const relIds = [...outDocumentXml.matchAll(/r:(?:dm|lo|qs|cs)="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(relIds).size, 4, 'all 4 relIds must be distinct');

    const rels = execFileSync('unzip', ['-p', docx, 'word/_rels/document.xml.rels'], { encoding: 'utf8' });
    for (const relId of relIds) {
      assert.ok(rels.includes(`Id="${relId}"`), `rels file is missing relationship "${relId}"`);
    }
    assert.ok(rels.includes('diagrams/data1.xml'));
    assert.ok(rels.includes('diagrams/layout1.xml'));
    assert.ok(rels.includes('diagrams/colors1.xml'));
    assert.ok(rels.includes('diagrams/quickStyle1.xml'));

    // Not execFileSync('unzip', ...) like the rest of this file: on Windows,
    // unzip's own glob-escaping for the literal brackets in
    // `[Content_Types].xml` behaves differently than on Unix and fails to
    // match the entry at all ("filename not matched") — found 2026-09-08 by
    // the first real Windows CI run. adm-zip reads by exact entry name, no
    // glob involved, so it isn't affected by that platform divergence.
    const contentTypes = new AdmZip(docx).readFile('[Content_Types].xml').toString('utf8');
    assert.ok(contentTypes.includes('diagramData+xml'));
    assert.ok(contentTypes.includes('diagramLayout+xml'));
    assert.ok(contentTypes.includes('diagramColors+xml'));
    assert.ok(contentTypes.includes('diagramStyle+xml'));

    const dataXml = execFileSync('unzip', ['-p', docx, 'word/diagrams/data1.xml'], { encoding: 'utf8' });
    assert.equal(dataXml, '<dgm:dataModel>DATA</dgm:dataModel>');
  });
});

test('numbers new parts past any diagram already in the archive (no collision)', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'existing.docx');
    const documentXml =
      '<w:document><w:body><w:p><w:r><w:drawing>' +
      '<dgm:relIds r:dm="SMARTART_PLACEHOLDER:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:dm" r:lo="SMARTART_PLACEHOLDER:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:lo" ' +
      'r:qs="SMARTART_PLACEHOLDER:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:qs" r:cs="SMARTART_PLACEHOLDER:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:cs"/>' +
      '</w:drawing></w:r></w:p></w:body></w:document>';
    buildMinimalDocx(docx, documentXml);
    // Simulate a diagram that already occupies number 1, added out of band
    // (e.g. by a real Word-authored SmartArt already in a reference.docx).
    const existing = new AdmZip(docx);
    existing.addFile('word/diagrams/data1.xml', Buffer.from('<dgm:dataModel/>', 'utf8'));
    existing.writeZip(docx);

    const smartArtDir = join(dir, 'smartart');
    writeSmartArtPart(smartArtDir, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'data.xml', '<dgm:dataModel>NEW</dgm:dataModel>');
    writeSmartArtPart(smartArtDir, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'layout.xml', '<dgm:layoutDef/>');
    writeSmartArtPart(smartArtDir, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'colors.xml', '<dgm:colorsDef/>');
    writeSmartArtPart(smartArtDir, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'quickStyle.xml', '<dgm:styleDef/>');

    injectSmartArtParts(docx, smartArtDir);

    const listing = execFileSync('unzip', ['-l', docx], { encoding: 'utf8' });
    assert.ok(listing.includes('word/diagrams/data1.xml'), 'the pre-existing data1.xml must survive');
    assert.ok(listing.includes('word/diagrams/data2.xml'), 'the new diagram must be numbered 2, not collide with 1');
    const data2 = execFileSync('unzip', ['-p', docx, 'word/diagrams/data2.xml'], { encoding: 'utf8' });
    assert.equal(data2, '<dgm:dataModel>NEW</dgm:dataModel>');
  });
});

test('throws a clear error when a placeholder has no matching directory in smartArtDir', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'orphan.docx');
    const documentXml =
      '<w:document><w:body><w:p><w:r><w:drawing>' +
      '<dgm:relIds r:dm="SMARTART_PLACEHOLDER:cccccccc-cccc-4ccc-8ccc-cccccccccccc:dm" r:lo="SMARTART_PLACEHOLDER:cccccccc-cccc-4ccc-8ccc-cccccccccccc:lo" ' +
      'r:qs="SMARTART_PLACEHOLDER:cccccccc-cccc-4ccc-8ccc-cccccccccccc:qs" r:cs="SMARTART_PLACEHOLDER:cccccccc-cccc-4ccc-8ccc-cccccccccccc:cs"/>' +
      '</w:drawing></w:r></w:p></w:body></w:document>';
    buildMinimalDocx(docx, documentXml);
    assert.throws(() => injectSmartArtParts(docx, join(dir, 'smartart')), /no SmartArt parts found/);
  });
});

// --- R3.1: placeholder ids from prose are never trusted ---

test('prose that merely mentions a placeholder with a path or a non-UUID id is left alone', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'prose.docx');
    const documentXml =
      '<w:document><w:body><w:p><w:r><w:t>' +
      'SMARTART_PLACEHOLDER:../../secret:dm SMARTART_PLACEHOLDER:..\\..\\x:lo' +
      'SMARTART_PLACEHOLDER:&lt;id&gt;:qs SMARTART_PLACEHOLDER:abc:cs ' +
      'SMARTART_PLACEHOLDER:AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA:dm' +
      '</w:t></w:r></w:p></w:body></w:document>';
    buildMinimalDocx(docx, documentXml);
    // A decoy that a traversal would reach: <dir>/secret holds parts, <dir>/smartart does not exist.
    writeSmartArtPart(dir, 'secret', 'data.xml', '<dgm:dataModel>LEAK</dgm:dataModel>');
    const before = readFileSync(docx);
    injectSmartArtParts(docx, join(dir, 'smartart'));
    assert.deepEqual(readFileSync(docx), before, 'the archive must be untouched');
  });
});

test('resolvePartDir accepts a generated UUID and refuses anything that could leave the directory', () => {
  const root = resolve('parts');
  const uuid = '0f8fad5b-d9cb-469f-a165-70867728950e';
  assert.equal(resolvePartDir(root, uuid), join(root, uuid));
  for (const bad of ['..', '../x', '..\\x', '/etc/passwd', 'C:\\x', 'abc', uuid.toUpperCase(), `${uuid}/..`, `${uuid}\n`, '']) {
    assert.equal(resolvePartDir(root, bad), null, JSON.stringify(bad));
  }
});

// --- repositionTocAfterTitle (spec §1.10/§2.2, "Lot 3") ---

/** A Pandoc-shaped TOC field block, as it actually appears at the top of the
 * body — confirmed against a real `pandoc --toc` run, not invented. */
const TOC_BLOCK =
  '<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents" /><w:docPartUnique /></w:docPartObj></w:sdtPr>' +
  '<w:sdtContent><w:p><w:pPr><w:pStyle w:val="TOCHeading" /></w:pPr><w:r><w:t>Table of Contents</w:t></w:r></w:p>' +
  '<w:p><w:r><w:fldChar w:fldCharType="begin" /><w:instrText>TOC \\o "1-2" \\h \\z \\u</w:instrText>' +
  '<w:fldChar w:fldCharType="separate" /><w:fldChar w:fldCharType="end" /></w:r></w:p></w:sdtContent></w:sdt>';

const HEADING1 = '<w:p><w:pPr><w:pStyle w:val="Heading1" /></w:pPr><w:r><w:t>Titre</w:t></w:r></w:p>';

test('repositionTocAfterTitle: moves the TOC field from the top of the body to right after the first Heading1', () => {
  const xml = `<w:document><w:body>${TOC_BLOCK}${HEADING1}<w:p><w:r><w:t>Reste</w:t></w:r></w:p></w:body></w:document>`;
  const out = repositionTocAfterTitle(xml);
  const h1Idx = out.indexOf('Heading1');
  const tocIdx = out.indexOf('docPartGallery');
  assert.ok(h1Idx < tocIdx, 'the TOC field must now come after the Heading1 paragraph');
  assert.ok(out.indexOf('Reste') > tocIdx, 'content after the title must still come after the TOC');
});

test('repositionTocAfterTitle: with a title block from the front matter, the TOC goes under it, not under the first chapter', () => {
  const titleBlock =
    '<w:p><w:pPr><w:pStyle w:val="Title" /></w:pPr><w:r><w:t>Rapport</w:t></w:r></w:p>' +
    '<w:p><w:pPr><w:pStyle w:val="Author" /></w:pPr><w:r><w:t>A</w:t></w:r></w:p>' +
    '<w:p><w:pPr><w:pStyle w:val="AbstractTitle" /></w:pPr><w:r><w:t>Résumé</w:t></w:r></w:p>' +
    '<w:p><w:pPr><w:pStyle w:val="Abstract" /></w:pPr><w:r><w:t>R</w:t></w:r></w:p>';
  const xml = `<w:document><w:body>${TOC_BLOCK}${titleBlock}${HEADING1}</w:body></w:document>`;
  assert.equal(repositionTocAfterTitle(xml), `<w:document><w:body>${titleBlock}${TOC_BLOCK}${HEADING1}</w:body></w:document>`);
  // Without a Title paragraph (an author alone), the first Heading1 is still the anchor.
  const authorOnly = '<w:p><w:pPr><w:pStyle w:val="Author" /></w:pPr><w:r><w:t>A</w:t></w:r></w:p>';
  const out = repositionTocAfterTitle(`<w:document><w:body>${TOC_BLOCK}${authorOnly}${HEADING1}</w:body></w:document>`);
  assert.equal(out, `<w:document><w:body>${authorOnly}${HEADING1}${TOC_BLOCK}</w:body></w:document>`);
});

test('repositionTocAfterTitle: with titlepage, the TOC goes after the page break that follows the title block', () => {
  const title = '<w:p><w:pPr><w:pStyle w:val="Title" /></w:pPr><w:r><w:t>Rapport</w:t></w:r></w:p>';
  // md2nativedocx.lua's TITLE_PAGE_BREAK.
  const pageBreak = '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
  const xml = `<w:document><w:body>${TOC_BLOCK}${title}${pageBreak}${HEADING1}</w:body></w:document>`;
  assert.equal(repositionTocAfterTitle(xml), `<w:document><w:body>${title}${pageBreak}${TOC_BLOCK}${HEADING1}</w:body></w:document>`);
  // A paragraph with a page break and text is the body's own: the TOC stays before it.
  const own = '<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t>Texte</w:t></w:r></w:p>';
  assert.equal(
    repositionTocAfterTitle(`<w:document><w:body>${TOC_BLOCK}${title}${own}</w:body></w:document>`),
    `<w:document><w:body>${title}${TOC_BLOCK}${own}</w:body></w:document>`,
  );
});

test('repositionTocAfterTitle: a no-op when there is no TOC field', () => {
  const xml = `<w:document><w:body>${HEADING1}</w:body></w:document>`;
  assert.equal(repositionTocAfterTitle(xml), xml);
});

test('repositionTocAfterTitle: leaves the TOC at the top (not dropped) when there is no Heading1 to anchor after', () => {
  const xml = `<w:document><w:body>${TOC_BLOCK}<w:p><w:r><w:t>No heading here</w:t></w:r></w:p></w:body></w:document>`;
  assert.equal(repositionTocAfterTitle(xml), xml);
});

// --- postProcessDocx({ toc }) (spec §1.10/§2.2, "Lot 3") ---

test('postProcessDocx: without toc, a settings.xml with nothing to remove is left untouched', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    buildMinimalDocx(docx, `<w:document><w:body>${HEADING1}</w:body></w:document>`, withCurrentWordMode(MINIMAL_SETTINGS));
    postProcessDocx(docx);
    const settings = execFileSync('unzip', ['-p', docx, 'word/settings.xml'], { encoding: 'utf8' });
    assert.equal(settings, withCurrentWordMode(MINIMAL_SETTINGS));
  });
});

test('postProcessDocx: with toc, settings.xml gets w:updateFields and the TOC field moves after the title', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    const documentXml = `<w:document><w:body>${TOC_BLOCK}${HEADING1}</w:body></w:document>`;
    buildMinimalDocx(docx, documentXml, MINIMAL_SETTINGS);
    postProcessDocx(docx, { toc: true });

    const settings = execFileSync('unzip', ['-p', docx, 'word/settings.xml'], { encoding: 'utf8' });
    assert.match(settings, /<w:updateFields w:val="true" \/>/);

    const document = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(document.indexOf('Heading1') < document.indexOf('docPartGallery'));
  });
});

test("postProcessDocx: Pandoc's w:proofState goes, so Word checks spelling and grammar on opening", () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    const pandocSettings = MINIMAL_SETTINGS.replace('></w:settings>', '><w:zoom w:percent="100" /><w:proofState w:spelling="clean" w:grammar="clean" /><w:defaultTabStop w:val="720" /></w:settings>');
    buildMinimalDocx(docx, `<w:document><w:body>${HEADING1}</w:body></w:document>`, pandocSettings);
    postProcessDocx(docx);
    const settings = execFileSync('unzip', ['-p', docx, 'word/settings.xml'], { encoding: 'utf8' });
    assert.doesNotMatch(settings, /proofState/);
    assert.match(settings, /<w:zoom w:percent="100" \/><w:defaultTabStop w:val="720" \/>/, 'the other settings stay, in order');
  });
});

test('withCurrentWordMode: w:compat goes where CT_Settings puts it, once, and a mode already written stays', () => {
  const mode = /<w:compatSetting w:name="compatibilityMode" w:uri="http:\/\/schemas\.microsoft\.com\/office\/word" w:val="15" \/>/;
  const pandoc = '<w:settings><w:characterSpacingControl w:val="doNotCompress" /><w:rsids></w:rsids></w:settings>';
  const patched = withCurrentWordMode(pandoc);
  assert.match(patched, /doNotCompress" \/><w:compat><w:compatSetting [^>]*\/><\/w:compat><w:rsids>/);
  assert.match(patched, mode);
  assert.equal(withCurrentWordMode(patched), patched);
  assert.match(withCurrentWordMode('<w:settings></w:settings>'), /<w:compat>.*<\/w:compat><\/w:settings>/);
  assert.match(withCurrentWordMode('<w:settings><w:compat><w:useFELayout/></w:compat></w:settings>'), /<w:useFELayout\/><w:compatSetting /);
  assert.match(withCurrentWordMode('<w:settings><w:compat/></w:settings>'), mode);
});

// --- withoutProofState ---

test('withoutProofState: removes the element in its empty and its open/close forms, nothing else', () => {
  const open = '<w:settings xmlns:w="w">';
  assert.equal(withoutProofState(`${open}<w:proofState w:spelling="clean" w:grammar="clean"/><w:x/></w:settings>`), `${open}<w:x/></w:settings>`);
  assert.equal(withoutProofState(`${open}<w:proofState w:spelling="clean"></w:proofState></w:settings>`), `${open}</w:settings>`);
  assert.equal(withoutProofState(`${open}<w:proofStateX/></w:settings>`), `${open}<w:proofStateX/></w:settings>`);
  const none = `${open}<w:zoom w:percent="100"/></w:settings>`;
  assert.equal(withoutProofState(none), none);
});

// --- forceEmojiColorFont (spec §1.15/§2.5, "Lot 2") ---
//
// Fixtures below are Pandoc's own real output shape (confirmed against an
// actual `pandoc` run — see TODO.md), not invented: a whole sentence in one
// `<w:r>`, bold/italic as `<w:rPr><w:b/></w:rPr>`.

test('forceEmojiColorFont: a run with no pictographic character is untouched', () => {
  const run = '<w:r><w:t xml:space="preserve">Texte normal, rien a faire.</w:t></w:r>';
  assert.equal(forceEmojiColorFont(run), run);
});

test('forceEmojiColorFont: splits a mixed run at grapheme boundaries, forcing the font only on the emoji segment', () => {
  const run = '<w:r><w:t xml:space="preserve">Statut : ✅ fait</w:t></w:r>';
  const out = forceEmojiColorFont(run);
  assert.equal(out, [
    '<w:r><w:t xml:space="preserve">Statut : </w:t></w:r>',
    '<w:r><w:rPr><w:rFonts w:ascii="Segoe UI Emoji" w:hAnsi="Segoe UI Emoji" w:eastAsia="Segoe UI Emoji" w:cs="Segoe UI Emoji"/></w:rPr><w:t xml:space="preserve">✅️</w:t></w:r>',
    '<w:r><w:t xml:space="preserve"> fait</w:t></w:r>',
  ].join(''));
});

test('forceEmojiColorFont: preserves an existing rPr (e.g. bold) on both the plain and the emoji segment', () => {
  const run = '<w:r><w:rPr><w:bCs /><w:b /></w:rPr><w:t xml:space="preserve">✅ fait</w:t></w:r>';
  const out = forceEmojiColorFont(run);
  assert.match(out, /^<w:r><w:rPr><w:rFonts[^>]*\/><w:bCs \/><w:b \/><\/w:rPr><w:t xml:space="preserve">✅️<\/w:t><\/w:r>/);
  assert.match(out, /<w:r><w:rPr><w:bCs \/><w:b \/><\/w:rPr><w:t xml:space="preserve"> fait<\/w:t><\/w:r>$/);
});

test('forceEmojiColorFont: a multi-codepoint emoji (variation selector) is not split from its base character, and no second selector is appended', () => {
  const run = '<w:r><w:t xml:space="preserve">⚠️ attention</w:t></w:r>';
  const out = forceEmojiColorFont(run);
  assert.ok(out.includes('>⚠️<'), 'the base + variation selector must stay in the same <w:t>, unchanged');
});

test('forceEmojiColorFont: a bare single-codepoint pictograph with no variation selector gets one appended (real-Word-only bug, 2026-09-06 — ✅/❌ rendered monochrome, ⚠️/🚀 did not)', () => {
  const run = '<w:r><w:t xml:space="preserve">✅ et ❌ et 🚀</w:t></w:r>';
  const out = forceEmojiColorFont(run);
  assert.ok(out.includes('✅️'), 'bare ✅ must gain an explicit emoji-presentation selector');
  assert.ok(out.includes('❌️'), 'bare ❌ must gain an explicit emoji-presentation selector');
  assert.ok(out.includes('🚀️'), '🚀 has no ambiguous presentation but gets one too (harmless, kept simple/uniform)');
});

test('forceEmojiColorFont: a character that is text until its author says otherwise gets no selector', () => {
  const text = '© ® ☐ ✔ ⚠ ❤';
  const out = forceEmojiColorFont(`<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`);
  assert.equal(out.replace(/<[^>]*>/g, ''), text);
});

test('forceEmojiColorFont: a regional-indicator flag pair is classified as emoji even though neither half is Extended_Pictographic alone', () => {
  const run = '<w:r><w:t xml:space="preserve">🇫🇷 drapeau</w:t></w:r>';
  const out = forceEmojiColorFont(run);
  assert.ok(out.includes('>🇫🇷<'));
  assert.ok(out.includes('Segoe UI Emoji'));
});

test('forceEmojiColorFont: a run wrapping a drawing (not plain text) is left untouched', () => {
  const run = '<w:r><w:drawing><wp:inline><wp:docPr id="1" name="✅"/></wp:inline></w:drawing></w:r>';
  assert.equal(forceEmojiColorFont(run), run, 'must not touch attribute values or non-w:t content');
});

test('postProcessDocx: emojiFont defaults to true — a checkmark run gets the font forced without an explicit option', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    buildMinimalDocx(docx, '<w:document><w:body><w:p><w:r><w:t xml:space="preserve">✅ fait</w:t></w:r></w:p></w:body></w:document>');
    postProcessDocx(docx);
    const document = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(document.includes('Segoe UI Emoji'));
  });
});

test('postProcessDocx: emojiFont: false opts out entirely', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    buildMinimalDocx(docx, '<w:document><w:body><w:p><w:r><w:t xml:space="preserve">✅ fait</w:t></w:r></w:p></w:body></w:document>');
    postProcessDocx(docx, { emojiFont: false });
    const document = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(!document.includes('Segoe UI Emoji'), 'emojiFont: false must not force any font');
    assert.ok(document.includes('✅ fait'), 'the emoji run must stay a single, unsplit run');
  });
});

// --- collapseAdjacentSectionBreaks / collapseTrailingLandscapeSection
// (spec §1.9/§2.3, "Lot 5" — ADR 0005's blank-page trap) ---
//
// Fixtures are the exact shape `md2nativedocx.lua` emits: a `<w:p>` whose
// only content is `<w:pPr><w:sectPr>...</w:sectPr></w:pPr>` — Pandoc itself
// never produces this shape (confirmed empirically, see the doc comment on
// these functions), so it is safe to treat it as unambiguously ours.

const PORTRAIT_SECTPR_PARA =
  '<w:p><w:pPr><w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
  '<w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>' +
  '</w:sectPr></w:pPr></w:p>';
const LANDSCAPE_SECTPR_PARA =
  '<w:p><w:pPr><w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' +
  '<w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>' +
  '</w:sectPr></w:pPr></w:p>';
const HEADER_AND_TABLE =
  '<w:p><w:pPr><w:pStyle w:val="Heading2" /></w:pPr><w:r><w:t>Table one</w:t></w:r></w:p>' +
  '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
const BOOKMARK_PAIR = '<w:bookmarkStart w:id="1" w:name="x" /><w:bookmarkEnd w:id="1" />';

test('collapseAdjacentSectionBreaks: no-op on a document with no sectPr-only paragraph', () => {
  const xml = `<w:document><w:body>${HEADER_AND_TABLE}<w:sectPr /></w:body></w:document>`;
  assert.equal(collapseAdjacentSectionBreaks(xml), xml);
});

test('collapseAdjacentSectionBreaks: deletes two directly-adjacent sectPr-only paragraphs, keeping the gap', () => {
  const xml =
    `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}${BOOKMARK_PAIR}${PORTRAIT_SECTPR_PARA}` +
    `${HEADER_AND_TABLE}<w:sectPr /></w:body></w:document>`;
  const out = collapseAdjacentSectionBreaks(xml);
  assert.ok(!out.includes('<w:sectPr>'), 'both synthetic sectPr paragraphs must be gone');
  assert.ok(out.includes(BOOKMARK_PAIR), 'the bookmark gap between them must be preserved');
  assert.equal((out.match(/Table one/g) ?? []).length, 2, 'both real Header+Table blocks must survive untouched');
});

test('collapseAdjacentSectionBreaks: does not touch a Header+Table sitting between two matches (regression: must not swallow real content)', () => {
  // Reproduces the bug found empirically: an early version's lazy capture
  // matched clear across an entire Header+Table block to reach a *later*
  // occurrence of the closing sequence, corrupting the document. Real
  // content between two sectPr-only paragraphs must block the collapse.
  const xml =
    `<w:document><w:body>${PORTRAIT_SECTPR_PARA}${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}` +
    `<w:sectPr /></w:body></w:document>`;
  const out = collapseAdjacentSectionBreaks(xml);
  assert.equal(out, xml, 'a real Header+Table between two sectPr paragraphs must prevent collapsing');
});

test('collapseAdjacentSectionBreaks: collapses a run of 3 contiguous pairs completely, not just pairwise', () => {
  const xml =
    `<w:document><w:body>${HEADER_AND_TABLE}` +
    `${LANDSCAPE_SECTPR_PARA}${PORTRAIT_SECTPR_PARA}${HEADER_AND_TABLE}` +
    `${LANDSCAPE_SECTPR_PARA}${PORTRAIT_SECTPR_PARA}${HEADER_AND_TABLE}` +
    `${LANDSCAPE_SECTPR_PARA}<w:sectPr /></w:body></w:document>`;
  const out = collapseAdjacentSectionBreaks(xml);
  assert.equal((out.match(/<w:sectPr>/g) ?? []).length, 1, 'only the final closing paragraph should remain');
  assert.equal((out.match(/Table one/g) ?? []).length, 3, 'all three real Header+Table blocks must survive');
});

test('collapseTrailingLandscapeSection: merges into a self-closed body-final sectPr and drops the paragraph', () => {
  const xml = `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:sectPr /></w:body></w:document>`;
  const out = collapseTrailingLandscapeSection(xml);
  assert.equal((out.match(/<w:sectPr/g) ?? []).length, 1, 'only one sectPr should remain');
  assert.match(out, /<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"\/>[\s\S]*<\/w:sectPr><\/w:body>/);
});

test('collapseTrailingLandscapeSection: merges into an already-populated body-final sectPr (Lot 1 page settings), overwriting it', () => {
  const xml =
    `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}` +
    '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:body></w:document>';
  const out = collapseTrailingLandscapeSection(xml);
  assert.ok(!out.includes('12240'), 'the old (now-superseded) body-final page size must be replaced, not kept alongside');
  assert.match(out, /orient="landscape"/);
});

test('collapseTrailingLandscapeSection: tolerates bookmark tags between the paragraph and the body-final sectPr', () => {
  const xml = `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}${BOOKMARK_PAIR}<w:sectPr /></w:body></w:document>`;
  const out = collapseTrailingLandscapeSection(xml);
  assert.ok(out.includes(BOOKMARK_PAIR));
  assert.match(out, /orient="landscape"/);
});

test('collapseTrailingLandscapeSection: no-op when real content follows the landscape section', () => {
  const xml =
    `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}` +
    `<w:p><w:r><w:t>After</w:t></w:r></w:p><w:sectPr /></w:body></w:document>`;
  assert.equal(collapseTrailingLandscapeSection(xml), xml);
});

test('postProcessDocx: collapses a trailing landscape table section end to end (no separate opt-in flag — always safe to run)', () => {
  withTempFiles((dir) => {
    const docx = join(dir, 'doc.docx');
    const documentXml = `<w:document><w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:sectPr /></w:body></w:document>`;
    buildMinimalDocx(docx, documentXml);
    postProcessDocx(docx);
    const document = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.equal((document.match(/<w:sectPr/g) ?? []).length, 1);
    assert.match(document, /orient="landscape"/);
  });
});

// A page-number footer is referenced by the body-final sectPr only (referenceDocBuilder.mjs's patchSectPr).
const FOOTER_REF = '<w:footerReference r:id="rId9" w:type="default" />';
const FINAL_WITH_FOOTER = `<w:sectPr>${FOOTER_REF}<w:pgSz w:w="11906" w:h="16838" /></w:sectPr>`;

test('collapseTrailingLandscapeSection: keeps the footer reference of the final section it merges into', () => {
  const out = collapseTrailingLandscapeSection(`<w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}${FINAL_WITH_FOOTER}</w:body>`);
  assert.equal((out.match(/<w:sectPr>/g) ?? []).length, 1);
  assert.match(out, /<w:sectPr><w:footerReference r:id="rId9" w:type="default" \/><w:pgSz w:w="16838"[^>]*w:orient="landscape"\/><w:pgMar[^>]*\/><\/w:sectPr><\/w:body>/);
});

test('collapseTrailingLandscapeSection: footnote properties and the section type stay before the page size (CT_SectPr order)', () => {
  // As Pandoc 3.14's own reference.docx writes the final section, whitespace included.
  const final = '<w:sectPr>\n  <w:footnotePr>\n    <w:numRestart w:val="eachSect" />\n  </w:footnotePr>\n  <w:type w:val="nextPage"/>\n  <w:cols w:space="720"/>\n</w:sectPr>';
  const out = collapseTrailingLandscapeSection(`<w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}${final}</w:body>`);
  assert.match(out, /<w:sectPr><w:footnotePr>[\s\S]*?<\/w:footnotePr><w:type w:val="nextPage"\/><w:pgSz w:w="16838"[^>]*w:orient="landscape"\/><w:pgMar[^>]*\/>\s*<w:cols w:space="720"\/>\s*<\/w:sectPr><\/w:body>/);
});

test('shareHeaderFooterReferences: the first section gets the final footer, so no page loses its number', () => {
  const xml = `<w:body>${HEADER_AND_TABLE}${PORTRAIT_SECTPR_PARA}${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:p/>${FINAL_WITH_FOOTER}</w:body>`;
  const out = shareHeaderFooterReferences(xml);
  const sections = out.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/g);
  assert.deepEqual(sections.map((s) => s.includes(FOOTER_REF)), [true, false, true]);
  assert.ok(sections[0].startsWith(`<w:sectPr>${FOOTER_REF}<w:pgSz`), 'references come first in CT_SectPr');
  assert.equal(shareHeaderFooterReferences(out), out, 'idempotent');
});

test('shareHeaderFooterReferences: a title page moves to the first section, so the last section\'s first page keeps its header', () => {
  const first = '<w:headerReference r:id="rId10" w:type="first" />';
  const final = `<w:sectPr>${FOOTER_REF}${first}<w:pgSz w:w="11906" w:h="16838" /><w:pgMar w:top="1440" /><w:titlePg /></w:sectPr>`;
  const xml = `<w:body>${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:p/>${final}</w:body>`;
  const sections = shareHeaderFooterReferences(xml).match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/g);
  assert.match(sections[0], /^<w:sectPr><w:footerReference [^>]*\/><w:headerReference [^>]*w:type="first" \/><w:pgSz [^>]*\/><w:pgMar [^>]*\/><w:titlePg\/><\/w:sectPr>$/);
  assert.ok(!sections[1].includes('titlePg'), 'the final section loses it');
  assert.ok(sections[1].includes(first), 'and keeps its references');
});

test('shareHeaderFooterReferences: no-op without a footer or without a section break', () => {
  const noFooter = `<w:body>${PORTRAIT_SECTPR_PARA}<w:p/><w:sectPr><w:pgSz w:w="11906" w:h="16838" /></w:sectPr></w:body>`;
  assert.equal(shareHeaderFooterReferences(noFooter), noFooter);
  const noBreak = `<w:body><w:p/>${FINAL_WITH_FOOTER}</w:body>`;
  assert.equal(shareHeaderFooterReferences(noBreak), noBreak);
});

test('collapseLeadingSectionBreak: a document opening on a landscape section gets no blank first page', () => {
  const xml = `<w:body>${BOOKMARK_PAIR}${PORTRAIT_SECTPR_PARA}${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:p/><w:sectPr /></w:body>`;
  assert.equal(collapseLeadingSectionBreak(xml), `<w:body>${BOOKMARK_PAIR}${HEADER_AND_TABLE}${LANDSCAPE_SECTPR_PARA}<w:p/><w:sectPr /></w:body>`);
  const middle = `<w:body><w:p/>${PORTRAIT_SECTPR_PARA}<w:p/></w:body>`;
  assert.equal(collapseLeadingSectionBreak(middle), middle);
});
