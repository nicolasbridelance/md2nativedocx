import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extensionSbom } from './extension-sbom.mjs';
import { renderNotices } from './third-party-licenses.mjs';

const notices = (...packages) => renderNotices('Intro.', packages.map(([name, version]) => ({ name, version, license: 'MIT', text: 'text 1.0 (MIT)' })));

test('the SBOM lists each bundled package once, under its registry', () => {
  const sbom = extensionSbom([
    { file: 'vendor.txt', text: notices(['adm-zip', '0.6.3'], ['@nodable/entities', '3.1.0']) },
    { file: 'preview.txt', text: notices(['adm-zip', '0.6.3']) },
    { file: 'oxml-validator.txt', text: notices(['DocumentFormat.OpenXml', '3.5.1']) },
  ], '1.2.3');
  assert.equal(sbom.metadata.component.version, '1.2.3');
  assert.deepEqual(sbom.components.map(({ purl }) => purl).sort(), [
    'pkg:npm/%40nodable/entities@3.1.0', 'pkg:npm/adm-zip@0.6.3', 'pkg:nuget/DocumentFormat.OpenXml@3.5.1',
  ]);
});
