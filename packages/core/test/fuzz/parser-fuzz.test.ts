import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { parseMermaid } from '../../src/parser/index.js';
import { layout } from '../../src/layout/layout.js';
import { translateToOoxml } from '../../src/translator/ooxml-translator.js';
import { renderDiagramOdf } from '../../src/render-diagram-odf.js';
import { buildDrawioFile, renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { renderDiagram } from '../../src/render-diagram.js';
import { parsePlantUmlClass } from '../../src/diagrams/plantuml/class-parser.js';
import { parsePlantUmlEr } from '../../src/diagrams/plantuml/er-parser.js';

/**
 * Property-based tests on the untrusted-input boundary (AGENTS.md Security
 * table: "Untested untrusted input"). The parser is the most exposed boundary,
 * since input may be AI-generated on someone else's behalf.
 */

// Arbitrary "hostile" text: any printable ASCII, including XML-significant
// characters, quotes, angle brackets, and control-ish separators.
// `unit: 'binary'` also yields C0 controls, U+FFFE/U+FFFF and lone surrogates,
// which XML 1.0 forbids even as character references.
const hostileText = fc.oneof(fc.string({ maxLength: 40 }), fc.string({ unit: 'binary', maxLength: 40 }));

// Arbitrary node ids (must be alphanumeric/underscore/dash to be valid).
const nodeId = fc.stringMatching(/^[A-Za-z0-9_-]{1,12}$/);

// Parse XML with DTD and external entities disabled (AGENTS.md rule #5).
function assertWellFormedXml(xml: string): void {
  // Minimal well-formedness check: balanced tags and no raw `<`/`>` in text.
  // We rely on the translator's escaping (rule #2) to guarantee this.
  assert.ok(
    // eslint-disable-next-line no-control-regex -- matching control characters is the whole point
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(xml),
    'character forbidden in XML 1.0',
  );
  const stack: string[] = [];
  const re = /<(\/?)([A-Za-z0-9:_-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    if (m[0].startsWith('<')) {
      const closing = m[1] === '/';
      const selfClosing = m[4] === '/';
      const name = m[2]!;
      if (selfClosing) continue;
      if (closing) {
        const top = stack.pop();
        assert.equal(top, name, `mismatched closing tag </${name}>`);
      } else {
        stack.push(name);
      }
    } else {
      // Text content must not contain raw `<` or `>`.
      assert.ok(!m[5]!.includes('<'), 'raw < in text content');
      assert.ok(!m[5]!.includes('>'), 'raw > in text content');
    }
  }
  assert.equal(stack.length, 0, 'unclosed tags remain');
}

test('property: parser never throws on arbitrary hostile text', () => {
  fc.assert(
    fc.property(fc.array(hostileText, { minLength: 0, maxLength: 20 }), (lines) => {
      const input = lines.join('\n');
      // Must not throw; must return a well-formed AST.
      const { ast, warnings } = parseMermaid(input);
      assert.ok(Array.isArray(ast.nodes));
      assert.ok(Array.isArray(ast.edges));
      assert.ok(Array.isArray(ast.subgraphs));
      assert.ok(Array.isArray(warnings));
    }),
    { numRuns: 500 },
  );
});

test('property: translator output is always well-formed XML (no raw injection)', () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          id: nodeId,
          label: hostileText,
          shape: fc.constantFrom('rect', 'roundRect', 'stadium', 'diamond', 'cylinder', 'ellipse'),
        }),
        { minLength: 1, maxLength: 8 },
      ),
      (nodes) => {
        const lines = ['graph TD'];
        for (const n of nodes) lines.push(`${n.id}["${n.label}"]`);
        const { ast } = parseMermaid(lines.join('\n'));
        const xml = translateToOoxml(ast, layout(ast));
        // The output must be well-formed XML regardless of hostile labels.
        assertWellFormedXml(xml);
      },
    ),
    { numRuns: 200 },
  );
});

test('property: every node id in the AST has a layout box', () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.record({ id: nodeId, label: hostileText }),
        { minLength: 1, maxLength: 10 },
      ),
      (nodes) => {
        const lines = ['graph TD'];
        for (const n of nodes) lines.push(`${n.id}["${n.label}"]`);
        const { ast } = parseMermaid(lines.join('\n'));
        const result = layout(ast);
        for (const n of ast.nodes) {
          assert.ok(result.nodes[n.id], `missing layout box for node ${n.id}`);
          assert.ok(result.nodes[n.id]!.width > 0);
          assert.ok(result.nodes[n.id]!.height > 0);
        }
      },
    ),
    { numRuns: 200 },
  );
});

test('property: ODF output is always well-formed XML, with no hostile markup (AGENTS.md rules 2 and 3)', () => {
  fc.assert(
    fc.property(
      fc.array(fc.record({ id: nodeId, label: hostileText, edge: hostileText }), { minLength: 1, maxLength: 8 }),
      hostileText,
      (nodes, title) => {
        const lines = ['graph TD', `subgraph S["${title}"]`];
        nodes.forEach((n, i) => {
          lines.push(`${n.id}["${n.label}"]`);
          if (i > 0) lines.push(`${nodes[i - 1]!.id} -->|${n.edge}| ${n.id}`);
        });
        lines.push('end');
        const { fragment, automaticStyles } = renderDiagramOdf(lines.join('\n'), { idPrefix: 'f' });
        assertWellFormedXml(fragment);
        for (const style of automaticStyles) assertWellFormedXml(style);
        const all = fragment + automaticStyles.join('');
        for (const element of ['office:scripts', 'event-listener', 'text:a', 'draw:a', 'draw:image', 'draw:object']) {
          assert.ok(!all.includes(`<${element}`), element);
        }
      },
    ),
    { numRuns: 200 },
  );
});

test('property: a .drawio file is always well-formed XML, and no label reaches draw.io as live HTML (ADR 0020)', () => {
  const decode = (text: string): string =>
    text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
  fc.assert(
    fc.property(
      fc.array(fc.record({ id: nodeId, label: hostileText, edge: hostileText }), { minLength: 1, maxLength: 8 }),
      hostileText,
      hostileText,
      (nodes, title, pageName) => {
        const lines = ['graph TD', `subgraph S["${title}"]`];
        nodes.forEach((n, i) => {
          lines.push(`${n.id}["${n.label}"]`);
          if (i > 0) lines.push(`${nodes[i - 1]!.id} -->|${n.edge}| ${n.id}`);
        });
        lines.push('end');
        const { page } = renderDiagramDrawio(lines.join('\n'), { fallbackPageName: pageName });
        const file = buildDrawioFile([page]);
        assertWellFormedXml(file.replace(/^<\?xml[^>]*\?>\n/, ''));
        // draw.io renders `value` (html=1) as HTML once the XML parser has decoded it: only <b>, <i>, <br>.
        for (const m of file.matchAll(/ value="([^"]*)"/g)) {
          for (const tag of decode(m[1]!).matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)) {
            assert.ok(['b', 'i', 'br'].includes(tag[1]!), `<${tag[1]}> would reach draw.io's HTML renderer`);
          }
        }
        // Outside the texts (which may say anything, escaped), nothing that makes draw.io open or run something.
        const structure = file.replace(/ (?:value|name)="[^"]*"/g, '');
        for (const forbidden of ['link', 'UserObject', '<object', 'placeholders', 'stencil(', 'image', 'data:', 'javascript:', 'http']) {
          assert.ok(!structure.includes(forbidden), forbidden);
        }
      },
    ),
    { numRuns: 300 },
  );
});

test('property: a class diagram\'s .drawio page is well-formed, and no text reaches draw.io as live HTML (ADR 0020)', () => {
  const decode = (text: string): string =>
    text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
  const classLine = fc.oneof(
    fc.tuple(nodeId, hostileText).map(([id, label]) => `class ${id.replace(/-/g, '_')}["${label.replace(/["\n\r]/g, '')}"]`),
    fc.tuple(nodeId, fc.constantFrom('+', '-', '#', '~', ''), hostileText).map(([id, vis, text]) => `${id.replace(/-/g, '_')} : ${vis}${text.replace(/[\n\r]/g, '')}`),
    fc
      .tuple(nodeId, fc.constantFrom('<|--', '*--', 'o--', '-->', '--', '..>', '..|>', '..', '<|--|>'), nodeId, hostileText, hostileText)
      .map(([a, arrow, b, card, label]) => `${a.replace(/-/g, '_')} "${card.replace(/["\n\r]/g, '')}" ${arrow} ${b.replace(/-/g, '_')} : ${label.replace(/[\n\r]/g, '')}`),
    fc.tuple(nodeId, hostileText).map(([id, text]) => `note for ${id.replace(/-/g, '_')} "${text.replace(/["\n\r]/g, '')}"`),
    fc.tuple(nodeId, hostileText).map(([id, text]) => `${id.replace(/-/g, '_')} --() ${text.replace(/[^A-Za-z0-9_]/g, '') || 'I'}`),
    fc.tuple(nodeId, hostileText).map(([id, text]) => `<<${text.replace(/[<>\n\r]/g, '')}>> ${id.replace(/-/g, '_')}`),
    fc.tuple(nodeId, hostileText).map(([id, css]) => `style ${id.replace(/-/g, '_')} fill:${css.replace(/[\n\r]/g, '')}`),
  );
  fc.assert(
    fc.property(fc.array(classLine, { minLength: 1, maxLength: 12 }), hostileText, (lines, ns) => {
      const source = ['classDiagram', `namespace N${ns.replace(/[^A-Za-z0-9_]/g, '')} {`, ...lines.slice(0, 2), '}', ...lines.slice(2)].join('\n');
      const { page } = renderDiagramDrawio(source);
      const file = buildDrawioFile([page]);
      assertWellFormedXml(file.replace(/^<\?xml[^>]*\?>\n/, ''));
      for (const m of file.matchAll(/ value="([^"]*)"/g)) {
        for (const tag of decode(m[1]!).matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)) {
          assert.ok(['b', 'i', 'br'].includes(tag[1]!), `<${tag[1]}> would reach draw.io's HTML renderer`);
        }
      }
      const structure = file.replace(/ (?:value|name)="[^"]*"/g, '');
      for (const forbidden of ['link', 'UserObject', '<object', 'placeholders', 'stencil(', 'image', 'data:', 'javascript:', 'http']) {
        assert.ok(!structure.includes(forbidden), forbidden);
      }
      // Read in `structure`, texts removed: a label such as `x=` is written `value="x="`, not a coordinate.
      for (const m of structure.matchAll(/ (x|y|width|height)="([^"]*)"/g)) assert.ok(Number.isFinite(Number(m[2])), m[0]);
    }),
    { numRuns: 300 },
  );
});

test('property: a state diagram\'s .drawio page is well-formed, and no text reaches draw.io as live HTML (ADR 0020)', () => {
  const decode = (text: string): string =>
    text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
  const line = (text: string): string => text.replace(/[\n\r]/g, ' ');
  const id = nodeId.map((n) => n.replace(/-/g, '_'));
  const stateLine = fc.oneof(
    fc.tuple(id, hostileText).map(([a, label]) => `state "${line(label).replace(/"/g, '')}" as ${a}`),
    fc.tuple(id, hostileText).map(([a, label]) => `${a} : ${line(label)}`),
    fc.tuple(fc.oneof(id, fc.constant('[*]')), fc.oneof(id, fc.constant('[*]')), hostileText).map(([a, b, label]) => `${a} --> ${b} : ${line(label)}`),
    fc.tuple(id, fc.constantFrom('choice', 'fork', 'join')).map(([a, kind]) => `state ${a} <<${kind}>>`),
    fc.tuple(fc.constantFrom('left', 'right'), id, hostileText).map(([side, a, text]) => `note ${side} of ${a} : ${line(text)}`),
    fc.tuple(id, hostileText).map(([a, css]) => `style ${a} fill:${line(css)}`),
    fc.constant('--'),
  );
  fc.assert(
    fc.property(fc.array(stateLine, { minLength: 1, maxLength: 12 }), id, (lines, outer) => {
      const source = ['stateDiagram-v2', `state ${outer} {`, ...lines.slice(0, 5), '}', ...lines.slice(5)].join('\n');
      const { page } = renderDiagramDrawio(source);
      const file = buildDrawioFile([page]);
      assertWellFormedXml(file.replace(/^<\?xml[^>]*\?>\n/, ''));
      for (const m of file.matchAll(/ value="([^"]*)"/g)) {
        for (const tag of decode(m[1]!).matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)) {
          assert.ok(['b', 'i', 'br'].includes(tag[1]!), `<${tag[1]}> would reach draw.io's HTML renderer`);
        }
      }
      const structure = file.replace(/ (?:value|name)="[^"]*"/g, '');
      for (const forbidden of ['link', 'UserObject', '<object', 'placeholders', 'stencil(', 'image', 'data:', 'javascript:', 'http']) {
        assert.ok(!structure.includes(forbidden), forbidden);
      }
      // Read in `structure`, texts removed: a label such as `x=` is written `value="x="`, not a coordinate.
      for (const m of structure.matchAll(/ (x|y|width|height)="([^"]*)"/g)) assert.ok(Number.isFinite(Number(m[2])), m[0]);
    }),
    { numRuns: 300 },
  );
});

test('property: an ER diagram\'s .drawio page is well-formed, and no text reaches draw.io as live HTML (ADR 0020)', () => {
  const decode = (text: string): string =>
    text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
  const line = (text: string): string => text.replace(/[\n\r]/g, ' ');
  const id = nodeId.map((n) => n.replace(/-/g, '_'));
  const end = fc.constantFrom('||', '|o', '}o', '}|');
  const erLine = fc.oneof(
    fc.tuple(id, end, fc.constantFrom('--', '..'), id, hostileText).map(([a, e, shaft, b, label]) => `${a} ${e}${shaft}o{ ${b} : "${line(label).replace(/"/g, '')}"`),
    fc.tuple(id, hostileText).map(([a, label]) => `${a}["${line(label).replace(/"/g, '')}"]`),
    fc.tuple(id, hostileText, hostileText).map(([a, type, name]) => `${a} {\n${line(type)} ${line(name)} PK\n}`),
    fc.tuple(id, hostileText).map(([a, css]) => `style ${a} fill:${line(css)}`),
  );
  fc.assert(
    fc.property(fc.array(erLine, { minLength: 1, maxLength: 12 }), id, (lines, outer) => {
      const source = ['erDiagram', `subgraph ${outer}`, ...lines.slice(0, 5), 'end', ...lines.slice(5)].join('\n');
      const { page } = renderDiagramDrawio(source);
      const file = buildDrawioFile([page]);
      assertWellFormedXml(file.replace(/^<\?xml[^>]*\?>\n/, ''));
      for (const m of file.matchAll(/ value="([^"]*)"/g)) {
        for (const tag of decode(m[1]!).matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)) {
          assert.ok(['b', 'i', 'br'].includes(tag[1]!), `<${tag[1]}> would reach draw.io's HTML renderer`);
        }
      }
      const structure = file.replace(/ (?:value|name)="[^"]*"/g, '');
      for (const forbidden of ['link', 'UserObject', '<object', 'placeholders', 'stencil(', 'image', 'data:', 'javascript:', 'http']) {
        assert.ok(!structure.includes(forbidden), forbidden);
      }
      // Read in `structure`, texts removed: a label such as `x=` is written `value="x="`, not a coordinate.
      for (const m of structure.matchAll(/ (x|y|width|height)="([^"]*)"/g)) assert.ok(Number.isFinite(Number(m[2])), m[0]);
    }),
    { numRuns: 300 },
  );
});

test('property: a sequence diagram\'s .drawio page is well-formed, and no text reaches draw.io as live HTML (ADR 0020)', () => {
  const decode = (text: string): string =>
    text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
  const line = (text: string): string => text.replace(/[\n\r]/g, ' ');
  const id = nodeId.map((n) => n.replace(/-/g, '_'));
  const seqLine = fc.oneof(
    fc.tuple(id, fc.constantFrom('->>', '-->>', '->>+', '-->>-', '-x', '--)', '<<->>', '->>()'), id, hostileText).map(([a, arrow, b, text]) => `${a}${arrow}${b}: ${line(text)}`),
    fc.tuple(fc.constantFrom('participant', 'actor', 'create participant'), id, hostileText).map(([kind, a, label]) => `${kind} ${a} as ${line(label)}`),
    fc.tuple(fc.constantFrom('left of', 'right of', 'over'), id, hostileText).map(([side, a, text]) => `Note ${side} ${a}: ${line(text)}`),
    fc.tuple(fc.constantFrom('loop', 'alt', 'rect', 'else', 'box'), hostileText).map(([kind, text]) => `${kind} ${line(text)}`),
    fc.tuple(fc.constantFrom('activate', 'deactivate', 'destroy'), id).map(([kind, a]) => `${kind} ${a}`),
    fc.constantFrom('end', 'autonumber'),
  );
  fc.assert(
    fc.property(fc.array(seqLine, { minLength: 1, maxLength: 12 }), id, (lines, outer) => {
      const source = ['sequenceDiagram', `title ${outer}`, ...lines].join('\n');
      const { page } = renderDiagramDrawio(source);
      const file = buildDrawioFile([page]);
      assertWellFormedXml(file.replace(/^<\?xml[^>]*\?>\n/, ''));
      for (const m of file.matchAll(/ value="([^"]*)"/g)) {
        for (const tag of decode(m[1]!).matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)) {
          assert.ok(['b', 'i', 'br'].includes(tag[1]!), `<${tag[1]}> would reach draw.io's HTML renderer`);
        }
      }
      const structure = file.replace(/ (?:value|name)="[^"]*"/g, '');
      for (const forbidden of ['link', 'UserObject', '<object', 'placeholders', 'stencil(', 'image', 'data:', 'javascript:', 'http']) {
        assert.ok(!structure.includes(forbidden), forbidden);
      }
      // Read in `structure`, texts removed: a label such as `x=` is written `value="x="`, not a coordinate.
      for (const m of structure.matchAll(/ (x|y|width|height)="([^"]*)"/g)) assert.ok(Number.isFinite(Number(m[2])), m[0]);
    }),
    { numRuns: 300 },
  );
});

test('property: PlantUML sequence input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  const plantLine = fc.oneof(
    hostileText,
    fc.tuple(nodeId, fc.constantFrom('->', '-->', '->>', '->x', '<-', '<->', '-/', '-[#red]>'), nodeId, hostileText).map(([a, arrow, b, t]) => `${a} ${arrow} ${b} : ${t}`),
    fc.tuple(fc.constantFrom('participant', 'actor', 'database', 'queue'), hostileText, nodeId).map(([k, label, id]) => `${k} "${label}" as ${id}`),
    fc.tuple(fc.constantFrom('note over A :', 'alt', 'else', 'group', 'loop', 'ref over A :', '== ', 'title'), hostileText).map(([k, t]) => `${k} ${t}`),
    fc.constantFrom('end', 'return', 'activate A', 'deactivate A', 'end note', '@enduml', 'A -> B ++ : x', 'B -> C ** : y'),
  );
  fc.assert(
    fc.property(fc.array(plantLine, { minLength: 0, maxLength: 25 }), (lines) => {
      const result = renderDiagram(`@startuml\n${lines.join('\n')}\n@enduml`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 300 },
  );
});

test('property: PlantUML activity input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  const activityLine = fc.oneof(
    hostileText.map((t) => `:${t};`),
    hostileText.map((t) => `:${t}`),
    hostileText.map((t) => `-> ${t};`),
    fc.tuple(fc.constantFrom('if (', 'elseif (', 'while (', 'switch (', 'case (', 'repeat while ('), hostileText, fc.constantFrom(') then (yes)', ')', ') is (x)')).map(([a, t, b]) => `${a}${t}${b}`),
    hostileText.map((t) => `partition "${t}" {`),
    hostileText.map((t) => `|${t}|`),
    fc.constantFrom('start', 'stop', 'end', 'else', 'endif', 'endwhile', 'endswitch', 'repeat', 'break', 'fork', 'fork again', 'end fork', '}', 'kill', 'label l', 'goto l', '-[hidden]->', 'note right', 'end note', '@enduml'),
  );
  fc.assert(
    fc.property(fc.array(activityLine, { minLength: 0, maxLength: 25 }), (lines) => {
      const result = renderDiagram(`@startuml\n${lines.join('\n')}\n@enduml`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 300 },
  );
});

test('property: PlantUML state input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  const stateLine = fc.oneof(
    hostileText,
    fc
      .tuple(fc.oneof(nodeId, fc.constant('[*]')), fc.constantFrom('-->', '->', '-up->', '-[#red]->', 'x->o', '<--', '-[hidden]->'), fc.oneof(nodeId, fc.constantFrom('[*]', '[H]', 'X[H*]')), hostileText)
      .map(([a, arrow, b, t]) => `${a} ${arrow} ${b} : ${t}`),
    fc.tuple(hostileText, nodeId, fc.constantFrom('', ' <<choice>>', ' <<fork>>', ' <<end>>', ' <<sdlreceive>>', ' {')).map(([label, id, tail]) => `state "${label}" as ${id}${tail}`),
    fc.tuple(nodeId, hostileText).map(([id, t]) => `${id} : ${t}`),
    fc.constantFrom('}', '--', '||', 'note left of A', 'end note', 'skinparam state {', '<style>', '</style>', 'json j {', '@enduml'),
  );
  fc.assert(
    fc.property(fc.array(stateLine, { minLength: 0, maxLength: 25 }), (lines) => {
      const result = renderDiagram(`@startuml\n${lines.join('\n')}\n@enduml`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 300 },
  );
});

test('property: PlantUML class input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  const classLine = fc.oneof(
    hostileText,
    fc
      .tuple(nodeId, fc.constantFrom('<|--', '*--', 'o--', '-->', '..>', '..|>', '--', '..', '-up->', '#--', '()-'), nodeId, hostileText)
      .map(([a, arrow, b, t]) => `${a} "${t}" ${arrow} ${b} : ${t}`),
    fc.tuple(fc.constantFrom('class', 'abstract class', 'interface', 'enum', 'object', 'json'), hostileText, nodeId).map(([k, label, id]) => `${k} "${label}" as ${id} {`),
    fc.tuple(nodeId, hostileText).map(([id, t]) => `${id} : ${t}`),
    fc.constantFrom('}', 'package p {', 'note left of A', 'end note', 'skinparam class {', '<style>', '</style>', '@enduml', 'left to right direction'),
  );
  fc.assert(
    fc.property(fc.array(classLine, { minLength: 0, maxLength: 25 }), (lines) => {
      const result = renderDiagram(`@startuml\n${lines.join('\n')}\n@enduml`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 300 },
  );
});

test('property: railroad input (any dialect) never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  const token = fc.oneof(
    hostileText.map((t) => `"${t}"`),
    hostileText.map((t) => `'${t}'`),
    nodeId,
    fc.constantFrom('=', '::=', '<-', '=/', ';', '|', '/', ',', '(', ')', '[', ']', '{', '}', '?', '*', '+', '-', '&', '!', '.', '1*', '2*5', '%x41-5A', '? special ?', '(* c *)', '/* c */', '# c', '; c'),
    fc.constantFrom('sequence(', 'choice(', 'optional(', 'oneOrMore(', 'zeroOrMore(', 'terminal(', 'nonterminal(', 'special('),
    fc.constantFrom('\ntitle ', '\naccTitle: ', '\naccDescr { x }', '\n'),
  );
  const header = fc.constantFrom('railroad-beta', 'railroad-ebnf-beta', 'railroad-abnf-beta', 'railroad-peg-beta');
  fc.assert(
    fc.property(header, fc.array(token, { minLength: 0, maxLength: 60 }), (h, toks) => {
      const result = renderDiagram(`${h}\n${toks.join(' ')}`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 400 },
  );
});

test('property: mindmap input never throws and always gives well-formed, escaped XML, as shapes and as SmartArt', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  // Shape delimiters, quotes left open or closed over several lines, decorations, Markdown and hostile text.
  const token = fc.oneof(
    hostileText,
    nodeId,
    fc.constantFrom('[', ']', '(', ')', '((', '))', '{{', '}}', '"', '"`', '`"', '**', '*', '_', '<br/>', '#quot;'),
    fc.constantFrom('::icon(', '::icon(fa fa-book)', ':::', ':::urgent large', '%% c', 'mindmap'),
  );
  const line = fc.tuple(fc.integer({ min: 0, max: 8 }), fc.array(token, { maxLength: 6 })).map(([indent, toks]) => ' '.repeat(indent) + toks.join(''));
  fc.assert(
    fc.property(fc.array(line, { maxLength: 25 }), fc.boolean(), (lines, smartArt) => {
      const result = renderDiagram(`mindmap\n${lines.join('\n')}`, { smartArt });
      assertWellFormedXml(result.fragment);
      for (const part of result.parts) {
        // A part starts with an XML declaration, which the element-balance check does not model.
        if (part.kind === 'smartart') assertWellFormedXml(part.dataXml.replace(/^<\?xml[^>]*\?>/, ''));
      }
    }),
    { numRuns: 400 },
  );
});

test('property: requirement diagram input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  // Block openers and closers, fields, both arrow directions, styling statements, quotes and hostile text.
  const token = fc.oneof(
    hostileText,
    nodeId,
    fc.constantFrom('requirement ', 'functionalRequirement ', 'element ', 'designConstraint ', '{', '}', '"', ':::', ',', ':'),
    fc.constantFrom('id: ', 'text: ', 'risk: high', 'verifymethod: test', 'type: ', 'docref: ', '**', '*', '_', '<br/>'),
    fc.constantFrom(' - contains -> ', ' - satisfies -> ', ' <- copies - ', '->', '<-', ' - '),
    fc.constantFrom('direction LR', 'style ', 'classDef ', 'class ', 'fill:#f9f,stroke:#333,color:red', 'font-weight:bold', '%% c'),
  );
  const line = fc.array(token, { maxLength: 6 }).map((toks) => toks.join(''));
  fc.assert(
    fc.property(fc.array(line, { maxLength: 25 }), (lines) => {
      const result = renderDiagram(`requirementDiagram\n${lines.join('\n')}`);
      assertWellFormedXml(result.fragment);
    }),
    { numRuns: 400 },
  );
});

test('property: tree view input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  // Indentation (spaces, tabs, box drawing), names, quotes, the three annotations and header lines.
  const token = fc.oneof(
    hostileText,
    nodeId,
    fc.constantFrom('  ', '\t', '    ', '├── ', '└── ', '│   ', '├─', '━━', '┃', '"', "'", '/'),
    fc.constantFrom(' :::highlight', ' :::x', ':::', ' icon(none)', ' icon()', ' icon(logos:react)', ' icon(', ' ## ', '##', ')'),
    fc.constantFrom('title ', 'accTitle: ', 'accDescr: ', 'accDescr {', '}', '%% c'),
  );
  const line = fc.array(token, { maxLength: 6 }).map((toks) => toks.join(''));
  fc.assert(
    fc.property(fc.array(line, { maxLength: 25 }), fc.boolean(), (lines, smartArt) => {
      const result = renderDiagram(`treeView-beta\n${lines.join('\n')}`, { smartArt });
      assertWellFormedXml(result.fragment);
      for (const part of result.parts) {
        if (part.kind === 'smartart') assertWellFormedXml(part.dataXml.replace(/^<\?xml[^>]*\?>/, ''));
      }
    }),
    { numRuns: 400 },
  );
});

test('property: architecture input never throws and always gives well-formed, escaped XML', async () => {
  const { renderDiagram } = await import('../../src/render-diagram.js');
  // Declarations, icons and quoted texts, titles, `in`, ports, arrows, `{group}`, edge labels, `align`.
  const token = fc.oneof(
    hostileText,
    nodeId,
    fc.constantFrom('group ', 'service ', 'junction ', ' in ', '(cloud)', '(server)', '(logos:aws-s3)', '(', ')', '"', "'", '[', ']', '["a [b]"]'),
    fc.constantFrom(':L', ':R', ':T', ':B', 'L:', 'R:', 'T:', 'B:', ' -- ', ' --> ', ' <-- ', ' <--> ', '-[x]-', '{group}', ':', '-'),
    fc.constantFrom('align row ', 'align column ', 'title ', 'accTitle: ', 'accDescr: ', 'accDescr {', '}', '%% c'),
  );
  const line = fc.array(token, { maxLength: 7 }).map((toks) => toks.join(''));
  fc.assert(
    fc.property(fc.array(line, { maxLength: 25 }), (lines) => {
      const result = renderDiagram(`architecture-beta\n${lines.join('\n')}`);
      assertWellFormedXml(result.fragment);
      assert.doesNotMatch(result.fragment, /NaN|Infinity|undefined/);
    }),
    { numRuns: 400 },
  );
});

test('property: PlantUML description diagrams with hostile text give well-formed XML and never throw', () => {
  const part = fc.oneof(
    hostileText,
    fc.constantFrom('[', ']', '(', ')', ':', '"', '{', '}', '-->', '..|>', '-(0-', ' as ', 'node ', 'actor ', 'note left of ', 'end note', '<<', '>>', '#red', '\n'),
  );
  fc.assert(
    fc.property(fc.array(fc.array(part, { maxLength: 8 }), { maxLength: 12 }), (lines) => {
      const source = `@startuml\ncomponent Seed\n${lines.map((l) => l.join('')).join('\n')}\n@enduml`;
      assertWellFormedXml(renderDiagram(source).fragment);
    }),
  );
});

test('fuzz: PlantUML object and entity lines never throw, and hostile text never reaches the XML raw', () => {
  const line = fc.oneof(
    hostileText,
    hostileText.map((t) => `object "${t}" as o {`),
    hostileText.map((t) => `map m {\n ${t} => ${t}\n ${t} *-> ${t}`),
    hostileText.map((t) => `json j {\n "${t}": "<w:evil/>"\n}`),
    hostileText.map((t) => `entity "${t}" as e {\n *${t} <<FK>>\n --`),
    hostileText.map((t) => `a }o..|| b : ${t}`),
    fc.constantFrom('}', '{', 'json j [', 'package p {', 'p::q --> o', 'e ||--o{ o'),
  );
  fc.assert(
    fc.property(fc.array(line, { maxLength: 12 }), (lines) => {
      const source = `@startuml\n${lines.join('\n')}\n<w:evil/>\n@enduml`;
      for (const parse of [parsePlantUmlClass, parsePlantUmlEr]) assert.doesNotThrow(() => parse(source));
      const { fragment } = renderDiagram(source);
      assert.ok(!fragment.includes('<w:evil'));
    }),
  );
});

test('fuzz: PlantUML mind map and WBS lines never throw, and hostile text never reaches the XML raw', () => {
  const line = fc.oneof(
    hostileText,
    hostileText.map((t) => `** ${t}`),
    hostileText.map((t) => `-- ${t}`),
    hostileText.map((t) => `**[#${t}]_ ${t}`),
    hostileText.map((t) => `***:${t}\n${t};`),
    fc.constantFrom('* r', '**_', 'left side', 'a -> b', '**(a) x', '**(b) y', '<style>', '</style>', 'title'),
  );
  fc.assert(
    fc.property(fc.constantFrom('mindmap', 'wbs'), fc.array(line, { maxLength: 12 }), (kind, lines) => {
      const source = `@start${kind}\n${lines.join('\n')}\n** <w:evil/>\n@end${kind}`;
      const { fragment } = renderDiagram(source, { smartArt: true });
      assert.ok(!fragment.includes('<w:evil'));
      assert.doesNotThrow(() => renderDiagramOdf(source));
    }),
  );
});

test('fuzz: PlantUML Gantt lines never throw, and hostile text never reaches the XML raw', () => {
  const line = fc.oneof(
    hostileText.map((t) => `[${t}] requires 2 days`),
    hostileText.map((t) => `[A] starts at [${t}]'s end and is colored in ${t}`),
    hostileText.map((t) => `-- ${t} --`),
    hostileText.map((t) => `title ${t}`),
    hostileText.map((t) => `[A] ${t}`),
    fc.constantFrom('Project starts 2020-07-01', 'saturday are closed', '2020-07-03 to 2020-07-09 is closed', 'then [B] requires 1 week', '[A] -> [B]', '[B] happens at [A]\'s end', 'today is 2 days after start', 'Separator just at [A]\'s start', 'printscale monthly', 'note bottom', 'end note'),
  );
  fc.assert(
    fc.property(fc.array(line, { maxLength: 12 }), (lines) => {
      const source = `@startgantt\n${lines.join('\n')}\n[<w:evil/>] requires 1 day\n@endgantt`;
      const { fragment } = renderDiagram(source);
      assert.ok(!fragment.includes('<w:evil'));
    }),
  );
});

test('fuzz: PlantUML EBNF lines never throw, and hostile text never reaches the XML raw', () => {
  const line = fc.oneof(
    hostileText.map((t) => `r = "${t}" | '${t}';`),
    hostileText.map((t) => `(* ${t} *)`),
    hostileText.map((t) => `r = a (* ${t} *), ? ${t} ?;`),
    hostileText.map((t) => `title ${t}`),
    hostileText.map((t) => `r = {${t}}-, 3 * [${t}];`),
    hostileText.map((t) => t),
    fc.constantFrom('a = b - c;', 'e = ??;', '<style>', '</style>', '!pragma compact', 'x = (y};', '(* open', '*)', 'r = 9 *;', 'été = "x";'),
  );
  fc.assert(
    fc.property(fc.array(line, { maxLength: 12 }), (lines) => {
      const source = `@startebnf\nr = "<w:evil/>";\n${lines.join('\n')}\n@endebnf`;
      const { fragment } = renderDiagram(source);
      assert.ok(!fragment.includes('<w:evil'));
    }),
  );
});

test('fuzz: PlantUML old activity syntax lines never throw, and hostile text never reaches the XML raw', () => {
  const line = fc.oneof(
    hostileText.map((t) => `--> "${t}"`),
    hostileText.map((t) => `-->[${t}] ${t}`),
    hostileText.map((t) => `"${t}" as A --> ===${t}===`),
    hostileText.map((t) => `if "${t}" then`),
    hostileText.map((t) => `partition ${t} {`),
    hostileText.map((t) => `--> "${t}`),
    hostileText.map((t) => `${t} --> (*)`),
    fc.constantFrom('(*) --> A', '(*top) -up-> "B"', 'else', 'endif', '}', 'A -[hidden]-> B', '..> (*)', '--> ===B1===', 'note right', 'end note', '"', 'left to right direction'),
  );
  fc.assert(
    fc.property(fc.array(line, { maxLength: 12 }), (lines) => {
      const source = `@startuml\n(*) --> "<w:evil/>"\n${lines.join('\n')}\n@enduml`;
      const { fragment } = renderDiagram(source);
      assert.ok(!fragment.includes('<w:evil'));
    }),
  );
});

test('fuzz: PlantUML JSON never throws, and hostile text never reaches the XML raw', () => {
  const scalar = fc.oneof(hostileText.map((t) => JSON.stringify(t)), fc.constantFrom('1', '-1.5e3', 'true', 'false', 'null'));
  const value: fc.Arbitrary<string> = fc.letrec<{ v: string }>((tie) => ({
    v: fc.oneof(
      { depthSize: 'small', withCrossShrink: true },
      scalar,
      fc.array(tie('v'), { maxLength: 4 }).map((items) => `[${items.join(',')}]`),
      fc.array(fc.tuple(hostileText, tie('v')), { maxLength: 4 }).map((entries) => `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}}`),
    ),
  })).v;
  const before = fc.oneof(
    hostileText.map((t) => `#highlight "${t}" / "0"`),
    hostileText.map((t) => `#highlight "a" <<${t}>>`),
    hostileText.map((t) => t),
    fc.constantFrom('<style>', '</style>', 'skinparam x y', '!include x', "' c"),
  );
  // Broken JSON too: cut anywhere.
  const body = fc.oneof(value, fc.tuple(value, fc.nat()).map(([v, n]) => v.slice(0, n % (v.length + 1))));
  fc.assert(
    fc.property(fc.array(before, { maxLength: 4 }), body, (lines, v) => {
      const source = `@startjson\n${lines.join('\n')}\n{"<x:evil/>": ${v}}\n@endjson`;
      const { fragment } = renderDiagram(source);
      assert.ok(!fragment.includes('<x:evil'));
      assertWellFormedXml(fragment);
    }),
  );
});
