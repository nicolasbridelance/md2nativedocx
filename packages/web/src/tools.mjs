/**
 * The site's tool pages: one per way of using md2nativedocx without this site, each at its own address in
 * every language, so the "Get it on…" badges of the converter pages lead to a page this project writes
 * rather than straight to a store listing. scripts/build.mjs writes them from src/tool.html; their words
 * are in src/lang/ (toolText), next to the converter's.
 */

import { LANGUAGES, toolTextOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/**
 * @typedef {object} Store Where the tool is installed from.
 * @property {string} name The store's own name, the same in every language.
 * @property {string} href
 * @property {string} id The badge's icon and colour (styles.css .badge[data-store]).
 */
/**
 * @typedef {object} ToolText
 * @property {string} title The <title> after "md2nativedocx: ", and the link-preview title.
 * @property {string} description The search-result snippet.
 * @property {string} titleLead
 * @property {string} titleAccent
 * @property {string} tagline
 * @property {string} catalog The tool's name on the converter pages' tiles.
 * @property {string} catalogText
 * @property {string} badge The badge's second line when the tool has no store yet.
 * @property {string} [status] Said first on a tool not available yet.
 * @property {string} [imageAlt]
 * @property {{ title: string, text: string }[]} features
 * @property {string} stepsTitle
 * @property {string[]} steps
 */
/**
 * @typedef {object} Tool
 * @property {string} id Also the key of its text in each language file.
 * @property {Record<Language, string>} path Below the site's root, ending with '/'.
 * @property {Store[]} stores Empty while the tool cannot be installed yet.
 * @property {{ src: string, width: number, height: number } | null} image Below the site's root.
 * @property {string} [snippet] Shown under the steps as code, the same in every language: what the steps
 *   ask to paste somewhere.
 * @property {Record<Language, ToolText>} text
 */

/** @param {Omit<Tool, 'text'>} tool @returns {Tool} */
const withText = (tool) => ({ ...tool, text: /** @type {Record<Language, ToolText>} */ (toolTextOf(tool.id)) });

/** @type {Tool[]} */
export const TOOLS = [
  withText({
    id: 'vscode-extension',
    path: { en: 'vscode-extension/', fr: 'fr/extension-vscode/', de: 'de/vscode-erweiterung/', es: 'es/extension-vscode/', ru: 'ru/vscode-extension/', zh: 'zh/vscode-extension/' },
    stores: [
      { id: 'marketplace', name: 'VS Code Marketplace', href: 'https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx' },
      { id: 'openvsx', name: 'Open VSX', href: 'https://open-vsx.org/extension/md2nativedocx/md2nativedocx' },
    ],
    // Recorded in a real VS Code window by packages/vscode-extension/scripts/record-demos.py.
    image: { src: 'tools/vscode-export.gif', width: 960, height: 600 },
  }),
  withText({
    id: 'word-add-in',
    path: { en: 'word-add-in/', fr: 'fr/complement-word/', de: 'de/word-add-in/', es: 'es/complemento-word/', ru: 'ru/word-add-in/', zh: 'zh/word-add-in/' },
    stores: [],
    image: null,
  }),
  withText({
    id: 'mcp-server',
    path: { en: 'mcp-server/', fr: 'fr/serveur-mcp/', de: 'de/mcp-server/', es: 'es/servidor-mcp/', ru: 'ru/mcp-server/', zh: 'zh/mcp-server/' },
    stores: [{ id: 'npm', name: 'npm', href: 'https://www.npmjs.com/package/@md2nativedocx/mcp' }],
    image: null,
    // packages/mcp/README.md's configuration, the one every MCP client reads in some form.
    snippet: [
      '{',
      '  "mcpServers": {',
      '    "md2nativedocx": {',
      '      "command": "npx",',
      '      "args": ["-y", "@md2nativedocx/mcp"]',
      '    }',
      '  }',
      '}',
    ].join('\n'),
  }),
];

export { LANGUAGES };
