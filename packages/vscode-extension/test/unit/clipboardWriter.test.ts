import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canWriteHtmlClipboard, cfHtml, writeHtmlClipboard, ClipboardWriteError } from '../../src/clipboardWriter';

function offsets(buffer: Buffer): Record<string, number> {
  const header = buffer.toString('latin1', 0, 200);
  const out: Record<string, number> = {};
  for (const key of ['StartHTML', 'EndHTML', 'StartFragment', 'EndFragment']) out[key] = Number(new RegExp(`${key}:(\\d{10})`).exec(header)?.[1]);
  return out;
}

test('CF_HTML offsets point, in UTF-8 bytes, at the document and at the fragment', () => {
  const html = '<html><head><style>p{}</style></head><body>\n<!--StartFragment-->\n<p>Début é 中</p>\n<!--EndFragment-->\n</body></html>';
  const buffer = cfHtml(html);
  const o = offsets(buffer);
  assert.equal(buffer.toString('utf8', o.StartHTML, o.EndHTML), html);
  assert.equal(o.EndHTML, buffer.length);
  assert.equal(buffer.toString('utf8', o.StartFragment, o.EndFragment), '\n<p>Début é 中</p>\n');
});

test('without markers, the body becomes the fragment', () => {
  const buffer = cfHtml('<html><body><p>x</p></body></html>');
  const o = offsets(buffer);
  assert.equal(buffer.toString('utf8', o.StartFragment, o.EndFragment), '<p>x</p>');
  assert.match(buffer.toString('utf8', o.StartHTML), /^<html><body><!--StartFragment--><p>x<\/p><!--EndFragment--><\/body><\/html>$/);
});

test('Linux has no route, and says so', async () => {
  assert.equal(canWriteHtmlClipboard('linux'), false);
  assert.equal(canWriteHtmlClipboard('win32'), true);
  await assert.rejects(writeHtmlClipboard('<p>x</p>', 'x', 'linux'), ClipboardWriteError);
});
