import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'bin', 'md2nativedocx.mjs');

function runCli(args, opts = {}) {
  const result = spawnSync('node', [cli, ...args], { encoding: 'utf8', ...opts });
  return { code: result.status, out: result.stdout ?? '', err: result.stderr ?? '' };
}

test('cli converts a markdown file to a valid docx', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  // A merge-after-branch shape, not a plain A --> B: classifyTopology always
  // rejects this shape, so it reliably exercises the wpc:wpc/wps:wsp OOXML
  // path this test asserts on, regardless of what the SmartArt classifier
  // does or doesn't accept over time. A plain chain like `A --> B` now
  // dispatches to SmartArt instead (see md2nativedocx-core.mjs) — covered
  // separately in packages/cli/test/corpus.test.mjs.
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n  A --> C\n  B --> D\n  C --> D\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx]);
    assert.equal(code, 0, out);
    assert.ok(existsSync(docx));
    // The docx must be a valid ZIP containing the drawing fragment wrapped in
    // the schema-required w:p/w:drawing hierarchy (spec §5.3).
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], {
      encoding: 'utf8',
    });
    assert.ok(xml.includes('<wpc:wpc'));
    assert.ok(xml.includes('<w:drawing>'));
    // Inline, not anchored: the diagram flows with the text (spec §5.3).
    assert.ok(xml.includes('<wp:inline '));
    assert.ok(!xml.includes('<wp:anchor '));
    assert.ok(xml.includes('<a:graphicData '));
    assert.ok(xml.includes('<wpc:wpc '));
    // The shapes must be nested inside wpc:wpc, not a bare child of body.
    const wsp = xml.indexOf('<wps:wsp>');
    const wpc = xml.indexOf('<wpc:wpc ');
    assert.ok(wsp > wpc, 'wps:wsp must be nested inside wpc:wpc');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cli rejects a missing input file', () => {
  const { code } = runCli(['/nonexistent.md', '-o', '/tmp/out.docx']);
  assert.notEqual(code, 0);
});

test('cli rejects a path that escapes the working directory', () => {
  const { code, err } = runCli(['../../etc/passwd', '-o', '/tmp/out.docx']);
  // A usage error (2), as on the .pptx path, not a conversion failure (1).
  assert.equal(code, 2);
  assert.match(err, /escapes the working directory/);
});

test('cli prints usage on --help', () => {
  const { code, out } = runCli(['--help']);
  assert.equal(code, 0);
  assert.ok(out.includes('Usage'));
});

test('cli always writes a .log file next to the output, "Warnings: 0" on a clean export', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx]);
    assert.equal(code, 0, out);
    assert.ok(!out.includes('Warnings:'), 'no summary line expected on a clean export');
    const logPath = join(dir, 'doc.log');
    assert.ok(existsSync(logPath));
    const log = readFileSync(logPath, 'utf8');
    assert.ok(log.includes('Warnings: 0'));
    assert.ok(log.includes('No warnings.'));
    assert.ok(log.includes(`Input: ${md}`));
    assert.ok(log.includes(`Output: ${docx}`));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cli surfaces parser warnings: stdout summary + stderr + itemized in the .log file (spec §10)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n  click A "https://example.com"\n```\n');
  try {
    const { code, out, err } = runCli([md, '-o', docx]);
    assert.equal(code, 0, out);
    assert.match(out, /^Warnings: 1 \(see doc\.log\)$/m);
    assert.match(err, /^md2nativedocx: warning: /m);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.ok(log.includes('Warnings: 1'));
    assert.ok(/^- /m.test(log), 'expected an itemized warning line');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cli prints a note as an (info) line and logs it apart, never in the warning count', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n  B --> C\n  C --> A\n  C --> D\n```\n');
  try {
    const { code, out, err } = runCli([md, '-o', docx]);
    assert.equal(code, 0, out);
    assert.ok(!out.includes('Warnings:'), out);
    assert.match(err, /^md2nativedocx \(info\): diagram 1, line 3: Native shapes used \(/m);
    assert.doesNotMatch(err, /^md2nativedocx: warning: /m);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /^Warnings: 0$/m);
    assert.match(log, /^Notes \(nothing to fix\):\n- diagram 1, line 3: Native shapes used \(/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cli honours MD2NATIVEDOCX_REFERENCE_DOC when it points to a real file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  const customReferenceDoc = join(dir, 'custom-reference.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  copyFileSync(join(here, '..', 'assets', 'reference.docx'), customReferenceDoc);
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_REFERENCE_DOC: customReferenceDoc },
    });
    assert.equal(code, 0, out);
    assert.ok(existsSync(docx));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cli falls back to the bundled reference.docx when MD2NATIVEDOCX_REFERENCE_DOC does not exist', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_REFERENCE_DOC: join(dir, 'does-not-exist.docx') },
    });
    assert.equal(code, 0, out);
    assert.ok(existsSync(docx));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('MD2NATIVEDOCX_ENABLE_SMARTART=0 forces the wpc:wpc canvas fallback even for a SmartArt-eligible diagram', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  // A plain chain: SmartArt-eligible (see corpus.test.mjs), so this is
  // exactly the case the setting mirrored by this env var needs to override.
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n  B --> C\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_ENABLE_SMARTART: '0' },
    });
    assert.equal(code, 0, out);
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(xml.includes('<wpc:wpc '), 'expected the OOXML canvas fallback');
    assert.ok(!xml.includes('<dgm:relIds'), 'SmartArt must not be attempted when disabled');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 1: page/typography env vars reach the generated .docx end to end (export_customization_SPEC.md §1.1-1.8/1.14)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\nUn paragraphe de test.\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: {
        ...process.env,
        MD2NATIVEDOCX_PAGE_SIZE: 'Letter',
        MD2NATIVEDOCX_ORIENTATION: 'landscape',
        MD2NATIVEDOCX_MARGINS: 'narrow',
        MD2NATIVEDOCX_HEADING_FONT: 'Georgia',
        MD2NATIVEDOCX_BODY_FONT: 'Verdana',
        MD2NATIVEDOCX_FONT_SIZE: '13',
        MD2NATIVEDOCX_LINE_SPACING: '1.5',
        MD2NATIVEDOCX_JUSTIFY: 'both',
        MD2NATIVEDOCX_ACCENT_COLOR: 'FF0000',
      },
    });
    assert.equal(code, 0, out);
    // Pandoc re-serializes the sectPr it copies from the reference doc
    // (attribute order/spacing not preserved verbatim), so assert on the
    // sectPr as a whole rather than a fixed attribute order.
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    const sectPr = documentXml.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/)[0];
    assert.match(sectPr, /w:w="15840"/);
    assert.match(sectPr, /w:h="12240"/);
    assert.match(sectPr, /w:orient="landscape"/);
    assert.match(sectPr, /w:top="720"/);
    assert.match(sectPr, /w:right="720"/);
    assert.match(sectPr, /w:bottom="720"/);
    assert.match(sectPr, /w:left="720"/);
    const themeXml = execFileSync('unzip', ['-p', docx, 'word/theme/theme1.xml'], { encoding: 'utf8' });
    assert.ok(themeXml.includes('typeface="Georgia"'));
    assert.ok(themeXml.includes('typeface="Verdana"'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 1: a Letter-portrait-sized diagram is re-scaled to fit a smaller custom page/margins', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docxDefault = join(dir, 'default.docx');
  const docxNarrow = join(dir, 'narrow.docx');
  // A merge-after-branch shape (not SmartArt-eligible, see the first test in
  // this file) with long labels, big enough to actually hit the scale-down
  // path under a much smaller usable page area.
  writeFileSync(
    md,
    '# T\n\n```mermaid\ngraph TD\n' +
      '  A[Un noeud avec un long libelle] --> B[Un autre noeud avec un long libelle]\n' +
      '  A --> C[Encore un noeud avec un long libelle]\n' +
      '  B --> D[Dernier noeud avec un long libelle]\n  C --> D\n```\n',
  );
  try {
    assert.equal(runCli([md, '-o', docxDefault]).code, 0);
    const { code, out } = runCli([md, '-o', docxNarrow], {
      env: { ...process.env, MD2NATIVEDOCX_PAGE_SIZE: 'A4', MD2NATIVEDOCX_MARGINS: 'wide' },
    });
    assert.equal(code, 0, out);
    const extentOf = (docx) => {
      const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
      const [, cx] = xml.match(/<wp:extent cx="(\d+)"/);
      return Number(cx);
    };
    assert.ok(
      extentOf(docxNarrow) < extentOf(docxDefault),
      'a smaller usable page area (A4 + wide margins vs the Letter-portrait default) must produce a narrower diagram',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 3: MD2NATIVEDOCX_TOC generates a TOC placed after the H1 title, with auto-update-on-open set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(
    md,
    '# Rapport\n\n## Introduction\nTexte.\n\n## Conclusion\nTexte.\n',
  );
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_TOC: '1', MD2NATIVEDOCX_TOC_DEPTH: '2' },
    });
    assert.equal(code, 0, out);
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(documentXml.includes('docPartGallery'), 'expected a TOC field');
    assert.ok(
      documentXml.indexOf('Heading1') < documentXml.indexOf('docPartGallery'),
      'the TOC must be placed after the H1 title, not before it (spec §1.10)',
    );
    assert.match(documentXml, /TOC \\o &quot;1-2&quot;/, 'expected --toc-depth=2 to reach the field code');
    const settingsXml = execFileSync('unzip', ['-p', docx, 'word/settings.xml'], { encoding: 'utf8' });
    assert.match(settingsXml, /<w:updateFields w:val="true"\s*\/>/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 3: TOC auto-update still works with a custom reference document (settings.xml is Pandoc\'s own, not the template\'s)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  const customReferenceDoc = join(dir, 'custom-reference.docx');
  writeFileSync(md, '# Rapport\n\n## Introduction\nTexte.\n');
  copyFileSync(join(here, '..', 'assets', 'reference.docx'), customReferenceDoc);
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_REFERENCE_DOC: customReferenceDoc, MD2NATIVEDOCX_TOC: '1' },
    });
    assert.equal(code, 0, out);
    const settingsXml = execFileSync('unzip', ['-p', docx, 'word/settings.xml'], { encoding: 'utf8' });
    assert.match(settingsXml, /<w:updateFields w:val="true"\s*\/>/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 2: emoji color font is forced by default, opt-out via MD2NATIVEDOCX_EMOJI_FONT=0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docxDefault = join(dir, 'default.docx');
  const docxOptOut = join(dir, 'opt-out.docx');
  writeFileSync(md, '# T\n\nStatut : **✅ fait**, texte normal.\n');
  try {
    assert.equal(runCli([md, '-o', docxDefault]).code, 0);
    const defaultXml = execFileSync('unzip', ['-p', docxDefault, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(defaultXml.includes('Segoe UI Emoji'), 'default (no env var) must force the emoji font');
    assert.ok(defaultXml.includes('<w:t xml:space="preserve">✅️</w:t>'), 'the emoji must be split into its own run (with an explicit emoji-presentation selector appended, 2026-09-06)');
    assert.ok(defaultXml.includes('fait'), 'the surrounding bold text must survive unchanged');

    const { code } = runCli([md, '-o', docxOptOut], { env: { ...process.env, MD2NATIVEDOCX_EMOJI_FONT: '0' } });
    assert.equal(code, 0);
    const optOutXml = execFileSync('unzip', ['-p', docxOptOut, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(!optOutXml.includes('Segoe UI Emoji'), 'MD2NATIVEDOCX_EMOJI_FONT=0 must skip the font-forcing patch');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 1 fast-follow: MD2NATIVEDOCX_FOOTER_PAGE_NUMBER adds a working page-number footer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\nUn paragraphe.\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_FOOTER_PAGE_NUMBER: '1' },
    });
    assert.equal(code, 0, out);
    const listing = execFileSync('unzip', ['-l', docx], { encoding: 'utf8' });
    assert.ok(listing.includes('word/footer1.xml'));
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(documentXml.includes('<w:footerReference'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 5: MD2NATIVEDOCX_LANDSCAPE_TABLES wraps a title+table pair in its own landscape section, end to end', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(
    md,
    '# Intro\n\nParagraphe avant.\n\n## Section title before table\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n# After\n\nParagraphe apres.\n',
  );
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_LANDSCAPE_TABLES: '1' },
    });
    assert.equal(code, 0, out);
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    // Exactly the "middle of the document, real content on both sides" case
    // from ADR 0005's spike: 3 sections (portrait/landscape/portrait), no
    // blank-page cleanup needed since neither trap condition applies here.
    const sectPrCount = (documentXml.match(/<w:sectPr/g) ?? []).length;
    assert.equal(sectPrCount, 3, 'expected 3 sections: intro (portrait), table (landscape), after (portrait)');
    const landscapeCount = (documentXml.match(/w:orient="landscape"/g) ?? []).length;
    assert.equal(landscapeCount, 1, 'only the table\'s own section should be landscape');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 5: a table that is the last block in the document gets no trailing blank page (ADR 0005 trap)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# Intro\n\nParagraphe avant.\n\n## Table one\n\n| a | b |\n|---|---|\n| 1 | 2 |\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_LANDSCAPE_TABLES: '1' },
    });
    assert.equal(code, 0, out);
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    // Without the postprocess.mjs collapse, this would be 3 sections (the
    // 3rd an empty, blank-page-producing one) — see ADR 0005 and
    // collapseTrailingLandscapeSection's tests.
    const sectPrCount = (documentXml.match(/<w:sectPr/g) ?? []).length;
    assert.equal(sectPrCount, 2, 'expected exactly 2 sections: intro (portrait), table (landscape, now the body-final one)');
    assert.match(documentXml, /<w:sectPr><w:pgSz[^>]*w:orient="landscape"[^>]*\/>[\s\S]*<\/w:body>/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 5: two adjacent title+table pairs merge into one continuous landscape section (ADR 0005 trap)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(
    md,
    '# Intro\n\nParagraphe avant.\n\n## Table one\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n## Table two\n\n| c | d |\n|---|---|\n| 3 | 4 |\n',
  );
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_LANDSCAPE_TABLES: '1' },
    });
    assert.equal(code, 0, out);
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    // Without the adjacent-pair collapse, this would be 4 sections with an
    // empty (blank-page) one wedged between the two tables.
    const sectPrCount = (documentXml.match(/<w:sectPr/g) ?? []).length;
    assert.equal(sectPrCount, 2, 'expected exactly 2 sections: intro (portrait), both tables together (landscape)');
    assert.ok(documentXml.indexOf('Table one') < documentXml.indexOf('Table two'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 5: off by default — no MD2NATIVEDOCX_LANDSCAPE_TABLES means no section break at all', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# Intro\n\nParagraphe avant.\n\n## Section title\n\n| a | b |\n|---|---|\n| 1 | 2 |\n');
  try {
    assert.equal(runCli([md, '-o', docx]).code, 0);
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.equal((documentXml.match(/<w:sectPr/g) ?? []).length, 1, 'expected only the document\'s own single final sectPr');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Lot 1: layout/typography options are ignored (with an info note, not a counted warning) when a custom reference doc is set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  const customReferenceDoc = join(dir, 'custom-reference.docx');
  writeFileSync(md, '# T\n\nUn paragraphe.\n');
  copyFileSync(join(here, '..', 'assets', 'reference.docx'), customReferenceDoc);
  try {
    const { code, out, err } = runCli([md, '-o', docx], {
      env: {
        ...process.env,
        MD2NATIVEDOCX_REFERENCE_DOC: customReferenceDoc,
        MD2NATIVEDOCX_PAGE_SIZE: 'A4',
        MD2NATIVEDOCX_ORIENTATION: 'landscape',
      },
    });
    assert.equal(code, 0, out);
    assert.match(err, /md2nativedocx \(info\): page\/typography options are ignored/);
    assert.ok(!out.includes('Warnings:'), 'the info note must not be counted as a warning');
    const documentXml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(documentXml.includes('<w:sectPr />'), "the custom reference doc's own (empty) sectPr must be untouched");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- Word compatibility check (ADR 0007 part D, MD2NATIVEDOCX_OXML_VALIDATOR_DLL) ---

test('Word compatibility check: not run (and not counted as a failure) when MD2NATIVEDOCX_OXML_VALIDATOR_DLL is unset', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx]);
    assert.equal(code, 0, out);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /--- Word compatibility check ---\nNot checked \(md2nativedocx\.wordCompatibilityCheck is off/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Word compatibility check: an unreachable MD2NATIVEDOCX_DOTNET_BIN degrades gracefully, never fails the export', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
  try {
    const { code, out } = runCli([md, '-o', docx], {
      env: {
        ...process.env,
        MD2NATIVEDOCX_DOTNET_BIN: join(dir, 'no-such-dotnet-binary'),
        MD2NATIVEDOCX_OXML_VALIDATOR_DLL: join(dir, 'no-such-validator.dll'),
      },
    });
    assert.equal(code, 0, out);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /--- Word compatibility check ---\nNot checked \(could not run:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Word compatibility check: reports 0 errors for a clean export when dotnet + the validator DLL are available', (t) => {
  try {
    execFileSync('dotnet', ['--version'], { stdio: 'pipe' });
  } catch {
    t.skip('dotnet SDK not found on PATH — see AGENTS.md → "Diagnosing \'Word won\'t open the file\'"');
    return;
  }

  const validatorProject = join(here, '..', '..', '..', 'scripts', 'oxml-validator');
  const buildDir = mkdtempSync(join(tmpdir(), 'md2nativedocx-oxmlvalidator-build-'));
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  try {
    execFileSync('dotnet', ['publish', validatorProject, '--no-self-contained', '-c', 'Release', '-o', buildDir, '-p:UseAppHost=false'], {
      stdio: 'pipe',
    });
    const dllPath = join(buildDir, 'oxmlvalidator.dll');
    assert.ok(existsSync(dllPath), 'expected dotnet publish to produce oxmlvalidator.dll');

    const md = join(dir, 'doc.md');
    const docx = join(dir, 'doc.docx');
    writeFileSync(md, '# T\n\n```mermaid\ngraph TD\n  A --> B --> C --> A\n```\n');
    const { code, out } = runCli([md, '-o', docx], {
      env: { ...process.env, MD2NATIVEDOCX_ENABLE_SMARTART: '1', MD2NATIVEDOCX_OXML_VALIDATOR_DLL: dllPath },
    });
    assert.equal(code, 0, out);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /--- Word compatibility check ---\nDiagrams and charts \(written by md2nativedocx\): no schema error found/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(buildDir, { recursive: true, force: true });
  }
});

test('R1.1: export refuses (exit 2) while Word holds the target open, and leaves it byte-identical', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cli-lock-'));
  try {
    writeFileSync(join(dir, 'doc.md'), '# Hi\n');
    writeFileSync(join(dir, 'flux_arcs.docx'), 'ORIGINAL');
    writeFileSync(join(dir, '~$ux_arcs.docx'), '');
    const { code, err } = runCli(['doc.md', '-o', 'flux_arcs.docx'], { cwd: dir });
    assert.equal(code, 2);
    assert.match(err, /flux_arcs\.docx is open in Word/);
    assert.equal(readFileSync(join(dir, 'flux_arcs.docx'), 'utf8'), 'ORIGINAL');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- Script/CI contract (2026-11-19): fail early and loudly instead of a misleading success. ---

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const SIMPLE_MD = '# T\n\n```mermaid\ngraph TD\n  A --> B\n```\n';

test('cli --version prints the CLI package version', () => {
  const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8'));
  const { code, out } = runCli(['--version']);
  assert.equal(code, 0);
  assert.equal(out.trim(), pkg.version);
});

test('cli refuses an unsupported output extension before converting, and writes nothing', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, SIMPLE_MD);
    for (const name of ['report.rtf', 'report']) {
      const { code, err } = runCli([md, '-o', join(dir, name)]);
      assert.equal(code, 2, err);
      assert.match(err, /Unsupported output extension/);
      assert.ok(!existsSync(join(dir, name)));
      assert.ok(!existsSync(join(dir, 'report.log')));
    }
  });
});

test('cli accepts an upper-case .DOCX output', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, SIMPLE_MD);
    const { code, err } = runCli([md, '-o', join(dir, 'OUT.DOCX')]);
    assert.equal(code, 0, err);
  });
});

test('cli refuses an output that is the input file, however it is spelled', () => {
  withDir((dir) => {
    const src = join(dir, 'same.docx');
    writeFileSync(src, SIMPLE_MD);
    const { code, err } = runCli(['same.docx', '-o', './same.docx'], { cwd: dir });
    assert.equal(code, 2, err);
    assert.match(err, /overwrite the input/);
    assert.equal(readFileSync(src, 'utf8'), SIMPLE_MD);
  });
});

test('cli --reference-doc that does not exist fails without writing a document', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, SIMPLE_MD);
    const { code, err } = runCli([md, '-o', join(dir, 'doc.docx'), '--reference-doc', join(dir, 'missing.docx')]);
    assert.equal(code, 2, err);
    assert.match(err, /Reference document not found/);
    assert.ok(!existsSync(join(dir, 'doc.docx')));
  });
});

test('cli --reference-doc of the wrong kind for the output fails', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    const tpl = join(dir, 'tpl.odt');
    writeFileSync(md, SIMPLE_MD);
    writeFileSync(tpl, 'x');
    const { code, err } = runCli([md, '-o', join(dir, 'doc.docx'), '--reference-doc', tpl]);
    assert.equal(code, 2, err);
    assert.match(err, /must be a \.docx file/);
  });
});

test('cli --reference-doc is applied: a style only the template has reaches the output', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    const tpl = join(dir, 'corporate.docx');
    const docx = join(dir, 'doc.docx');
    writeFileSync(md, SIMPLE_MD);
    // The bundled template plus one style no other template has: it must reach the output.
    const zip = new AdmZip(join(here, '..', 'assets', 'reference.docx'));
    const styles = zip.readAsText('word/styles.xml').replace(
      '</w:styles>',
      '<w:style w:type="paragraph" w:customStyle="1" w:styleId="CorporateMarker"><w:name w:val="Corporate Marker"/></w:style></w:styles>',
    );
    zip.updateFile('word/styles.xml', Buffer.from(styles, 'utf8'));
    zip.writeZip(tpl);
    const { code, err } = runCli([md, '-o', docx, '--reference-doc', tpl]);
    assert.equal(code, 0, err);
    assert.match(new AdmZip(docx).readAsText('word/styles.xml'), /w:styleId="CorporateMarker"/);
  });
});

test('cli warns (log + count) when MD2NATIVEDOCX_REFERENCE_DOC points nowhere, and still exports', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, SIMPLE_MD);
    const env = { ...process.env, MD2NATIVEDOCX_REFERENCE_DOC: join(dir, 'gone.docx') };
    const { code, err } = runCli([md, '-o', join(dir, 'doc.docx')], { env });
    assert.equal(code, 0, err);
    assert.match(err, /reference document not found/);
    assert.match(readFileSync(join(dir, 'doc.log'), 'utf8'), /^Warnings: [1-9]/m);
  });
});

test('cli --toc adds a table of contents field', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    const docx = join(dir, 'doc.docx');
    writeFileSync(md, SIMPLE_MD);
    const { code, err } = runCli([md, '-o', docx, '--toc']);
    assert.equal(code, 0, err);
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(xml.includes('docPartGallery'), 'expected a TOC field');
    assert.match(xml, /TOC \\o/);
  });
});

test('cli --no-smartart draws as shapes the flowchart that would be SmartArt', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    writeFileSync(md, '```mermaid\nflowchart LR\n  a[One] --> b[Two] --> c[Three]\n```\n');
    for (const [name, flags] of /** @type {Array<[string, string[]]>} */ ([['smartart', []], ['shapes', ['--no-smartart']]])) {
      const docx = join(dir, `${name}.docx`);
      const { code, err } = runCli([md, '-o', docx, ...flags]);
      assert.equal(code, 0, err);
      const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
      assert.equal(xml.includes('<dgm:relIds'), name === 'smartart');
      assert.equal(xml.includes('<wps:wsp'), name === 'shapes');
    }
  });
});

test('cli keeps the document and exits 0 when only the log cannot be written', () => {
  withDir((dir) => {
    const md = join(dir, 'doc.md');
    const docx = join(dir, 'doc.docx');
    writeFileSync(md, SIMPLE_MD);
    mkdirSync(join(dir, 'doc.log'));
    const { code, err } = runCli([md, '-o', docx]);
    assert.equal(code, 0, err);
    assert.match(err, /export log could not be written/);
    assert.ok(existsSync(docx));
  });
});

// Landscape page for a flowchart too small to read (layout.landscapeDiagrams).
const WIDE_CHART = [
  '```mermaid',
  'flowchart LR',
  'A[Request received] --> B[Documents checked] --> C{File complete?}',
  'C -->|yes| D[Technical review] --> H[Service started]',
  'C -->|no| I[Applicant reminded] --> B',
  '```',
].join('\n');
const LONG_TEXT = 'A paragraph long enough to stay where it is. '.repeat(10);

/** Convert `markdown` with the CLI; the sections of `document.xml` in order, each with the text it holds. */
function sectionsOf(markdown, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, markdown);
  try {
    const { code, out, err } = runCli([md, '-o', docx], { env: { ...process.env, MD2NATIVEDOCX_ENABLE_SMARTART: '0', ...env } });
    assert.equal(code, 0, out);
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(!xml.includes('md2n-landscape'), 'the bridge marker must not reach the document');
    const parts = xml.split(/(<w:sectPr>[\s\S]*?<\/w:sectPr>)/);
    const sections = [];
    for (let i = 1; i < parts.length; i += 2) sections.push({ content: parts[i - 1], landscape: parts[i].includes('w:orient="landscape"') });
    return { sections, err };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const ON = { MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS: '1' };

test('landscape diagrams: the heading and short lead-in move with the diagram; longer text stays', () => {
  const { sections } = sectionsOf(`# Intro\n\n${LONG_TEXT}\n\n## Circuit\n\nThe circuit:\n\n${WIDE_CHART}\n\n## After\n\n${LONG_TEXT}\n`, ON);
  assert.deepEqual(sections.map((s) => s.landscape), [false, true, false]);
  assert.match(sections[1].content, /Circuit[\s\S]*The circuit:[\s\S]*<wp:inline/);
  assert.ok(!sections[1].content.includes('A paragraph long enough'));
});

test('landscape diagrams: little text between two diagrams keeps one section, long text splits them', () => {
  const together = sectionsOf(`${LONG_TEXT}\n\n${WIDE_CHART}\n\nOne short sentence.\n\n## Variant\n\n${WIDE_CHART}\n\n${LONG_TEXT}\n`, ON);
  assert.deepEqual(together.sections.map((s) => s.landscape), [false, true, false]);
  const apart = sectionsOf(`${LONG_TEXT}\n\n${WIDE_CHART}\n\n${LONG_TEXT}\n\n${WIDE_CHART}\n\n${LONG_TEXT}\n`, ON);
  assert.deepEqual(apart.sections.map((s) => s.landscape), [false, true, false, true, false]);
});

test('landscape diagrams: a captioned diagram takes its caption into its landscape section', () => {
  const captioned = WIDE_CHART.replace('```mermaid', '```{.mermaid #fig:circuit caption="The circuit"}');
  const { sections } = sectionsOf(`${LONG_TEXT}

${captioned}

${LONG_TEXT}
`, ON);
  assert.deepEqual(sections.map((s) => s.landscape), [false, true, false]);
  assert.match(sections[1].content, /<wp:inline[\s\S]*SEQ Figure[\s\S]*The circuit/);
  assert.ok(!sections[2].content.includes('The circuit'));
});

test('landscape diagrams: a diagram in a list or a quote stays where it is', () => {
  const indented = WIDE_CHART.replace(/\n/g, '\n  ');
  const quoted = WIDE_CHART.replace(/\n/g, '\n> ');
  const { sections } = sectionsOf(`- item\n\n  ${indented}\n\n> ${quoted}\n`, ON);
  assert.equal(sections.length, 1);
});

test('landscape diagrams: off by default, with a warning that says when the option would help', () => {
  const { sections, err } = sectionsOf(`${LONG_TEXT}\n\n${WIDE_CHART}\n`);
  assert.equal(sections.length, 0, 'only the empty final section Pandoc writes');
  assert.match(err, /A landscape page would make it readable \([\d.]+ pt\): turn on the landscapeDiagrams option/);
});

test('landscape diagrams: nothing to offer on a landscape document', () => {
  const { sections, err } = sectionsOf(`${LONG_TEXT}\n\n${WIDE_CHART}\n`, { ...ON, MD2NATIVEDOCX_ORIENTATION: 'landscape' });
  assert.equal(sections.length, 1);
  assert.doesNotMatch(err, /landscapeDiagrams/);
});

test('--lang sets the document language; a value that is not a tag is a usage error (exit 2), nothing written', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-cli-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, 'Bonjour.\n');
  try {
    const bad = runCli([md, '-o', docx, '--lang', 'fr_FR']);
    assert.equal(bad.code, 2, bad.err);
    assert.match(bad.err, /Invalid document language "fr_FR"/);
    assert.ok(!existsSync(docx));
    const badEnv = runCli([md, '-o', docx], { env: { ...process.env, MD2NATIVEDOCX_LANG: 'x' } });
    assert.equal(badEnv.code, 2, badEnv.err);

    const { code, err } = runCli([md, '-o', docx, '--lang', 'fr-FR'], { env: { ...process.env, MD2NATIVEDOCX_LANG: 'de-DE' } });
    assert.equal(code, 0, err);
    assert.match(new AdmZip(docx).readAsText('word/styles.xml'), /<w:lang\b[^>]*\sw:val="fr-FR"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
