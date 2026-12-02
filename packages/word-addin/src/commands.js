/* global Office Word navigator fetch */
// Function commands of the spike add-in (ADR 0008 §5). Each spike posts its result to the dev
// server (dev-server.mjs), which writes it under spike-output/: the agent running Word reads it
// there, nobody has to copy a dialog by hand.

import { clipboardProbe, describe, report } from './probe.js';

async function spikeClipboard(event) {
  try {
    await report('clipboard-function-command', await clipboardProbe('function command'));
  } finally {
    event.completed();
  }
}

/** Spike 2: the OOXML Word gives for the current selection. */
async function spikeGetOoxml(event) {
  try {
    const result = await Word.run(async (context) => {
      const range = context.document.getSelection();
      const ooxml = range.getOoxml();
      const html = range.getHtml();
      range.load('text');
      await context.sync();
      return { ok: true, text: range.text, ooxml: ooxml.value, html: html.value };
    });
    await report('get-ooxml', result);
  } catch (error) {
    await report('get-ooxml', { ok: false, error: describe(error), debug: error && error.debugInfo });
  } finally {
    event.completed();
  }
}

/** Spike 4: insert every fixture the dev server built from @md2nativedocx/core, at the end of the body. */
async function spikeInsertOoxml(event) {
  try {
    const fixtures = await (await fetch('/fixtures/index.json')).json();
    const results = [];
    for (const name of fixtures) {
      const xml = await (await fetch(`/fixtures/${name}.xml`)).text();
      try {
        await Word.run(async (context) => {
          const body = context.document.body;
          body.insertParagraph(`Fixture: ${name}`, 'End');
          body.insertOoxml(xml, 'End');
          await context.sync();
        });
        results.push({ name, ok: true });
      } catch (error) {
        results.push({ name, ok: false, error: describe(error), debug: error && error.debugInfo });
      }
    }
    await report('insert-ooxml', { results });
  } catch (error) {
    await report('insert-ooxml', { ok: false, error: describe(error) });
  } finally {
    event.completed();
  }
}

function stub(label) {
  return async (event) => {
    await report('stub', { label });
    event.completed();
  };
}

Office.onReady((info) => {
  Office.actions.associate('loadMarkdown', stub('Charger .md'));
  Office.actions.associate('saveAsMarkdown', stub('Enregistrer en .md'));
  Office.actions.associate('cutAsMarkdown', stub('Couper en MD'));
  Office.actions.associate('copyAsMarkdown', stub('Copier en MD'));
  Office.actions.associate('pasteMarkdown', stub('Coller du MD'));
  Office.actions.associate('spikeClipboard', spikeClipboard);
  Office.actions.associate('spikeGetOoxml', spikeGetOoxml);
  Office.actions.associate('spikeInsertOoxml', spikeInsertOoxml);
  void report('ready-commands', {
    host: info.host,
    platform: info.platform,
    version: Office.context.diagnostics && Office.context.diagnostics.version,
    userAgent: navigator.userAgent,
    wordApi: ['1.1', '1.3', '1.5', '1.7', '1.9'].filter((v) => Office.context.requirements.isSetSupported('WordApi', v)),
  });
});
