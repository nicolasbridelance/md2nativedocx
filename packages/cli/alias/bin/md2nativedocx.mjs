#!/usr/bin/env node
/**
 * `npx md2nativedocx`: runs the CLI of @md2nativedocx/cli, unchanged.
 *
 * This package exists so the command people (and AI agents) type first, the project's own name, runs the
 * real converter instead of failing, and so no one else can publish code under that name for them to run.
 * It holds no logic: it loads the CLI's own entry file, which reads the same `process.argv`. The CLI's
 * `exports` keep that file private, so it is found from the CLI's `package.json`; the dependency is pinned to
 * the exact CLI version published with this one, so the file is always there.
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const cliRoot = dirname(require.resolve('@md2nativedocx/cli/package.json'));
await import(pathToFileURL(join(cliRoot, 'bin', 'md2nativedocx.mjs')).href);
