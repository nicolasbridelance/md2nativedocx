/**
 * md2nativedocx for Obsidian: the current note to a Word (`.docx`), PowerPoint (`.pptx`) or LibreOffice (`.odt`) document whose Mermaid
 * and PlantUML diagrams are real shapes, SmartArt and charts, written into the vault next to the note.
 *
 * What the plugin may do is set by AGENTS.md (security table, Obsidian plugin row): it reads only through
 * Obsidian's vault API (obsidian-markdown.mjs), downloads the engine once from the project's site and checks it
 * (engine-loader.mjs), and writes only the document it was asked for, under a new name each time, never over a file.
 * The conversion runs in a worker (worker.mjs) on Pandoc's in-memory file system, which holds only what the
 * plugin puts there.
 */

import * as obsidian from 'obsidian';
import { Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, normalizePath } from 'obsidian';
import { prepareNote } from './obsidian-markdown.mjs';
import { MESSAGES, pluginLanguage } from './i18n.mjs';
import { loadEngine, cacheStorageStore, checkEngineSupport, EngineLoadError } from './engine-loader.mjs';
import { vaultRelativePath } from './vault-path.mjs';
import { PANDOC_RELEASE } from '../../web/src/pandoc-release.mjs';
import { timestamped } from '../../web/src/file-name.mjs';
// The worker bundle as text (scripts/build.mjs builds it first), started from a Blob URL.
import { workerSource } from 'md2nativedocx:worker-source';

/** @typedef {'docx' | 'pptx' | 'odt'} Format */
/** In the order of the commands and of the menu. @type {Format[]} */
const FORMATS = ['docx', 'pptx', 'odt'];
/** The same in every language: the formats' own names. */
const FORMAT_NAMES = { docx: 'Word (.docx)', pptx: 'PowerPoint (.pptx)', odt: 'OpenDocument (.odt)' };

/** @typedef {import('./lang/en.mjs').Messages} Messages */

/**
 * The language Obsidian is set to: `getLanguage()` since Obsidian 1.8.7, before that the setting Obsidian keeps in
 * its local storage (absent for English).
 * @returns {string | null}
 */
function obsidianLanguage() {
  // A namespace import, so that an Obsidian older than 1.8.7 yields undefined here instead of failing to load.
  const getLanguage = /** @type {{ getLanguage?: () => string }} */ (obsidian).getLanguage;
  if (typeof getLanguage === 'function') return getLanguage();
  return window.localStorage.getItem('language');
}

/**
 * What to tell the person about a failed export, in their language.
 * @param {unknown} err
 * @param {Messages} t
 */
function failureText(err, t) {
  if (err instanceof EngineLoadError) {
    if (err.reason === 'unsupported') return t.engineUnsupported;
    if (err.reason === 'integrity') return t.engineIntegrity;
    if (err.reason === 'network') return t.engineNetwork(err.detail ?? err.message);
  }
  return err instanceof Error ? err.message : String(err);
}

/**
 * @typedef {object} Settings
 * @property {string} outputFolder A vault folder for the documents; empty: next to the note.
 * @property {boolean} toc A table of contents after the title.
 * @property {boolean} smartArt SmartArt where a diagram fits one (Word only).
 * @property {boolean} diagramSource Each diagram's text kept, unseen, in the `.docx` (ADR 0018; Word only).
 */
/** @type {Settings} */
const DEFAULT_SETTINGS = { outputFolder: '', toc: false, smartArt: true, diagramSource: true };

/** The worker, started once per session with the checked engine. */
class EngineClient {
  /**
   * @param {Uint8Array} wasm The checked engine.
   * @param {Messages} t
   * @param {() => void} onBroken Called when the worker stops: the next export starts a new one.
   */
  constructor(wasm, t, onBroken) {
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
      this.fail(new Error(event.message || t.engineStopped));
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
  /** @param {import('obsidian').App} app @param {Messages} t @param {string} path @param {string[]} warnings */
  constructor(app, t, path, warnings) {
    super(app);
    this.t = t;
    this.path = path;
    this.warnings = warnings;
  }

  onOpen() {
    this.setTitle(this.t.warningsTitle);
    this.contentEl.createEl('p', { text: this.t.warningsIntro(this.path) });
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
    /** @type {Messages} Obsidian's language, read once: Obsidian restarts when it changes. */
    this.t = MESSAGES[pluginLanguage(obsidianLanguage())];
    const t = this.t;
    /** @type {Promise<EngineClient> | null} */
    this.engine = null;

    for (const format of FORMATS) {
      this.addCommand({
        id: `export-${format}`,
        name: t.commandExport(FORMAT_NAMES[format]),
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
        for (const format of FORMATS) {
          menu.addItem((item) =>
            item
              .setTitle(t.menuExport(FORMAT_NAMES[format]))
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
      const t = this.t;
      this.engine = (async () => {
        checkEngineSupport();
        let notice = new Notice(t.preparing, 0);
        try {
          const wasm = await loadEngine(cacheStorageStore(), {
            confirmDownload: async () => {
              // Hidden while the question is open; a hidden Notice cannot be shown again, so the download gets
              // a new one for its progress.
              notice.hide();
              const choice = await new ChoiceModal(
                this.app,
                t.downloadTitle,
                [t.downloadWhy(PANDOC_RELEASE.version, Math.round(PANDOC_RELEASE.wasmBytes / 1e6)), t.downloadPrivacy],
                [
                  { label: t.download, value: 'yes', cta: true },
                  { label: t.cancel, value: 'no' },
                ],
              ).ask();
              if (choice === 'yes') notice = new Notice(t.downloading, 0);
              return choice === 'yes';
            },
            onProgress: (loaded, total) => notice.setMessage(t.downloadingPercent(Math.floor((100 * loaded) / total))),
          });
          notice.setMessage(t.starting);
          const client = new EngineClient(wasm, t, () => {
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
    const t = this.t;
    try {
      const vault = this.app.vault;
      const prepared = await prepareNote(await vault.cachedRead(file), file.path, {
        resolve: (link, from) => this.resolveLink(link, from),
        readText: (target) => vault.cachedRead(/** @type {TFile} */ (vault.getFileByPath(target.path))),
        readBinary: async (target) => new Uint8Array(await vault.readBinary(/** @type {TFile} */ (vault.getFileByPath(target.path)))),
      }, t.noteWarnings);
      const client = await this.startEngine();
      const notice = new Notice(t.converting(file.basename), 0);
      let result;
      try {
        result = await client.convert(
          prepared.markdown,
          { format, title: file.basename, mark: true, resources: prepared.resources, clipboardCopy: false, toc: this.settings.toc, smartArt: this.settings.smartArt, diagramSource: this.settings.diagramSource, lang: navigator.language },
          (progress) => {
            if (progress.step === 'diagrams' && progress.total) notice.setMessage(t.diagramProgress(progress.done, progress.total));
          },
        );
      } finally {
        notice.hide();
      }
      const path = await this.outputPath(file, format);
      const data = result.document.buffer.slice(result.document.byteOffset, result.document.byteOffset + result.document.byteLength);
      await vault.createBinary(path, data);
      const warnings = [...prepared.warnings, ...result.warnings];
      if (warnings.length > 0) new WarningsModal(this.app, t, path, warnings).open();
      else new Notice(t.written(path));
    } catch (err) {
      if (err instanceof EngineLoadError && err.reason === 'declined') return;
      new Notice(t.failed(failureText(err, t)), 10000);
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
   * Where the document goes: the chosen folder or the note's own, under the note's name followed by the date
   * and time (packages/web/src/file-name.mjs). Exporting again never replaces the previous document, which may
   * be open in Word; a second export within the same minute takes the next free number.
   * @param {TFile} file
   * @param {Format} format
   */
  async outputPath(file, format) {
    const folder = normalizePath(this.settings.outputFolder.trim() || file.parent?.path || '/');
    const dir = folder === '/' ? '' : `${folder}/`;
    if (dir && !this.app.vault.getFolderByPath(folder)) await this.app.vault.createFolder(folder);
    const base = `${dir}${timestamped(file.basename)}`;
    for (let n = 1; ; n += 1) {
      const path = n === 1 ? `${base}.${format}` : `${base} (${n}).${format}`;
      if (!this.app.vault.getAbstractFileByPath(path)) return path;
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
    const t = this.plugin.t;
    containerEl.empty();
    new Setting(containerEl)
      .setName(t.outputFolder)
      .setDesc(t.outputFolderDesc)
      .addText((text) =>
        text
          .setPlaceholder(t.outputFolderPlaceholder)
          .setValue(this.plugin.settings.outputFolder)
          .onChange(async (value) => {
            this.plugin.settings.outputFolder = value;
            await this.plugin.saveSettings();
          }),
      );
    new Setting(containerEl)
      .setName(t.toc)
      .setDesc(t.tocDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.toc).onChange(async (value) => {
          this.plugin.settings.toc = value;
          await this.plugin.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName(t.smartArt)
      .setDesc(t.smartArtDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.smartArt).onChange(async (value) => {
          this.plugin.settings.smartArt = value;
          await this.plugin.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName(t.diagramSource)
      .setDesc(t.diagramSourceDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.diagramSource).onChange(async (value) => {
          this.plugin.settings.diagramSource = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}
