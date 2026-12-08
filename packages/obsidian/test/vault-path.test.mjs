import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vaultRelativePath } from '../src/vault-path.mjs';

test('a path is resolved from the note folder', () => {
  assert.equal(vaultRelativePath('pic.png', 'notes/n.md'), 'notes/pic.png');
  assert.equal(vaultRelativePath('./att/pic.png', 'notes/n.md'), 'notes/att/pic.png');
  assert.equal(vaultRelativePath('../pic.png', 'notes/n.md'), 'pic.png');
  assert.equal(vaultRelativePath('a\\b.png', 'n.md'), 'a/b.png');
});

test('a path that climbs out of the vault is no path', () => {
  assert.equal(vaultRelativePath('../pic.png', 'n.md'), null);
  assert.equal(vaultRelativePath('../../../../etc/passwd', 'notes/n.md'), null);
});

test('an absolute path stays inside the vault', () => {
  // `/etc/passwd` and `C:/x` are vault paths here (`etc/passwd`, `C:/x`): the vault holds no such file.
  assert.equal(vaultRelativePath('/etc/passwd', 'n.md'), 'etc/passwd');
});
