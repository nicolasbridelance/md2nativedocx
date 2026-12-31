import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { readSourcePart, sourceMark, sourcePart, withSourceControls } from '../packages/cli/src/word/diagram-source.mjs';

/**
 * `docs/interfaces.md` says what 1.0.0 freezes (ADR 0023, §E.5). It is compared here with the code, both ways, so that an
 * interface never changes without the document, and the version number it calls for, being thought of.
 */

const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
const read = (file) => readFileSync(path(file), 'utf8').replace(/\r\n/g, '\n');

const sections = read('docs/interfaces.md').split(/^## /m);
const section = (start) => {
  const found = sections.find((s) => s.startsWith(start));
  assert.ok(found, `docs/interfaces.md has no section "${start}"`);
  return found;
};
/** The rows of a section's tables, as cells. */
const rows = (text) => text.split('\n').filter((l) => l.startsWith('| ')).map((l) => l.slice(2, -2).split(' | '));
const code = (text) => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const sorted = (list) => [...new Set(list)].sort();

test('command line: each form takes the options listed for it', () => {
  const parsers = {
    docx: 'packages/cli/bin/md2nativedocx.mjs',
    pptx: 'packages/cli/src/pptxExport.mjs',
    drawio: 'packages/cli/src/drawioExport.mjs',
    read: 'packages/cli/src/docxToMarkdown.mjs',
    merge: 'packages/cli/src/mergeCli.mjs',
    check: 'packages/cli/src/checkDocx.mjs',
  };
  const everywhere = ['--output', '--help', '--version'];
  const listed = rows(section('1. ')).filter(([option]) => /^`--?[a-z]/.test(option));
  for (const [form, file] of Object.entries(parsers)) {
    const taken = [...read(file).matchAll(/\ba === '(--[a-z-]+)'/g)].map((m) => m[1]).filter((o) => !everywhere.includes(o));
    assert.ok(taken.length > 0, `no option found in ${file}: its parser is written another way now, so update this test`);
    const said = listed.filter(([, forms]) => forms.split(/[ ,(]+/).includes(form)).map(([option]) => code(option)[0].split(' ')[0]).filter((o) => o !== '-o');
    assert.deepEqual(sorted(said), sorted(taken), `options of the form "${form}" (${file})`);
  }
});

test('command line: the environment variables', () => {
  const names = (text) => [...text.matchAll(/\bMD2NATIVEDOCX_[A-Z][A-Z_]*/g)].map((m) => m[0]);
  const listed = rows(section('1. ')).flatMap(([name]) => names(name));
  assert.deepEqual(sorted(listed), sorted(names(read('packages/cli/src/envOptions.mjs') + read('packages/cli/src/wordCheck.mjs'))));
});

test('VS Code settings: names, values and defaults', () => {
  const { contributes } = JSON.parse(read('packages/vscode-extension/package.json'));
  const settings = [contributes.configuration].flat().flatMap((group) => Object.entries(group.properties));
  const actual = settings.map(([name, s]) => [
    `\`${name}\``,
    s.enum ? s.enum.map((v) => `\`${v}\``).join(', ') : s.minimum === undefined ? s.type : `${s.type}, ${s.minimum} to ${s.maximum}`,
    `\`${JSON.stringify(s.default)}\``,
  ]);
  assert.deepEqual(rows(section('2. ')).filter(([name]) => name.startsWith('`')), actual);
});

const CONVERT = path('packages/cli/src/convert.d.mts');
const CORE = path('packages/core/src/index.ts');
const program = ts.createProgram([CONVERT, CORE], {
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  target: ts.ScriptTarget.ES2022,
  strict: true,
  noEmit: true,
  types: ['node'],
});
const checker = program.getTypeChecker();
/** Above this many values, a field's are left to its type: every new diagram type would be a line to change here. */
const VALUES_MAX = 10;
const optional = (symbol) => (symbol.flags & ts.SymbolFlags.Optional ? '?' : '');

/** What a module exports, by name, each as the document writes it. */
function exportsOf(file) {
  const described = new Map();
  for (const exported of checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file)))) {
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    described.set(exported.name, () => describe(exported.name, symbol));
  }
  return described;
}

/** The literals of a union, or none. */
const literals = (type) => {
  const parts = (type.isUnion() ? type.types : [type]).filter((t) => !(t.flags & ts.TypeFlags.Undefined));
  return parts.length <= VALUES_MAX && parts.every((t) => t.isStringLiteral()) ? parts.map((t) => `\`${t.value}\``).sort() : [];
};

function describe(name, symbol) {
  const members = (type, inherited) =>
    type
      .getProperties()
      .filter((p) => inherited || !['name', 'message', 'stack', 'cause'].includes(p.name))
      .map((p) => {
        const values = literals(checker.getTypeOfSymbol(p));
        return `\`${p.name}${optional(p)}\`${values.length > 0 ? ` (${values.join(', ')})` : ''}`;
      })
      .join(', ');
  if (symbol.flags & ts.SymbolFlags.Class) return `- \`${name}\`, an \`Error\`: ${members(checker.getDeclaredTypeOfSymbol(symbol), false)}`;
  if (symbol.flags & ts.SymbolFlags.Interface) return `- \`${name}\`: ${members(checker.getDeclaredTypeOfSymbol(symbol), true)}`;
  if (symbol.flags & ts.SymbolFlags.TypeAlias) {
    const values = literals(checker.getDeclaredTypeOfSymbol(symbol));
    return `- \`${name}\`${values.length > 0 ? `: ${values.join(', ')}` : ''}`;
  }
  const [signature] = checker.getTypeOfSymbol(symbol).getCallSignatures();
  if (!signature) return `- \`${name}\``;
  const parameters = signature.parameters.map((p) => `${p.name}${checker.isOptionalParameter(p.valueDeclaration) ? '?' : ''}`);
  return `- \`${name}(${parameters.join(', ')})\``;
}

for (const [title, file, whole] of [['3. ', CONVERT, true], ['4. ', CORE, false]]) {
  test(`the exports of section ${title}(${whole ? 'all of them' : 'those listed'})`, () => {
    const actual = exportsOf(file);
    const listed = section(title).split('\n').filter((l) => l.startsWith('- `'));
    const nameOf = (line) => /^- `(\w+)/.exec(line)[1];
    for (const line of listed) {
      assert.ok(actual.has(nameOf(line)), `${nameOf(line)} is not exported any more`);
      assert.equal(line, actual.get(nameOf(line))());
    }
    if (whole) assert.deepEqual(sorted(listed.map(nameOf)), sorted(actual.keys()));
  });
}

test('the kept diagram text has the form written down', () => {
  const [part, tag] = [...section('5. ').matchAll(/```xml\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  const id = '0123456789abcdef';
  const source = 'flowchart LR\n  a["R & D"] --> b';
  assert.equal(sourcePart(id, source), part);
  assert.deepEqual(readSourcePart(part), { id, source });
  assert.ok(withSourceControls(`<w:p></w:p>${sourceMark(id)}`, (key) => key).includes(tag));
});
