import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { mermaidFromSmartArt } from '../../cli/src/word/word-smartart.mjs';

/** The data part, layout URN and box texts of `source` drawn as SmartArt by the core. */
function smartArtOf(source) {
  const result = renderDiagram(source, { smartArt: true, newPartId: (() => { let n = 0; return () => `p${n++}`; })() });
  const part = result.parts?.find((p) => p.kind === 'smartart');
  assert.ok(part, `not drawn as SmartArt:\n${source}`);
  return { dataXml: part.dataXml, layout: /loTypeId="([^"]*)"/.exec(part.dataXml)?.[1], texts: texts(part.dataXml) };
}

/** Every content point's text, runs joined, line breaks as `|`, in document order. */
function texts(dataXml) {
  return [...dataXml.matchAll(/<dgm:pt\b[^>]*>[\s\S]*?<\/dgm:pt>/g)]
    .map((m) => m[0])
    .filter((pt) => !/type="(doc|pres|parTrans|sibTrans)"/.test(pt.slice(0, pt.indexOf('>'))) && pt.includes('<dgm:t>'))
    .map((pt) => /<dgm:t>([\s\S]*?)<\/dgm:t>/.exec(pt)[1].replace(/<a:br\b[^>]*?(?:\/>|>[\s\S]*?<\/a:br>)/g, '|').replace(/<[^>]+>/g, ''));
}

/** `source` drawn as SmartArt, read back, drawn again: the same layout and the same boxes. */
function assertRoundTrip(source) {
  const first = smartArtOf(source);
  const back = mermaidFromSmartArt(first.dataXml);
  assert.ok(back, `nothing read back from ${first.layout}`);
  const second = smartArtOf(back);
  assert.equal(second.layout, first.layout, back);
  assert.deepEqual(second.texts, first.texts, back);
  return back;
}

test('each of our layouts comes back as Mermaid that draws the same SmartArt again', () => {
  const sources = [
    'flowchart LR\n  A[Collect] --> B{Check} --> C((Ship)) --> D[(Store)] --> E[[Sub]]',
    'flowchart TD\n  A[Start] --> B[Next] --> C[End]',
    'flowchart BT\n  A[Root] --> B[One]\n  A --> C[Two]',
    'flowchart TD\n  R[Root] --> X[Left] --> X1[Deep 1]\n  R --> Y[Right]\n  X --> X2[Deep 2]',
    'flowchart RL\n  R[Root] --> X[Left] --> X1[Deep]\n  R --> Y[Right]',
    'flowchart LR\n  P[Plan] --> D[Do] --> C[Check] --> A[Act] --> P',
    'mindmap\n  root((Project))\n    Goals\n      Speed\n    Risks',
    'timeline\n  2020 : Start : Seed\n  2021 : Growth',
    'timeline\n  section Early\n    2020 : Start\n    2021 : Growth\n  section Late\n    2022 : Exit',
    'journey\n  title Day\n  section Morning\n    Coffee: 5: Me\n    Commute: 2: Me, Cat\n  section Evening\n    Sleep: 4: Me',
    "kanban\n  todo[To do]\n    t1[Write spec]@{ ticket: MD-1, assigned: 'Ann', priority: 'High' }\n    t2[Review]@{ priority: 'Low' }\n  done[Done]\n    t3[Ship v1]",
  ];
  for (const source of sources) assertRoundTrip(source);
});

test('a node keeps its shape and its own fill', () => {
  const back = assertRoundTrip('flowchart LR\n  A[Collect] --> B{Check} --> C@{ shape: doc, label: "Report" }\n  style B fill:#ffcc00');
  assert.match(back, /n2\{"Check"\}/);
  assert.match(back, /n3@\{ shape: doc, label: "Report" \}/);
  assert.match(back, /style n2 fill:#FFCC00/);
});

test('label text never becomes Mermaid syntax: quotes, brackets, colons, tags and entity-like text come back as text', () => {
  assertRoundTrip('flowchart LR\n  A["Say #quot;hi#quot; #lt;b#gt;not bold#lt;/b#gt;"] --> B["#35;12 #38;amp; done"]');
  assertRoundTrip('timeline\n  2020 #58; Q1 : Start #58; seed\n  2021 : Growth');
  assertRoundTrip('kanban\n  todo[To do]\n    t1[Fix #91;bug#93; #64;{ x }]');
  // (An actor whose name holds a comma cannot come back: the card itself lists the actors joined by `, `.)
  assertRoundTrip('journey\n  section Morning\n    Coffee #58; hot: 5: Me, Cat');
});

test('bold and italic runs and line breaks come back as HTML tags Mermaid reads', () => {
  const back = assertRoundTrip('flowchart LR\n  A["<b>Bold</b> and <i>italic</i>"] --> B["two<br/>lines"]');
  assert.match(back, /"<b>Bold<\/b> and <i>italic<\/i>"/);
  assert.match(back, /"two<br\/>lines"/);
});

// As Word 16.0.20625 gave our process back through WordOpenXML (2026-12-06), trimmed: GUID ids, content
// points without `type`, the diamond on the presentation point.
const WORD_CHAIN =
  '<dgm:dataModel xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><dgm:ptLst>' +
  '<dgm:pt modelId="{D}" type="doc"><dgm:prSet loTypeId="urn:md2nativedocx/smartart-layout/chain1-td" loCatId="list"/><dgm:spPr/></dgm:pt>' +
  '<dgm:pt modelId="{A}"><dgm:prSet phldrT="[Texte]"/><dgm:spPr/><dgm:t><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Collect</a:t></a:r></a:p></dgm:t></dgm:pt>' +
  '<dgm:pt modelId="{B}"><dgm:prSet phldrT="[Texte]"/><dgm:spPr/><dgm:t><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Check &amp; sort</a:t></a:r></a:p></dgm:t></dgm:pt>' +
  '<dgm:pt modelId="{N}"><dgm:prSet phldrT="[Texte]"/><dgm:spPr/><dgm:t><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="fr-FR"/><a:t>Added in Word</a:t></a:r></a:p></dgm:t></dgm:pt>' +
  '<dgm:pt modelId="{PB}" type="pres"><dgm:prSet presAssocID="{B}" presName="Main"/><dgm:spPr><a:prstGeom prst="diamond"><a:avLst/></a:prstGeom></dgm:spPr></dgm:pt>' +
  '</dgm:ptLst><dgm:cxnLst>' +
  '<dgm:cxn modelId="{C3}" srcId="{D}" destId="{N}" srcOrd="2" destOrd="0"/>' +
  '<dgm:cxn modelId="{C1}" srcId="{D}" destId="{A}" srcOrd="0" destOrd="0"/>' +
  '<dgm:cxn modelId="{C2}" srcId="{D}" destId="{B}" srcOrd="1" destOrd="0"/>' +
  '<dgm:cxn modelId="{P1}" type="presOf" srcId="{B}" destId="{PB}" srcOrd="0" destOrd="0"/>' +
  '</dgm:cxnLst></dgm:dataModel>';

test('a process as Word rewrites it, with a step added in Word, comes back in its order and direction', () => {
  assert.equal(
    mermaidFromSmartArt(WORD_CHAIN),
    ['flowchart TD', '  n1["Collect"]', '  n2{"Check & sort"}', '  n3["Added in Word"]', '  n1 --> n2', '  n2 --> n3'].join('\n'),
  );
});

test('a SmartArt of another layout, or without content, is not read', () => {
  assert.equal(mermaidFromSmartArt(WORD_CHAIN.replace('urn:md2nativedocx/smartart-layout/chain1-td', 'urn:microsoft.com/office/officeart/2005/8/layout/process1')), null);
  assert.equal(mermaidFromSmartArt(WORD_CHAIN.replace(/<dgm:cxn modelId="\{C\d\}"[^>]*\/>/g, '')), null);
  assert.equal(mermaidFromSmartArt('<dgm:dataModel/>'), null);
});
