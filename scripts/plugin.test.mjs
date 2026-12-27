import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const file = (path) => new URL(`../${path}`, import.meta.url);
const version = (path) => JSON.parse(readFileSync(file(path), 'utf8')).version;

test('the plugin carries the current CLI, under its version (npm run build:plugin)', () => {
  const cli = version('packages/cli/package.json');
  assert.equal(version('plugin/skills/md2nativedocx/cli/package.json'), cli);
  assert.equal(version('plugin/.claude-plugin/plugin.json'), cli);
});

test('the two manifests agree, and the OpenAI listing stays within its limits', () => {
  const read = (path) => JSON.parse(readFileSync(file(path), 'utf8'));
  const { $schema, extensions, ...shared } = read('plugin/plugin.json');
  assert.match($schema, /agent-plugins\.org/);
  assert.deepEqual(shared, read('plugin/.claude-plugin/plugin.json'));
  const listing = extensions['com.openai'].interface;
  assert.ok(listing.displayName.length <= 30 && listing.shortDescription.length <= 30);
  assert.ok(listing.defaultPrompt.length <= 3 && listing.defaultPrompt.every((prompt) => prompt.length <= 128));
  assert.ok(existsSync(file(`plugin/${listing.logo}`)) && existsSync(file(`plugin/${listing.composerIcon}`)));
});

test('the skill runs the CLI it carries and downloads nothing', () => {
  const skill = readFileSync(file('plugin/skills/md2nativedocx/SKILL.md'), 'utf8');
  assert.doesNotMatch(skill, /\bnpx\b/);
  assert.match(skill, /cli\/bin\/md2nativedocx\.mjs/);
  assert.ok(existsSync(file('plugin/skills/md2nativedocx/cli/bin/md2nativedocx.mjs')));
});
