import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withFreshLists } from '../src/fresh-lists.mjs';

const NUMBERING =
  '<w:numbering><w:abstractNum w:abstractNumId="990"><w:nsid w:val="A990" /><w:lvl w:ilvl="0"/></w:abstractNum>' +
  '<w:abstractNum w:abstractNumId="99411"><w:nsid w:val="A99411"/></w:abstractNum><w:num w:numId="1001"><w:abstractNumId w:val="99411" /></w:num></w:numbering>';
const identities = (/** @type {string} */ xml) => [...xml.matchAll(/<w:nsid w:val="([^"]*)"/g)].map((m) => m[1]);

test('each insertion gives its lists identities of their own', () => {
  const all = [...identities(withFreshLists(NUMBERING)), ...identities(withFreshLists(NUMBERING))];
  assert.equal(new Set(all).size, 4);
  for (const id of all) assert.match(id, /^[0-9A-F]{8}$/);
});

test('nothing but the identities changes', () => {
  assert.equal(withFreshLists(NUMBERING, () => 0), NUMBERING.replace('"A990"', '"00000000"').replace('"A99411"', '"00000000"'));
});
