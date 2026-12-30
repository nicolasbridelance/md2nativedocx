import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderDiagram } from '@md2nativedocx/core';
import { type DeckPackage, measureFragment, placeDiagrams } from '../src/deck-diagrams.js';
import { holdsOnlyDiagrams } from '../src/markdown-blocks.js';

const fragment = (text: string): string => renderDiagram(text, { smartArt: false, nativeCharts: false }).fragment;
const FLOW = fragment('graph LR\n A[Fish & chips] --> B["<b>"]');

function deck(parts: Record<string, string>): DeckPackage & { parts: Map<string, string> } {
  const map = new Map(Object.entries(parts));
  return {
    parts: map,
    names: () => [...map.keys()],
    readText: (n) => map.get(n) ?? '',
    write: (n, c) => void map.set(n, c),
    remove: (n) => void map.delete(n),
  };
}

const picture = (descr: string, rel: string): string =>
  `<p:pic><p:nvPicPr><p:cNvPr descr="${descr}" id="0" name="Picture 1" /></p:nvPicPr><p:blipFill><a:blip r:embed="${rel}" /></p:blipFill>` +
  '<p:spPr><a:xfrm><a:off x="1000000" y="2000000" /><a:ext cx="6000000" cy="3000000" /></a:xfrm></p:spPr></p:pic>';
const slide = (body: string): string => `<p:sld><p:spTree><p:cNvPr id="1" name="" />${body}<p:cNvPr id="1" name="TextBox 3" /></p:spTree></p:sld>`;
const rels = (...ids: Array<[string, string]>): string =>
  `<Relationships>${ids.map(([id, target]) => `<Relationship Id="${id}" Target="../media/${target}" />`).join('')}</Relationships>`;
const TYPES = '<Types><Default Extension="png" ContentType="image/png" /><Default Extension="xml" ContentType="application/xml" /></Types>';

test('a placeholder becomes shapes inside its box, and leaves no trace', () => {
  const pkg = deck({
    '[Content_Types].xml': TYPES,
    'ppt/slides/slide1.xml': slide(picture('md2n-x-1.png', 'rId2')),
    'ppt/slides/_rels/slide1.xml.rels': rels(['rId2', 'image1.png']),
    'ppt/media/image1.png': '',
  });
  const result = placeDiagrams(pkg, new Map([['md2n-x-1.png', FLOW]]));
  const xml = pkg.readText('ppt/slides/slide1.xml');
  assert.deepEqual(result.missing, []);
  assert.equal(result.slideCount, 1);
  assert.doesNotMatch(xml, /<p:pic>|md2n-x/);
  assert.match(xml, /Fish &amp; chips/);
  assert.equal(pkg.parts.has('ppt/media/image1.png'), false);
  assert.doesNotMatch(pkg.readText('ppt/slides/_rels/slide1.xml.rels'), /rId2/);
  assert.doesNotMatch(pkg.readText('[Content_Types].xml'), /png/);
  const ids = [...xml.matchAll(/<p:cNvPr[^>]*?\sid="(\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `ids must differ: ${ids.join(' ')}`);
  const [, x, y, cx, cy] = /<p:grpSpPr><a:xfrm><a:off x="(\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/.exec(xml) ?? [];
  assert.ok(Number(x) >= 1000000 && Number(x) + Number(cx) <= 7000001);
  assert.ok(Number(y) >= 2000000 && Number(y) + Number(cy) <= 5000001);
});

test("a picture of the document is never taken for a placeholder, and keeps its part", () => {
  const pkg = deck({
    '[Content_Types].xml': TYPES,
    'ppt/slides/slide1.xml': slide(picture('photo.png', 'rId2') + picture('md2n-x-1.png', 'rId3') + picture('see md2n-x-1.png', 'rId4')),
    'ppt/slides/_rels/slide1.xml.rels': rels(['rId2', 'image1.png'], ['rId3', 'image2.png'], ['rId4', 'image1.png']),
    'ppt/media/image1.png': '',
    'ppt/media/image2.png': '',
  });
  placeDiagrams(pkg, new Map([['md2n-x-1.png', FLOW]]));
  assert.equal(pkg.readText('ppt/slides/slide1.xml').split('<p:pic>').length, 3);
  assert.equal(pkg.parts.has('ppt/media/image1.png'), true);
  assert.equal(pkg.parts.has('ppt/media/image2.png'), false);
  assert.match(pkg.readText('[Content_Types].xml'), /png/);
});

test('a placeholder that is on no slide is reported', () => {
  const pkg = deck({ '[Content_Types].xml': TYPES, 'ppt/slides/slide1.xml': slide('') });
  assert.deepEqual(placeDiagrams(pkg, new Map([['md2n-x-1.png', FLOW]])).missing, ['md2n-x-1.png']);
});

test('measures a drawing: its size, its smallest text, its title', () => {
  const measure = measureFragment(fragment('---\ntitle: Fish & chips\n---\ngraph LR\n A --> B'));
  assert.ok(measure.extent.cx > 0 && measure.extent.cy > 0);
  assert.ok(measure.minTextPt > 5 && measure.minTextPt < 20);
  assert.equal(measure.title, 'Fish & chips');
});

test('tells a Markdown of diagrams only from an ordinary document', () => {
  const flow = '```mermaid\ngraph LR\n A --> B\n```\n';
  for (const only of [flow, `# T\n\n${flow}\n---\n\n## U\n\n${flow}`, `---\ntitle: x\n---\n\n${flow}`, `<!-- a\nb -->\n${flow}`, `<!-- a --># T\n${flow}`, `\`\`\`{.mermaid #fig:x}\ngraph LR\n\`\`\`\n`]) {
    assert.equal(holdsOnlyDiagrams(only), true, only);
  }
  for (const more of [`Text.\n\n${flow}`, `${flow}\n- item\n`, `${flow}\n\`\`\`js\n1\n\`\`\`\n`, `| a |\n|---|\n\n${flow}`, `<!-- a --> text\n${flow}`]) {
    assert.equal(holdsOnlyDiagrams(more), false, more);
  }
});
