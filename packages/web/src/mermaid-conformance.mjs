/**
 * The Mermaid conformance figures the commitments page quotes (src/lang/, commitmentsText): how many
 * official examples of this Mermaid release convert without a single remark. They are the baseline the
 * core's CI locks (test-corpus/mermaid-official/, mermaid-official.test.ts: no example throws or is
 * drawn as another type, none of these clean ones may start to warn); test/site-pages.test.mjs checks
 * that they still match it. Their own module so each language file can import them without a cycle
 * through i18n.mjs.
 */
export const MERMAID_CONFORMANCE = { version: '12.3.0', examples: 541, clean: 515 };

/** The clean share, rounded down so the page never rounds up a promise. */
export const MERMAID_CLEAN_PERCENT = Math.floor((MERMAID_CONFORMANCE.clean / MERMAID_CONFORMANCE.examples) * 100);
