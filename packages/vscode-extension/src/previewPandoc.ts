import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Pandoc for the live preview (previewPanel.ts), as the Pandoc program run once per call: the runner the
 * site's preview engine (`packages/web/src/preview-engine.mjs`) takes, which `pandoc.wasm` is on the site.
 *
 * The preview reads the person's Markdown, which may come from anyone, so every run is sandboxed whatever
 * the export settings say: `--sandbox` (Pandoc reads no file and no URL but those on its command line) and
 * `MD2NATIVEDOCX_SANDBOX=1`, under which citations.lua drops a bibliography or citation style the document
 * names (Pandoc's sandbox does not cover citeproc; AGENTS.md, Security table). Images and raw HTML never
 * reach the HTML (the engine removes them). The command is an argument array, never a shell string
 * (AGENTS.md rule 4), and a run that outlives {@link RUN_TIMEOUT_MS} is killed.
 */

/** Options as the engine gives them (`pandoc.wasm`'s JSON options). */
export type PandocOptions = Record<string, unknown>;

export interface PandocAnswer {
  stdout: string;
  stderr: string;
}

/** A run longer than this is killed: the preview of one section, or of a whole long document, takes ~1 s. */
const RUN_TIMEOUT_MS = 30_000;

/** The one document an engine may hand over to read: equations taken from Word's clipboard (word-clipboard.mjs). */
const INPUT_NAME = 'input.docx';

/** Filter and template names the engine may pass: plain file names, so none can point outside the private folder. */
const FILTER_NAME = /^[a-z][a-z0-9-]*\.lua$/;
const TEMPLATE_NAME = /^[a-z][a-z0-9-]*\.html$/;

/**
 * `pandoc.wasm`'s options as Pandoc's command line. Only what the preview engine uses is mapped; anything
 * else is refused rather than dropped, so a change in the engine cannot silently change the preview.
 * @param filePath Where a filter named in `options.filters`, or the template named in `options.template`, lies on disk.
 */
export function pandocArguments(options: PandocOptions, filePath: (name: string) => string): string[] {
  const args = ['--sandbox'];
  const inputs: string[] = [];
  for (const [key, value] of Object.entries(options)) {
    if (key === 'from' && typeof value === 'string') args.push('--from', value);
    else if (key === 'to' && typeof value === 'string') args.push('--to', value);
    else if (key === 'filters' && Array.isArray(value)) {
      for (const name of value) {
        if (typeof name !== 'string' || !FILTER_NAME.test(name)) throw new PreviewPandocError(`unexpected filter name: ${String(name)}`);
        args.push('--lua-filter', filePath(name));
      }
    } else if (key === 'input-files' && Array.isArray(value) && value.length === 1 && value[0] === INPUT_NAME) inputs.push(filePath(INPUT_NAME));
    else if (key === 'wrap' && value === 'none') args.push('--wrap=none');
    else if (key === 'columns' && value === 1) args.push('--columns=1');
    else if (key === 'standalone' && value === true) args.push('--standalone');
    else if (key === 'template' && typeof value === 'string') {
      if (!TEMPLATE_NAME.test(value)) throw new PreviewPandocError(`unexpected template name: ${value}`);
      args.push('--template', filePath(value));
    } else if (key === 'html-math-method' && (value as { method?: unknown } | null)?.method === 'mathml') args.push('--mathml');
    else throw new PreviewPandocError(`unexpected Pandoc option for the preview: ${key}`);
  }
  return [...args, ...inputs];
}

export class PreviewPandocError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreviewPandocError';
  }
}

/** The engine's runner over the Pandoc program at `pandocBin`; {@link ProcessPandoc.dispose} removes its files. */
export class ProcessPandoc {
  /** The filters and the title block's template, written once into a folder of this runner's own. */
  private folder: string | undefined;
  private readonly written = new Map<string, string | Uint8Array>();

  constructor(private readonly pandocBin: string) {}

  convert(options: PandocOptions, stdin: string, files: Record<string, string | Uint8Array> = {}): Promise<PandocAnswer> {
    const args = pandocArguments(options, (name) => this.supportFile(name, files[name]));
    return new Promise((resolve, reject) => {
      const child = spawn(this.pandocBin, args, {
        env: { ...process.env, MD2NATIVEDOCX_SANDBOX: '1' },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: RUN_TIMEOUT_MS,
      });
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
      child.on('error', reject);
      // Pandoc may exit before reading everything (a bad option): the broken pipe is reported by its exit.
      child.stdin.on('error', () => undefined);
      child.on('close', (code, signal) => {
        const stdout = Buffer.concat(out).toString('utf8');
        const stderr = Buffer.concat(err).toString('utf8');
        if (signal) reject(new PreviewPandocError(`Pandoc stopped (${signal}) after ${RUN_TIMEOUT_MS / 1000} s at most`));
        else if (code !== 0) reject(new PreviewPandocError(stderr.trim() || `Pandoc exited with code ${String(code)}`));
        else resolve({ stdout, stderr });
      });
      child.stdin.end(stdin, 'utf8');
    });
  }

  dispose(): void {
    if (this.folder) rmSync(this.folder, { recursive: true, force: true });
    this.folder = undefined;
    this.written.clear();
  }

  /** A filter, a template or the document the engine passes by name, written into this runner's folder. */
  private supportFile(name: string, text: string | Uint8Array | undefined): string {
    if (text === undefined) throw new PreviewPandocError(`no text for ${name}`);
    this.folder ??= mkdtempSync(join(tmpdir(), 'md2nativedocx-preview-'));
    const path = join(this.folder, name);
    if (this.written.get(name) !== text) {
      writeFileSync(path, text);
      this.written.set(name, text);
    }
    return path;
  }
}
