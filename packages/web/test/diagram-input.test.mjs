import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bareDiagramLanguage, openedFileText, repairDiagramInput } from '../src/diagram-input.mjs';

// The two attempts of 2026-12-01: a Gantt chart pasted alone, then fenced with apostrophes.
const GANTT = 'gantt\n    title Osiris\n    dateFormat YYYY-MM-DD\n\n    section Fait\n    Moteur :done, 2026-11-28, 1d\n';

test('a diagram pasted alone is fenced, with a note', () => {
  const { markdown, notes } = repairDiagramInput(GANTT);
  assert.equal(markdown, '```mermaid\n' + GANTT.trimEnd() + '\n```\n');
  assert.equal(notes.length, 1);
  assert.match(notes[0], /Mermaid diagram on its own/);
});

test('bareDiagramLanguage knows Mermaid headers and complete PlantUML, after comments', () => {
  assert.equal(bareDiagramLanguage('%% plan\nflowchart TB\n  A --> B'), 'mermaid');
  assert.equal(bareDiagramLanguage('graph LR;\nA-->B'), 'mermaid');
  assert.equal(bareDiagramLanguage('pie title Pets\n"Dogs": 3'), 'mermaid');
  assert.equal(bareDiagramLanguage('sequenceDiagram\nA->>B: hi'), 'mermaid');
  assert.equal(bareDiagramLanguage('@startuml\nA -> B\n@enduml'), 'plantuml');
});

test('ordinary Markdown is never taken for a diagram', () => {
  assert.equal(bareDiagramLanguage('# Plan\n\ngantt below'), null);
  assert.equal(bareDiagramLanguage('Timeline of the project\n\nIt starts in May.'), null);
  assert.equal(bareDiagramLanguage('Graph theory is fun.'), null);
  assert.equal(bareDiagramLanguage('gantt\n\n```mermaid\npie\n"a":1\n```'), null); // has a fence already
  assert.equal(bareDiagramLanguage('@startuml\nA -> B'), null); // unfinished
  assert.equal(bareDiagramLanguage(''), null);
  const text = '# Title\n\nSome text.';
  assert.deepEqual(repairDiagramInput(text), { markdown: text, notes: [] });
});

test('a fence typed with apostrophes, straight or typographic, is repaired when it is closed', () => {
  for (const quote of ["'''", '’’’', '´´´']) {
    const { markdown, notes } = repairDiagramInput(`# Plan\n\n${quote}mermaid\n${GANTT}${quote}\n\nAfter.`);
    assert.equal(markdown, `# Plan\n\n\`\`\`mermaid\n${GANTT}\`\`\`\n\nAfter.`);
    assert.equal(notes.length, 1);
    assert.match(notes[0], /^line 3: /);
  }
});

test('an apostrophe fence with no closing line is closed when the rest is one diagram', () => {
  const { markdown, notes } = repairDiagramInput(`'''mermaid\n${GANTT}\n\n`);
  assert.equal(markdown, `\`\`\`mermaid\n${GANTT.trimEnd()}\n\`\`\``);
  assert.equal(notes.length, 1);
});

test('an apostrophe fence with no closing line and more than a diagram after it is left alone', () => {
  const text = "'''mermaid\npie\n\"a\": 1\n\n# Next chapter\n\nText.";
  assert.deepEqual(repairDiagramInput(text), { markdown: text, notes: [] });
});

test('a diagram file opened on the page is fenced when its content alone does not say it is a diagram', () => {
  // PlantUML without @startuml, and Mermaid behind a front matter: the file's name says what they are.
  assert.equal(openedFileText('Alice -> Bob : hi\n', 'talk.puml'), '```plantuml\nAlice -> Bob : hi\n```\n');
  const withFrontMatter = '---\ntitle: Flow\n---\nflowchart LR\n  A --> B\n';
  assert.equal(openedFileText(withFrontMatter, 'flow.MERMAID'), '```mermaid\n' + withFrontMatter.trimEnd() + '\n```\n');
  // Backquotes in the text cannot close the fence put around it.
  assert.equal(openedFileText('Alice -> Bob : "````"', 'talk.puml'), '`````plantuml\nAlice -> Bob : "````"\n`````\n');
  // A bare diagram the page recognises is left for repairDiagramInput, which says what it did.
  assert.equal(openedFileText(GANTT, 'plan.mmd'), GANTT);
  assert.equal(openedFileText('@startuml\nA -> B\n@enduml\n', 'x.plantuml'), '@startuml\nA -> B\n@enduml\n');
  // Markdown, empty files and other names are left alone.
  for (const [text, name] of [['# T\n', 'notes.Rmd'], ['Alice -> Bob', 'notes.md'], ['', 'empty.puml'], ['Alice -> Bob', 'x.toString']]) {
    assert.equal(openedFileText(text, name), text, name);
  }
});
