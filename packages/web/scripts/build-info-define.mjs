// The esbuild `define` that writes what a build is into src/build-info.mjs: the core's version and the
// commit (GITHUB_SHA in CI, else the checkout's HEAD). Used by this site's build and the Word add-in's.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** @returns {Record<string, string>} */
export function buildInfoDefine() {
  const core = JSON.parse(readFileSync(new URL('../../core/package.json', import.meta.url), 'utf8')).version;
  let commit = process.env.GITHUB_SHA ?? '';
  if (!commit) {
    try {
      commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    } catch {
      commit = 'unknown'; // not a Git checkout (a source archive): the report says so rather than failing the build
    }
  }
  return { 'globalThis.MD2NATIVEDOCX_BUILD': JSON.stringify({ core, commit: commit.slice(0, 7) }) };
}
