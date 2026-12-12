/**
 * The name of an exported file when `md2nativedocx.timestampExports` is on (the default): the source's name
 * followed by the date and time of the export, `notes 2026-12-10 14-32.docx`. Exporting again never replaces
 * the previous document, which may be open in Word or synced by OneDrive (the incident behind the
 * `OutputLockedError` recovery). The same form as the site, the Word add-in and the Obsidian plugin
 * (`packages/web/src/file-name.mjs`, whose `timestamped` this mirrors: the extension's TypeScript build
 * stays inside its own package).
 */

/** The name a document's `.docx` goes by, before any date and time: `notes.md` gives `notes.docx`. */
export function wordFileName(sourceName: string): string {
  return `${sourceName.replace(/\.[^.]+$/, '')}.docx`;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** `base` followed by the local date and time, to the minute: sorts by date in a folder, holds no colon. */
export function timestamped(base: string, date: Date): string {
  return `${base} ${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}-${two(date.getMinutes())}`;
}

/**
 * `path` itself when nothing is there yet, else the first of `name (2).ext`, `name (3).ext`… that is free:
 * two exports within the same minute.
 */
export function freePath(path: string, exists: (candidate: string) => boolean): string {
  if (!exists(path)) return path;
  const dot = path.lastIndexOf('.');
  const stem = dot > Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) ? path.slice(0, dot) : path;
  const ext = path.slice(stem.length);
  for (let n = 2; ; n += 1) {
    const candidate = `${stem} (${n})${ext}`;
    if (!exists(candidate)) return candidate;
  }
}
