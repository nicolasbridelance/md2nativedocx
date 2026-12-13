import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The `tar` that unpacks a downloaded archive, `.zip` included.
 *
 * On Windows, the system's own by its full path: when VS Code is started from Git Bash, `tar` on `PATH` is GNU tar,
 * which reads no `.zip` and takes `C:` for the name of a remote machine. Every download was then lost, and made
 * again at the next export (2026-12-13).
 */
export function tarCommand(platform: NodeJS.Platform = process.platform, systemRoot = process.env['SystemRoot']): string {
  if (platform !== 'win32' || !systemRoot) return 'tar';
  const system = join(systemRoot, 'System32', 'tar.exe');
  return existsSync(system) ? system : 'tar';
}
