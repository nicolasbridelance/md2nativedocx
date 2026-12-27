#!/usr/bin/env node
/**
 * Puts the CLI into the plugin for AI agents, inside its skill's folder, and gives the plugin the CLI's version.
 *
 *   npm run build && npm run build:plugin
 *
 * Claude Code, Codex and `npx skills add` install the plugin straight from this repository, so the result is
 * committed. Run it in the commit that changes the CLI's version: CI fails when the two versions differ
 * (`scripts/plugin.test.mjs`) and, for a version not on npm yet, when the copy is not what the sources give.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vendorCli } from './vendor-cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'plugin', 'skills', 'md2nativedocx', 'cli');
const { version } = await vendorCli({ outDir, licensesDir: join(outDir, 'licenses') });
// The derived .odt template is BSD-3-Clause: its notice travels with it.
writeFileSync(join(outDir, 'licenses', 'opendocument-template.md'), readFileSync(join(root, 'packages', 'cli', 'THIRD_PARTY_NOTICES.md'), 'utf8').replace(/\r\n/g, '\n'));

// Agents update an installed plugin only when its version changes.
// Two manifests: Claude's, and the Agent Plugins one OpenAI reads (ChatGPT, Codex).
for (const path of ['.claude-plugin/plugin.json', 'plugin.json']) {
  const manifest = join(root, 'plugin', path);
  writeFileSync(manifest, readFileSync(manifest, 'utf8').replace(/("version": ")[^"]+/, `$1${version}`));
}
console.log(`Plugin ready with the CLI ${version}`);
