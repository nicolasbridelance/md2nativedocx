// The unscoped `md2nativedocx` package (packages/cli/alias) is published with the CLI, at the same version, and
// depends on exactly that version: these tests fail the release that bumps one without the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8'));
const cli = read('../package.json');
const alias = read('../alias/package.json');

test('the md2nativedocx alias has the CLI version and depends on exactly it', () => {
  assert.equal(alias.name, 'md2nativedocx');
  assert.equal(alias.version, cli.version);
  assert.deepEqual(alias.dependencies, { [cli.name]: cli.version });
  assert.deepEqual(alias.bin, cli.bin);
});

test('the md2nativedocx alias runs the CLI with the same arguments', () => {
  const bin = fileURLToPath(new URL('../alias/bin/md2nativedocx.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [bin, '--version'], { encoding: 'utf8' });
  assert.equal(out.trim(), cli.version);
});
