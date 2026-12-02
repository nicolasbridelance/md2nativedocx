import { execFile } from 'node:child_process';

/**
 * Puts HTML (with a plain-text alternative) on the system clipboard, for "Copy for Word". VS Code's own
 * clipboard API writes plain text only, so the platform's tools do it:
 * - Windows: Windows PowerShell and .NET's `DataObject`, with the HTML in the CF_HTML format Word reads
 *   (`cfHtml()`); the same route the paste tests use (docs/history/spike-copy-as-word-2026-12.md).
 * - macOS: `osascript` (JavaScript for Automation) and `NSPasteboard`, `public.html` plus plain text.
 *   Not yet checked against Word for Mac.
 *
 * The content goes through stdin, never through the command line: the scripts are constants and the
 * arguments a fixed array (AGENTS.md rule 4).
 */

/** Raised when this platform has no clipboard route, or when the system tool fails. */
export class ClipboardWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClipboardWriteError';
  }
}

const HEADER = 'Version:0.9\r\nStartHTML:{0}\r\nEndHTML:{1}\r\nStartFragment:{2}\r\nEndFragment:{3}\r\n';
const START = '<!--StartFragment-->';
const END = '<!--EndFragment-->';

/**
 * The Windows CF_HTML form of an HTML document: a header giving byte offsets (UTF-8) of the document and
 * of the fragment between `<!--StartFragment-->` and `<!--EndFragment-->`. Without those markers the
 * whole body is the fragment.
 */
export function cfHtml(html: string): Buffer {
  const pad = (n: number): string => String(n).padStart(10, '0');
  const headerLength = Buffer.byteLength(HEADER.replace(/\{\d\}/g, pad(0)), 'utf8');
  let startMarker = html.indexOf(START);
  let endMarker = html.indexOf(END);
  let doc = html;
  if (startMarker < 0 || endMarker < startMarker) {
    const open = /<body[^>]*>/i.exec(html);
    const close = html.search(/<\/body>/i);
    const from = open ? open.index + open[0].length : 0;
    const to = close >= from ? close : html.length;
    doc = `${html.slice(0, from)}${START}${html.slice(from, to)}${END}${html.slice(to)}`;
    startMarker = doc.indexOf(START);
    endMarker = doc.indexOf(END);
  }
  const startFragment = headerLength + Buffer.byteLength(doc.slice(0, startMarker + START.length), 'utf8');
  const endFragment = headerLength + Buffer.byteLength(doc.slice(0, endMarker), 'utf8');
  const endHtml = headerLength + Buffer.byteLength(doc, 'utf8');
  const header = HEADER.replace('{0}', pad(headerLength)).replace('{1}', pad(endHtml)).replace('{2}', pad(startFragment)).replace('{3}', pad(endFragment));
  return Buffer.from(header + doc, 'utf8');
}

const WINDOWS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Windows.Forms',
  '$j = [Console]::In.ReadToEnd() | ConvertFrom-Json',
  '$d = New-Object System.Windows.Forms.DataObject',
  "$d.SetData('HTML Format', (New-Object System.IO.MemoryStream(,[Convert]::FromBase64String($j.html))))",
  '$d.SetData([System.Windows.Forms.DataFormats]::UnicodeText, [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($j.text)))',
  '[System.Windows.Forms.Clipboard]::SetDataObject($d, $true)',
].join('; ');

const MAC_SCRIPT = [
  "ObjC.import('AppKit');",
  'function run() {',
  '  const data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;',
  '  const j = JSON.parse($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding).js);',
  '  const pb = $.NSPasteboard.generalPasteboard;',
  '  pb.clearContents;',
  "  pb.setStringForType($(j.html), 'public.html');",
  "  pb.setStringForType($(j.text), 'public.utf8-plain-text');",
  '}',
].join('\n');

/** Whether `writeHtmlClipboard` has a route on this platform. */
export function canWriteHtmlClipboard(platform: NodeJS.Platform = process.platform): boolean {
  return platform === 'win32' || platform === 'darwin';
}

/** Put `html` and its plain-text alternative on the clipboard. */
export function writeHtmlClipboard(html: string, text: string, platform: NodeJS.Platform = process.platform): Promise<void> {
  let command: string;
  let args: string[];
  let input: string;
  if (platform === 'win32') {
    command = 'powershell.exe';
    args = ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_SCRIPT];
    input = JSON.stringify({ html: cfHtml(html).toString('base64'), text: Buffer.from(text, 'utf8').toString('base64') });
  } else if (platform === 'darwin') {
    command = 'osascript';
    args = ['-l', 'JavaScript', '-e', MAC_SCRIPT];
    input = JSON.stringify({ html, text });
  } else {
    return Promise.reject(new ClipboardWriteError('copying for Word needs Windows or macOS'));
  }
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, { windowsHide: true, timeout: 30_000, maxBuffer: 1024 * 1024 }, (err, _stdout, stderr) => {
      if (err) reject(new ClipboardWriteError(`${command}: ${String(stderr || err.message).trim()}`));
      else resolve();
    });
    child.stdin?.end(input, 'utf8');
  });
}
