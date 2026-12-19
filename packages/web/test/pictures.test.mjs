import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPictureFile, mentions, namesFile, pictureAddresses, pictureFinder, pictureMarkdown, placePictures, readPictures } from '../src/pictures.mjs';
import { PICTURE_LIMITS } from '../../cli/src/pictureCheck.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');

// Node has no FileReader: the page's way to a data: address.
globalThis.FileReader ??= /** @type {any} */ (
  class {
    async readAsDataURL(/** @type {Blob} */ blob) {
      this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;
      this.onload();
    }
  }
);

test('pictureFinder: by name, then by the folders in common', () => {
  const find = pictureFinder(['plan.png', 'doc/a/logo.png', 'doc/b/logo.png', 'Été 1.JPG', 'doc/plan.png']);
  for (const source of ['plan.png', './plan.png', 'img/plan.png', '../x/PLAN.png', 'C:\\x\\plan.png', 'file:///C:/x/plan.png', 'plan.png?raw=true']) assert.equal(find(source), 0, source);
  assert.equal(find('doc/plan.png'), 4);
  assert.equal(find('a/logo.png'), 1);
  assert.equal(find('../b/logo.png'), 2);
  assert.equal(find('%C3%89t%C3%A9%201.jpg'), 3);
  assert.equal(find('E\u0301te\u0301 1.jpg'), 3, 'accents written as two characters');
  for (const source of ['other.png', 'lan.png', 'https://example.com/plan.png', '//host/plan.png', 'data:image/png;base64,plan.png', '', '100%.png']) assert.equal(find(source), -1, source);
});

test('namesFile, isPictureFile, mentions', () => {
  assert.ok(namesFile('a.png') && namesFile('C:\\a.png') && namesFile('file:///a.png'));
  assert.ok(!namesFile('http://x/a.png') && !namesFile('//x/a.png') && !namesFile('data:,x') && !namesFile(''));
  assert.ok(isPictureFile('a.SVG') && isPictureFile('x', 'image/png') && !isPictureFile('a.md'));
  assert.ok(mentions('![](img/mon%20plan.png)', 'dossier/Mon plan.png') && mentions('![](<mon plan.png>)', 'mon plan.png'));
  assert.ok(!mentions('texte', 'plan.png'));
  const written = pictureMarkdown(['x/plan (1).png', 'b.png']);
  assert.equal(written, '![](plan%20%281%29.png)\n\n![](b.png)');
  assert.ok(mentions(written, 'plan (1).png'));
});

test('readPictures: the bytes decide, within the limits', async () => {
  const bomb = Buffer.from(PNG);
  bomb.writeUInt32BE(30_000, 16);
  bomb.writeUInt32BE(30_000, 20);
  const file = (/** @type {string} */ name, /** @type {Buffer} */ bytes) => ({ path: `d/${name}`, file: new File([bytes], name), fromFolder: false });
  const files = [file('ok.png', PNG), file('key.png', Buffer.from('-----BEGIN KEY')), file('a.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), file('bomb.png', bomb)];
  const { pictures, refused } = await readPictures(files, 0);
  assert.deepEqual(pictures.map(({ path, address }) => [path, address]), [['d/ok.png', `data:image/png;base64,${PNG.toString('base64')}`]]);
  assert.deepEqual(refused, ['key.png', 'a.svg', 'bomb.png']);
  assert.deepEqual((await readPictures(files.slice(0, 1), PICTURE_LIMITS.totalBytes)).refused, ['ok.png'], 'past the total');
});

test('placePictures: names of this project, one file for a picture shown twice, the missing ones told', async () => {
  const image = (/** @type {string} */ source) => ({ t: 'Image', c: [['', [], []], [], [source, '']] });
  const ast = { blocks: [{ t: 'Para', c: [image('../i/a.png'), image('a.png'), image('reference.docx'), image('https://x/a.png')] }] };
  const { resources, missing } = await placePictures(ast, [{ path: 'a.png', data: new Blob([PNG], { type: 'image/png' }) }]);
  assert.deepEqual(Object.keys(resources), ['md2n-picture-0.png']);
  assert.deepEqual(ast.blocks[0].c.map((el) => el.c[2][0]), ['md2n-picture-0.png', 'md2n-picture-0.png', 'reference.docx', 'https://x/a.png']);
  assert.deepEqual(missing, ['reference.docx']);
});

test('pictureAddresses: a given picture, a missing one, nothing for the web', () => {
  const address = pictureAddresses(['a.png']);
  assert.equal(address('img/a.png'), 'md2n-picture:0');
  assert.match(address('"><script>.mp4') ?? '', /^md2n-missing:[0-9a-f]+$/);
  assert.equal(address('https://example.com/a.png'), undefined);
});
