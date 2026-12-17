/**
 * Build a patched `reference.docx` file from `basePath`: {@link patchReferencePackage} (`referencePackage.mjs`,
 * free of Node imports so the browser converter runs it too) on an adm-zip archive, written to a scratch
 * directory. Every pure step lives there and is re-exported here, so existing imports keep working.
 *
 * Returns `null` when every option is unset (the common case — no export
 * customization active): callers should keep using `basePath` unchanged.
 * Otherwise returns `{ path, dir }`: `path` is the patched `.docx` (pass it to
 * Pandoc's `--reference-doc`), `dir` is the scratch directory the caller must
 * `rmSync(dir, { recursive: true, force: true })` once Pandoc has run.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { patchReferencePackage } from './referencePackage.mjs';
import { admZipPackage } from './docxFiles.mjs';
import { AdmZip } from './zipUtils.mjs';

export * from './referencePackage.mjs';

/**
 * @param {string} basePath the template to start from: the bundled one, or a custom one the caller resolved
 * @param {Record<string, any>} [rawOptions] see {@link patchReferencePackage}
 * @returns {{ path: string, dir: string } | null}
 */
export function buildReferenceDoc(basePath, rawOptions = {}) {
  const zip = new AdmZip(basePath);
  if (!patchReferencePackage(admZipPackage(zip), rawOptions)) return null;
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-refdoc-'));
  try {
    const workDocx = join(dir, 'reference.docx');
    zip.writeZip(workDocx);
    return { path: workDocx, dir };
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}
