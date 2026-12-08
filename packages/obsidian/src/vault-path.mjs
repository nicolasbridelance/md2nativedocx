/**
 * The vault path `link` names from the folder of the note at `fromPath`, `.` and `..` resolved, or `null` when it
 * climbs out of the vault. A path only: whether a file is there is asked of Obsidian's vault, which knows no file
 * outside the vault (AGENTS.md, security table, Obsidian plugin row).
 * @param {string} link
 * @param {string} fromPath
 * @returns {string | null}
 */
export function vaultRelativePath(link, fromPath) {
  const parts = fromPath.split('/').slice(0, -1);
  for (const part of link.replace(/\\/g, '/').split('/')) {
    if (part === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else if (part !== '.' && part !== '') parts.push(part);
  }
  return parts.join('/');
}
