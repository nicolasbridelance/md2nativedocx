#!/usr/bin/env node
/**
 * The software bill of materials (CycloneDX) of the packaged VS Code extension, written from the license notices
 * its build generates (`scripts/third-party-licenses.mjs`): they list what the bundles really contain, which
 * `npm sbom` cannot see once esbuild has merged it.
 *
 *   node scripts/extension-sbom.mjs <dist/licenses> <extension version> <output.json>
 */
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The notices of the .NET validator: its packages come from NuGet, every other file's from npm. */
const NUGET_NOTICES = 'oxml-validator.txt';
const RULE = '-'.repeat(78);
const HEADING = /^(\S+) (\d\S*) \(([^)]+)\)$/;

/**
 * The packages a notices file names, as CycloneDX components.
 * @param {string} notices the text `renderNotices()` wrote
 * @param {'npm' | 'nuget'} type
 */
export function componentsOf(notices, type) {
  const lines = notices.split(/\r?\n/);
  const components = [];
  for (let i = 1; i < lines.length - 1; i += 1) {
    const heading = lines[i - 1] === RULE && lines[i + 1] === RULE ? HEADING.exec(lines[i]) : null;
    if (!heading) continue;
    const [, name, version, license] = heading;
    const purl = `pkg:${type}/${name.replace(/^@/, '%40')}@${version}`;
    components.push({ type: 'library', 'bom-ref': purl, name, version, licenses: [{ license: { id: license } }], purl });
  }
  return components;
}

/**
 * @param {Array<{ file: string, text: string }>} notices every notices file of the extension
 * @param {string} version the extension's
 */
export function extensionSbom(notices, version) {
  const components = new Map();
  for (const { file, text } of notices) {
    for (const component of componentsOf(text, file === NUGET_NOTICES ? 'nuget' : 'npm')) components.set(component.purl, component);
  }
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: `urn:uuid:${randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      component: { type: 'application', 'bom-ref': 'md2nativedocx-vscode', name: 'md2nativedocx.md2nativedocx', version, licenses: [{ license: { id: 'CC0-1.0' } }] },
    },
    components: [...components.values()].sort((a, b) => a.purl.localeCompare(b.purl)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, version, output] = process.argv.slice(2);
  if (!dir || !version || !output) {
    console.error('Usage: node scripts/extension-sbom.mjs <dist/licenses> <extension version> <output.json>');
    process.exit(1);
  }
  const files = readdirSync(dir).filter((file) => file.endsWith('.txt'));
  const sbom = extensionSbom(files.map((file) => ({ file, text: readFileSync(join(dir, file), 'utf8') })), version);
  if (sbom.components.length === 0) {
    console.error(`No package found in the notices of ${dir}`);
    process.exit(1);
  }
  writeFileSync(output, `${JSON.stringify(sbom, null, 2)}\n`);
  console.log(`${output}: ${sbom.components.length} components`);
}
