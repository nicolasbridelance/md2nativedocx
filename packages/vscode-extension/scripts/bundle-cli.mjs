#!/usr/bin/env node
/**
 * Puts a self-contained copy of the CLI into dist/vendor/ (scripts/vendor-cli.mjs), for packaging into the
 * .vsix. Installed from the Marketplace, the extension lives in its own isolated folder with no npm workspace
 * around it, so `resolveCliBin()` (src/exportService.ts) cannot rely on
 * `require.resolve('@md2nativedocx/cli/...')` the way it does in the monorepo. The derived .odt template's
 * BSD-3 notice is in this extension's THIRD_PARTY_NOTICES.md.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vendorCli } from '../../../scripts/vendor-cli.mjs';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
await vendorCli({ outDir: join(dist, 'vendor'), licensesDir: join(dist, 'licenses') });
console.log(`Vendored CLI bundle ready: ${join(dist, 'vendor')}`);
