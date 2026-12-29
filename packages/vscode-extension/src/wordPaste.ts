import * as vscode from 'vscode';
import { loadEngine, type WordPasteEngine } from './previewPanel';
import { ProcessPandoc } from './previewPandoc';
import { MARKDOWN_GLOB } from './mermaidBlocks';

/**
 * "Paste from Office as Markdown": what was copied in Word, Excel or PowerPoint, pasted into a Markdown file as Markdown (ADR 0014 §D).
 * So is an AI assistant's answer, or any page with headings, a table or a diagram whose plain text has lost them.
 *
 * VS Code gives an extension the clipboard's HTML only through its paste API (final since 1.97). The extension
 * still runs on older versions, without this command. Ctrl+V keeps pasting plain text: the Markdown is offered by
 * the button VS Code shows after a paste, by *Paste As…*, and by this extension's own command. Whoever wants it on
 * Ctrl+V says so in `editor.pasteAs.preferences` ({@link KIND}).
 *
 * The reading is the site's (`packages/cli/src/word/word-clipboard.mjs`, in dist/preview/engine.cjs), over the
 * sandboxed Pandoc of the preview. After an ordinary paste it starts only once the person picks the Markdown
 * (`resolveDocumentPasteEdit`), so that Ctrl+V never waits for it. *Paste As…* never calls that function (read in
 * VS Code 1.150's own code): there, the Markdown is made at once.
 */

/** The paste's name in `editor.pasteAs.preferences` and for `editor.action.pasteAs`. */
export const KIND = 'markdown.md2nativedocx';
const CONTEXT_KEY = 'md2nativedocx.canPasteWord';

// The part of the paste API used here: @types/vscode is the extension's minimum version's (1.85), which has none.
interface PasteEditKind {
  append(...parts: string[]): PasteEditKind;
}
interface PasteEdit {
  insertText: string;
  yieldTo?: readonly PasteEditKind[];
}
/** `triggerKind`: 0 for an ordinary paste, 1 for *Paste As…*; `only`: the kind asked for, as by this extension's command. */
interface PasteContext {
  triggerKind: number;
  only?: unknown;
}
interface PasteApi {
  DocumentPasteEdit: new (insertText: string, title: string, kind: PasteEditKind) => PasteEdit;
  DocumentDropOrPasteEditKind: { Empty: PasteEditKind; Text: PasteEditKind };
  register(
    selector: vscode.DocumentSelector,
    provider: {
      provideDocumentPasteEdits(document: vscode.TextDocument, ranges: readonly vscode.Range[], data: vscode.DataTransfer, context: PasteContext): Promise<PasteEdit[] | undefined>;
      resolveDocumentPasteEdit(edit: PasteEdit): Promise<PasteEdit>;
    },
    metadata: { providedPasteEditKinds: readonly PasteEditKind[]; pasteMimeTypes: readonly string[] },
  ): vscode.Disposable;
}

/** The paste API, or `undefined` before VS Code 1.97. */
function pasteApi(): PasteApi | undefined {
  const api = vscode as unknown as Partial<PasteApi>;
  const languages = vscode.languages as unknown as { registerDocumentPasteEditProvider?: PasteApi['register'] };
  if (!languages.registerDocumentPasteEditProvider || !api.DocumentPasteEdit || !api.DocumentDropOrPasteEditKind) return undefined;
  return {
    DocumentPasteEdit: api.DocumentPasteEdit,
    DocumentDropOrPasteEditKind: api.DocumentDropOrPasteEditKind,
    register: languages.registerDocumentPasteEditProvider.bind(vscode.languages),
  };
}

/** What the paste needs from the extension. */
export interface WordPasteHost {
  /** The Pandoc program, provisioned as for an export; `undefined` for `pandoc` on `PATH`. */
  pandocBin(progress: vscode.Progress<{ message?: string }>): Promise<string | undefined>;
  /** Tells the person that the Markdown could not keep `count` kinds of things, which the log names. */
  changed(count: number): void;
  /** What the way back changed, and failures. */
  log(line: string): void;
}

/** What a paste offered holds until the person picks it. */
interface Pending {
  html: string;
  plain: string;
  before: string;
  after: string;
}

export function registerWordPaste(host: WordPasteHost): vscode.Disposable[] {
  const api = pasteApi();
  if (!api) return [];
  const kind = KIND.split('.').reduce((k, part) => k.append(part), api.DocumentDropOrPasteEditKind.Empty);
  const pending = new WeakMap<PasteEdit, Pending>();
  void vscode.commands.executeCommand('setContext', CONTEXT_KEY, true);
  return [
    vscode.commands.registerCommand('md2nativedocx.pasteWordAsMarkdown', () => vscode.commands.executeCommand('editor.action.pasteAs', { kind: KIND })),
    api.register(
      [{ language: 'markdown' }, { language: 'quarto' }, { pattern: MARKDOWN_GLOB }],
      {
        async provideDocumentPasteEdits(document, ranges, data, context) {
          const html = (await data.get('text/html')?.asString()) ?? '';
          if (html === '') return undefined;
          const plain = (await data.get('text/plain')?.asString()) ?? '';
          const engine = loadEngine();
          const office = engine.isOfficeHtml(html);
          if (!office && !engine.isStructuredHtml(html, plain)) return undefined;
          const at = ranges[0] ?? new vscode.Range(0, 0, 0, 0);
          const edit = new api.DocumentPasteEdit('', office ? vscode.l10n.t('Paste from Office as Markdown') : vscode.l10n.t('Paste as Markdown'), kind);
          edit.yieldTo = [api.DocumentDropOrPasteEditKind.Text];
          const eol = /\r\n/g;
          const paste: Pending = {
            html,
            plain,
            before: document.getText(new vscode.Range(new vscode.Position(0, 0), at.start)).replace(eol, '\n'),
            after: document.getText(new vscode.Range(at.end, document.lineAt(document.lineCount - 1).range.end)).replace(eol, '\n'),
          };
          // In the list of *Paste As…* nothing is chosen yet: what the Markdown changed is said in the log alone.
          if (context.triggerKind === 1) edit.insertText = await markdownOf(paste, host, context.only !== undefined);
          else pending.set(edit, paste);
          return [edit];
        },
        async resolveDocumentPasteEdit(edit) {
          const paste = pending.get(edit);
          if (paste) edit.insertText = await markdownOf(paste, host, true);
          return edit;
        },
      },
      { providedPasteEditKinds: [kind], pasteMimeTypes: ['text/html'] },
    ),
  ];
}

/** The Markdown to insert; the plain text, with the reason said, when the content cannot be read. */
async function markdownOf(paste: Pending, host: WordPasteHost, chosen: boolean): Promise<string> {
  const engine: WordPasteEngine = loadEngine();
  let pandoc: ProcessPandoc | undefined;
  try {
    const bin = await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: vscode.l10n.t('Converting to Markdown…') }, (progress) => host.pandocBin(progress));
    const runner = new ProcessPandoc(bin ?? 'pandoc');
    pandoc = runner;
    const { markdown, report } = await engine.markdownFromOfficeHtml((options, stdin, files) => runner.convert(options, stdin, files), paste.html, { plain: paste.plain });
    const language = vscode.env.language.slice(0, 2);
    const wayBack = engine.WAY_BACK_NOTES[language] ?? engine.WAY_BACK_NOTES['en'];
    const kept = engine.wayBackNotes({ wayBack }, { ...report, unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, beyond: undefined });
    const changed = engine.wayBackNotes({ wayBack }, { ...report, revisions: 0, comments: 0 });
    for (const note of [...kept, ...changed]) host.log(note);
    if (chosen && changed.length > 0) host.changed(changed.length);
    return engine.placedMarkdown(markdown, paste.before, paste.after);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    host.log(`paste as Markdown: ${reason}`);
    if (chosen) void vscode.window.showErrorMessage(vscode.l10n.t('The content was pasted as plain text: {0}', reason));
    return paste.plain;
  } finally {
    pandoc?.dispose();
  }
}
