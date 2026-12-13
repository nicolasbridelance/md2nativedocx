import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/**
 * The `.mjs` sources are neither linted nor type-checked, and the bundler lets an undefined name through: one left by
 * a refactoring kept the site's live preview empty for two days (2026-12-11). TypeScript finds them; its other
 * remarks are not asked for here.
 */
test('no source uses a name that exists nowhere', () => {
  const files = readdirSync(join(ROOT, 'packages'))
    .flatMap((name) => ['src', 'bin', 'preview'].map((dir) => join(ROOT, 'packages', name, dir)))
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir, { recursive: true }).map((file) => join(dir, String(file))))
    .filter((file) => file.endsWith('.mjs'));
  assert.ok(files.length > 50);
  const program = ts.createProgram(files, {
    allowJs: true,
    checkJs: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: ['node'],
  });
  const CANNOT_FIND_NAME = new Set([2304, 2552, 18004]); // also with a suggestion, and as a shorthand property
  const undefinedNames = program
    .getSourceFiles()
    .filter((source) => source.fileName.endsWith('.mjs') && !source.fileName.includes('node_modules'))
    .flatMap((source) => program.getSemanticDiagnostics(source))
    .filter((d) => CANNOT_FIND_NAME.has(d.code) && d.file)
    .filter((d) => !/'(?:Word|Office)'/.test(ts.flattenDiagnosticMessageText(d.messageText, ' '))) // Office.js, loaded by the add-in's page
    .map((d) => `${relative(ROOT, d.file.fileName)}:${d.file.getLineAndCharacterOfPosition(d.start ?? 0).line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  assert.deepEqual(undefinedNames, []);
});
