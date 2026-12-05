/**
 * What this build is, for the feedback report (feedback-report.mjs): the core's version and the commit the
 * site was built from. The build writes both in place of `globalThis.MD2NATIVEDOCX_BUILD` (esbuild's
 * `define`, scripts/build.mjs and the Word add-in's); run unbundled, as in the tests, it says `dev`.
 */

/** @type {{ core: string, commit: string }} */
export const BUILD_INFO = /** @type {any} */ (globalThis).MD2NATIVEDOCX_BUILD ?? { core: 'dev', commit: 'dev' }; // replaced at build time, absent from the global's type
