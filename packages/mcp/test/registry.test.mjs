import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('server.json, read by the official MCP registry, names the package and version published on npm', () => {
  const server = json('../server.json');
  const pkg = json('../package.json');
  assert.equal(server.name, pkg.mcpName);
  assert.equal(server.version, pkg.version);
  assert.deepEqual(server.packages.map((p) => [p.identifier, p.version]), [[pkg.name, pkg.version]]);
  assert.ok(server.description.length <= 100, 'the registry refuses a longer description');
});
