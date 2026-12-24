import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PANDOC_RELEASE } from '../packages/web/src/pandoc-release.mjs';

/**
 * Every place that names the Pandoc release this project runs. They have to agree: CI tests with one, the
 * extension downloads another, the site serves a third. The oldest supported Pandoc (3.1.3) is not one of them.
 */
const PLACES = [
  ['.devcontainer/setup.sh', /^PANDOC_VERSION="([\d.]+)"/gm],
  ['.github/workflows/ci.yml', /pandoc-version: '(?!3\.1\.3')([\d.]+)'/g],
  ['packages/vscode-extension/src/pandocProvisioner.ts', /PANDOC_VERSION = '([\d.]+)'/g],
  ['packages/vscode-extension/src/pandocProvisioner.ts', /asset: 'pandoc-([\d.]+)-/g],
  ['packages/vscode-extension/src/pandocProvisioner.ts', /binaryPathInArchive: 'pandoc-([\d.]+)[-/]/g],
  ['packages/vscode-extension/THIRD_PARTY_NOTICES.md', /jgm\/pandoc\/(?:releases\/download|tree|blob)\/([\d.]+)/g],
  ['scripts/build-odt-assets.mjs', /PANDOC_VERSION = '([\d.]+)'/g],
  ['packages/cli/assets/md2nativedocx.opendocument', /template \(Pandoc ([\d.]+)\)/g],
  ['docs/compliance/it-security.md', /browser converter use Pandoc (\d+(?:\.\d+)+)/g],
];

for (const [file, pattern] of PLACES) {
  test(`${file} names the Pandoc release the site serves (${pattern.source.slice(0, 24)}…)`, () => {
    const found = [...readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').matchAll(pattern)].map((m) => m[1]);
    assert.ok(found.length > 0, 'nothing matched: this file says it another way now, so update PLACES');
    assert.deepEqual([...new Set(found)], [PANDOC_RELEASE.version]);
  });
}

test("the site's own values are all of one release", () => {
  const { version, folder, assetUrl, sourceUrl } = PANDOC_RELEASE;
  assert.equal(folder, `pandoc/${version}`);
  assert.ok(assetUrl.endsWith(`/${version}/pandoc-${version}-wasm.zip`) && sourceUrl.endsWith(`/${version}.tar.gz`));
});
