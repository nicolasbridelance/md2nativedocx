import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tarCommand } from '../../src/systemTar';

test("Windows' own tar is used by its full path, whatever PATH holds", () => {
  const root = mkdtempSync(join(tmpdir(), 'md2nativedocx-tar-test-'));
  try {
    assert.equal(tarCommand('win32', root), 'tar', 'no System32 tar (before Windows 10 1803)');
    mkdirSync(join(root, 'System32'));
    writeFileSync(join(root, 'System32', 'tar.exe'), '');
    assert.equal(tarCommand('win32', root), join(root, 'System32', 'tar.exe'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  assert.equal(tarCommand('linux', '/anything'), 'tar');
});
