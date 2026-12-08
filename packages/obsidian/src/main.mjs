/**
 * md2nativedocx for Obsidian: the current note to a Word (`.docx`) or LibreOffice (`.odt`) document whose Mermaid
 * and PlantUML diagrams are real shapes, SmartArt and charts, written into the vault next to the note.
 *
 * What the plugin may do is set by AGENTS.md (security table, Obsidian plugin row): it reads only through
 * Obsidian's vault API (obsidian-markdown.mjs), downloads the engine once from the project's site and checks it
 * (engine-loader.mjs), and writes only the `.docx` or `.odt` it was asked for, never over a file without asking.
 * The conversion runs in a worker (worker.mjs) on Pandoc's in-memory file system, which holds only what the
 * plugin puts there.
 */

import { Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, normalizePath } from 'obsidian';
import { prepareNote } from './obsidian-markdown.mjs';
import { loadEngine, cacheStorageStore, checkEngineSupport, EngineLoadError } from './engine-loader.mjs';
import { vaultRelativePath } from './vault-path.mjs';
import { PANDOC_RELEASE } from '../../web/src/pandoc-release.mjs';
// The worker bundle as text (scripts/build.mjs builds it first), started from a Blob URL.
import { workerSource } from 'md2nativedocx:worker-source';

/** @typedef {'docx' | 'odt'} Format */
const FORMAT_NAMES = { docx: 'Word (.docx)', odt: 'OpenDocument (.odt)' };

/**
 * @typedef {object} Settings
 * @property {string} outputFolder A vault folder for the documents; empty: next to the note.
 * @property {boolean} toc A table of contents after the title.
 * @property {boolean} smartArt SmartArt where a diagram fits one (Word only).
 */
/** @type {Settings} */
const DEFAULT_SETTINGS = { outputFolder: '', toc: false, smartArt: true };

/** The worker, started once per session with the checked engine. */
class EngineClient {
  /**
   * @param {Uint8Array} wasm The checked engine.
   * @param {() => void} onBroken Called when the worker stops: the next export starts a new one.
   */
  constructor(wasm, onBroken) {
    this.onBroken = onBroken;
    const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    this.worker = new Worker(url);
    URL.revokeObjectURL(url);
    this.nextId = 1;
    /** @type {Map<number, { resolve: Function, reject: Function, onProgress?: Function }>} */
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.started = { resolve, reject };
    });
    this.worker.onmessage = (event) => this.receive(event.data);
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.fail(new Error(event.message || 'the conversion engine stopped'));
    };
    this.worker.postMessage({ type: 'start', wasm: wasm.buffer }, [wasm.buffer]);
  }

  receive(message) {
    if (message.type === 'ready') this.started.resolve();
    else if (message.type === 'start-failed') this.fail(new Error(message.message));
    else {
      const job = this.pending.get(message.id);
      if (!job) return;
      if (message.type === 'progress') job.onProgress?.(message);
      else {
        this.pending.delete(message.id);
        if (message.type === 'done') job.resolve(message);
        else job.reject(new Error(message.message));
      }
    }
  }

  fail(err) {
    this.started.reject(err);
    for (const job of this.pending.values()) job.reject(err);
    this.pending.clear();
    this.worker.terminate();
    this.onBroken();
  }

  /**
   * @param {string} markdown
   * @param {Record<string, unknown>} options The engine's ConvertOptions.
   * @param {(message: { step: string, done?: number, total?: number }) => void} [onProgress]
   * @returns {Promise<{ document: Uint8Array, warnings: string[], diagrams: number }>}
   */
  async convert(markdown, options, onProgress) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker.postMessage({ type: 'convert', id, markdown, options });
    });
  }

  terminate() {
    this.worker.terminate();
  }
}

/** A question with buttons; resolves with the chosen value, or `null` when closed. */
class ChoiceModal extends Modal {
  /**
   * @param {import('obsidian').App} app
   * @param {string} title
   * @param {string[]} paragraphs
   * @param {Array<{ label: string, value: string, cta?: boolean }>} choices
   */
  constructor(app, title, paragraphs, choices) {
    super(app);
    this.titleText = title;
    this.paragraphs = paragraphs;
    this.choices = choices;
    /** @type {string | null} */
    this.choice = null;
    this.done = new Promise((resolve) => {
      this.resolveChoice = resolve;
    });
  }

  onOpen() {
    this.setTitle(this.titleText);
    for (const text of this.paragraphs) this.contentEl.createEl('p', { text });
    const buttons = new Setting(this.contentEl);
    for (const { label, value, cta } of this.choices) {
      buttons.addButton((button) => {
        button.setButtonText(label).onClick(() => {
          this.choice = value;
          this.close();
        });
        if (cta) button.setCta();
      });
    }
  }

  onClose() {
    this.contentEl.empty();
    this.resolveChoice(this.choice);
  }

  /** @returns {Promise<string | null>} */
  ask() {
    this.open();
    return this.done;
  }
}

/** What the conversion left out or drew approximately, listed after the export. */
class WarningsModal extends Modal {
  constructor(app, path, warnings) {
    super(app);
    this.path = path;
    this.warnings = warnings;
  }

  onOpen() {
    this.setTitle('Exported, with remarks');
    this.contentEl.createEl('p', { text: `${this.path} was written. Some things need a look:` });
    const list = this.contentEl.createEl('ul', { cls: 'md2nativedocx-warnings' });
    for (const warning of this.warnings) list.createEl('li', { text: warning });
  }

  onClose() {
    this.contentEl.empty();
  }
}

// Obsidian loads a plugin from its module's default export: the one default export in this project, by
// Obsidian's contract (AGENTS.md asks for named exports elsewhere).
export default class Md2NativeDocxPlugin extends Plugin {
  async onload() {
    /** @type {Settings} */
    this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
    /** @type {Promise<EngineClient> | null} */
    this.engine = null;

    for (const format of /** @type {Format[]} */ (['docx', 'odt'])) {
      this.addCommand({
        id: `export-${format}`,
        name: `Export current note to ${FORMAT_NAMES[format]}`,
        checkCallback: (checking) => {
          const file = this.app.workspace.getActiveFile();
          if (!file || file.extension !== 'md') return false;
          if (!checking) void this.exportNote(file, format);
          return true;
        },
      });
    }
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        if (!(file instanceof TFile) || file.extension !== 'md') return;
        for (const format of /** @type {Format[]} */ (['docx', 'odt'])) {
          menu.addItem((item) =>
            item
              .setTitle(`Export to ${FORMAT_NAMES[format]}`)
              .setIcon('file-output')
              .onClick(() => void this.exportNote(file, format)),
          );
        }
      }),
    );
    this.addSettingTab(new Md2NativeDocxSettingTab(this.app, this));
  }

  onunload() {
    void this.engine?.then((client) => client.terminate(), () => undefined);
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** The started engine; downloaded and checked the first time (engine-loader.mjs). */
  startEngine() {
    if (!this.engine) {
      this.engine = (async () => {
        checkEngineSupport();
        let notice = new Notice('md2nativedocx: preparing the conversion engine…', 0);
        try {
          const wasm = await loadEngine(cacheStorageStore(), {
            confirmDownload: async () => {
              // Hidden while the question is open; a hidden Notice cannot be shown again, so the download gets
              // a new one for its progress.
              notice.hide();
              const choice = await new ChoiceModal(
                this.app,
                'Download the conversion engine?',
                [
                  `md2nativedocx converts with Pandoc ${PANDOC_RELEASE.version} compiled to WebAssembly (${Math.round(PANDOC_RELEASE.wasmBytes / 1e6)} MB). It is downloaded once from md2nativedocx.com and checked against its published fingerprint before it runs.`,
                  'Nothing else goes over the network: your notes are converted on this computer and are never sent anywhere.',
                ],
                [
                  { label: 'Download', value: 'yes', cta: true },
                  { label: 'Cancel', value: 'no' },
                ],
              ).ask();
              if (choice === 'yes') notice = new Notice('md2nativedocx: downloading the engine…', 0);
              return choice === 'yes';
            },
            onProgress: (loaded, total) => notice.setMessage(`md2nativedocx: downloading the engine… ${Math.floor((100 * loaded) / total)} %`),
          });
          notice.setMessage('md2nativedocx: starting the engine…');
          const client = new EngineClient(wasm, () => {
            this.engine = null;
          });
          await client.ready;
          return client;
        } finally {
          notice.hide();
        }
      })();
      this.engine.catch(() => {
        this.engine = null; // the next export tries again
      });
    }
    return this.engine;
  }

  /**
   * Converts a note and writes the document into the vault.
   * @param {TFile} file
   * @param {Format} format
   */
  async exportNote(file, format) {
    try {
      const vault = this.app.vault;
      const prepared = await prepareNote(await vault.cachedRead(file), file.path, {
        resolve: (link, from) => this.resolveLink(link, from),
        readText: (target) => vault.cachedRead(/** @type {TFile} */ (vault.getFileByPath(target.path))),
        readBinary: async (target) => new Uint8Array(await vault.readBinary(/** @type {TFile} */ (vault.getFileByPath(target.path)))),
      });
      const client = await this.startEngine();
      const notice = new Notice(`md2nativedocx: converting ${file.basename}…`, 0);
      let result;
      try {
        result = await client.convert(
          prepared.markdown,
          { format, mark: true, resources: prepared.resources, clipboardCopy: false, toc: this.settings.toc, smartArt: this.settings.smartArt, lang: navigator.language },
          (progress) => {
            if (progress.step === 'diagrams' && progress.total) notice.setMessage(`md2nativedocx: diagram ${progress.done} of ${progress.total}…`);
          },
        );
      } finally {
        notice.hide();
      }
      const path = await this.outputPath(file, format);
      if (path === null) return;
      const existing = vault.getFileByPath(path);
      const data = result.document.buffer.slice(result.document.byteOffset, result.document.byteOffset + result.document.byteLength);
      if (existing) await vault.modifyBinary(existing, data);
      else await vault.createBinary(path, data);
      const warnings = [...prepared.warnings, ...result.warnings];
      if (warnings.length > 0) new WarningsModal(this.app, path, warnings).open();
      else new Notice(`md2nativedocx: ${path} written.`);
    } catch (err) {
      if (err instanceof EngineLoadError && err.reason === 'declined') return;
      new Notice(`md2nativedocx: the export failed: ${err instanceof Error ? err.message : String(err)}`, 10000);
    }
  }

  /**
   * The vault file a link or image path names, or `null`: a path relative to the note first, then Obsidian's own
   * link resolution. Only files of the vault are ever returned, so a path that leaves it is not found.
   * @param {string} link
   * @param {string} from
   */
  resolveLink(link, from) {
    const relative = vaultRelativePath(link, from);
    let file = relative === null ? null : this.app.vault.getFileByPath(normalizePath(relative));
    if (!file && relative !== null) file = this.app.metadataCache.getFirstLinkpathDest(link, from);
    if (!file) return null;
    return { path: file.path, basename: file.basename, extension: file.extension.toLowerCase() };
  }

  /**
   * Where the document goes: the chosen folder or the note's own, under the note's name. A file already there
   * is replaced only when the person says so; otherwise a free name is taken. `null`: cancelled.
   * @param {TFile} file
   * @param {Format} format
   */
  async outputPath(file, format) {
    const folder = normalizePath(this.settings.outputFolder.trim() || file.parent?.path || '/');
    const dir = folder === '/' ? '' : `${folder}/`;
    if (dir && !this.app.vault.getFolderByPath(folder)) await this.app.vault.createFolder(folder);
    const path = `${dir}${file.basename}.${format}`;
    if (!this.app.vault.getAbstractFileByPath(path)) return path;
    const choice = await new ChoiceModal(
      this.app,
      'Replace the existing document?',
      [`${path} already exists. Changes made to it in Word or LibreOffice would be lost.`],
      [
        { label: 'Keep both', value: 'both', cta: true },
        { label: 'Replace', value: 'replace' },
        { label: 'Cancel', value: 'cancel' },
      ],
    ).ask();
    if (choice === 'replace') return path;
    if (choice !== 'both') return null;
    for (let n = 2; ; n += 1) {
      const free = `${dir}${file.basename} ${n}.${format}`;
      if (!this.app.vault.getAbstractFileByPath(free)) return free;
    }
  }
}

class Md2NativeDocxSettingTab extends PluginSettingTab {
  /** @param {import('obsidian').App} app @param {Md2NativeDocxPlugin} plugin */
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName('Output folder')
      .setDesc('Vault folder for the exported documents. Empty: next to the note.')
      .addText((text) =>
        text
          .setPlaceholder('Exports')
          .setValue(this.plugin.settings.outputFolder)
          .onChange(async (value) => {
            this.plugin.settings.outputFolder = value;
            await this.plugin.saveSettings();
          }),
      );
    new Setting(containerEl)
      .setName('Table of contents')
      .setDesc('Add a table of contents after the title.')
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.toc).onChange(async (value) => {
          this.plugin.settings.toc = value;
          await this.plugin.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName('SmartArt')
      .setDesc('In Word, draw lists, cycles and trees as SmartArt graphics where a diagram fits one.')
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.smartArt).onChange(async (value) => {
          this.plugin.settings.smartArt = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}
