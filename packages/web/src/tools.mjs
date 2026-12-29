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
 * @property {string} [kicker] The badge's first line, the same in every language, in place of "Get it on":
 *   for a tool on several packages of one store, the store's name above each package's.
 * @property {true} [toolPageOnly] Not repeated under the converter pages' heading: those badges are for
 *   the tools most readers install, the others have their tile.
 * @property {string} [download] A file rather than a store: the name it is saved under.
 */
/**
 * @typedef {{ kind: 'word' }
 *   | { kind: 'assistant', name: string, call: string, width: number }
 *   | { kind: 'terminal', lines: { text: string, dim?: boolean }[] }} Art
 * A drawing in place of an image (scripts/tool-art.mjs): Word's ribbon, a conversation with an assistant,
 * or a terminal.
 */
/**
 * @typedef {object} ToolText
 * @property {string} title The <title> (render-page.mjs adds the site's name when it fits), and the link-preview title.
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
 * @property {{ title: string, steps: string[] }} [chat] Said before the steps: installing it in an assistant's chat, in the browser.
 * @property {string} stepsTitle
 * @property {string[]} steps
 */
/**
 * @typedef {object} Tool
 * @property {string} id Also the key of its text in each language file.
 * @property {Record<Language, string>} path Below the site's root, ending with '/'.
 * @property {Store[]} stores Empty while the tool cannot be installed yet.
 * @property {{ src: string, width: number, height: number } | null} image Below the site's root.
 * @property {Art} [art] Drawn when there is no image.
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
    path: { en: 'vscode-extension/', fr: 'fr/extension-vscode/', de: 'de/vscode-erweiterung/', es: 'es/extension-vscode/', ru: 'ru/vscode-extension/', zh: 'zh/vscode-extension/', ar: 'ar/vscode-extension/' },
    stores: [
      { id: 'marketplace', name: 'VS Code Marketplace', href: 'https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx' },
      { id: 'openvsx', name: 'Open VSX', href: 'https://open-vsx.org/extension/md2nativedocx/md2nativedocx' },
      // The same .vsix, attached to each vscode-v* release: for a computer that reaches neither store.
      { id: 'source', name: 'GitHub (.vsix)', href: 'https://github.com/nicolasbridelance/md2nativedocx/releases/latest', toolPageOnly: true },
    ],
    // Recorded in a real VS Code window by packages/vscode-extension/scripts/record-demos.py.
    image: { src: 'tools/vscode-export.gif', width: 960, height: 600 },
  }),
  withText({
    id: 'obsidian-plugin',
    path: { en: 'obsidian-plugin/', fr: 'fr/plugin-obsidian/', de: 'de/obsidian-plugin/', es: 'es/plugin-obsidian/', ru: 'ru/obsidian-plugin/', zh: 'zh/obsidian-plugin/', ar: 'ar/obsidian-plugin/' },
    stores: [{ id: 'obsidian', name: 'Obsidian', href: 'https://community.obsidian.md/plugins/md-to-native-docx' }],
    image: null,
    art: {
      kind: 'terminal',
      lines: [
        { text: '# Report' },
        { text: '![[Architecture#Overview]]' },
        { text: '> [!warning] Before Friday' },
        { text: '```mermaid' },
        { text: '→ report.docx', dim: true },
      ],
    },
  }),
  withText({
    id: 'word-add-in',
    path: { en: 'word-add-in/', fr: 'fr/complement-word/', de: 'de/word-add-in/', es: 'es/complemento-word/', ru: 'ru/word-add-in/', zh: 'zh/word-add-in/', ar: 'ar/word-add-in/' },
    // Until Microsoft's store lists it: the manifest npm run build:site writes (packages/word-addin/scripts/
    // build.mjs), uploaded in Word on the web, put in Word's wef folder on a Mac, registered on Windows by
    // the snippet, or deployed by an organization's Microsoft 365 administrator from its address.
    stores: [{ id: 'manifest', kicker: 'Office Add-in', name: 'manifest.xml', href: 'https://md2nativedocx.com/word/manifest.xml', download: 'md2nativedocx-manifest.xml' }],
    image: null,
    art: { kind: 'word' },
    // Word on Windows reads the add-ins of this registry key at start (what Microsoft's
    // office-addin-dev-settings writes, and packages/word-addin/sideload.ps1 in development): for the
    // current user only, no administrator rights. The value's name is the manifest's <Id>.
    snippet: [
      '$f = "$env:LOCALAPPDATA\\md2nativedocx\\manifest.xml"',
      'New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null',
      'Invoke-WebRequest https://md2nativedocx.com/word/manifest.xml -OutFile $f -UseBasicParsing',
      "$k = 'HKCU:\\Software\\Microsoft\\Office\\16.0\\WEF\\Developer'",
      'if (-not (Test-Path $k)) { New-Item $k | Out-Null }',
      "Set-ItemProperty $k '4271efc9-4be5-4c0e-8c9f-07bb53564022' $f",
    ].join('\n'),
  }),
  withText({
    id: 'mcp-server',
    path: { en: 'mcp-server/', fr: 'fr/serveur-mcp/', de: 'de/mcp-server/', es: 'es/servidor-mcp/', ru: 'ru/mcp-server/', zh: 'zh/mcp-server/', ar: 'ar/mcp-server/' },
    stores: [{ id: 'npm', name: 'npm', href: 'https://www.npmjs.com/package/@md2nativedocx/mcp' }],
    image: null,
    art: { kind: 'assistant', name: 'md2nativedocx', call: 'convert_document', width: 270 },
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
  withText({
    id: 'command-line',
    path: { en: 'command-line/', fr: 'fr/ligne-de-commande/', de: 'de/kommandozeile/', es: 'es/linea-de-comandos/', ru: 'ru/command-line/', zh: 'zh/command-line/', ar: 'ar/command-line/' },
    stores: [{ id: 'npm', name: 'npm', href: 'https://www.npmjs.com/package/@md2nativedocx/cli', toolPageOnly: true }],
    image: null,
    art: {
      kind: 'terminal',
      lines: [
        { text: '$ npx @md2nativedocx/cli report.md -o report.docx' },
        { text: 'Wrote report.docx', dim: true },
        { text: '$ npx @md2nativedocx/cli report.md -o report.odt' },
        { text: 'Wrote report.odt', dim: true },
      ],
    },
    // packages/cli/README.md's usage: the plain run, the options people ask for first, the other formats.
    snippet: [
      'npx @md2nativedocx/cli report.md -o report.docx',
      'npx @md2nativedocx/cli report.md -o report.docx --reference-doc template.docx --toc',
      'npx @md2nativedocx/cli report.md -o report.odt',
      'npx @md2nativedocx/cli deck.md -o deck.pptx',
    ].join('\n'),
  }),
  withText({
    id: 'skill',
    path: { en: 'skill/', fr: 'fr/skill/', de: 'de/skill/', es: 'es/skill/', ru: 'ru/skill/', zh: 'zh/skill/', ar: 'ar/skill/' },
    stores: [
      // Attached to each extension release under this one name (npm run build:skill-zip), so that "latest" always has it.
      { id: 'archive', kicker: 'Claude, ChatGPT', name: 'md2nativedocx-skill.zip', href: 'https://github.com/nicolasbridelance/md2nativedocx/releases/latest/download/md2nativedocx-skill.zip', download: 'md2nativedocx-skill.zip', toolPageOnly: true },
      { id: 'source', name: 'GitHub', href: 'https://github.com/nicolasbridelance/md2nativedocx/tree/main/plugin/skills/md2nativedocx', toolPageOnly: true },
    ],
    image: null,
    art: { kind: 'assistant', name: 'md2nativedocx', call: 'npx @md2nativedocx/cli report.md', width: 386 },
    // plugin/README.md: the plugin for Claude Code (.claude-plugin/marketplace.json at the repository's
    // root), the skills CLI for the other agents (it finds plugin/skills/md2nativedocx/SKILL.md).
    snippet: [
      '# Claude Code',
      '/plugin install md2nativedocx --marketplace nicolasbridelance/md2nativedocx',
      '',
      '# Codex, Cursor, GitHub Copilot, Gemini CLI…',
      'npx skills add nicolasbridelance/md2nativedocx',
    ].join('\n'),
  }),
  withText({
    id: 'developers',
    path: { en: 'developers/', fr: 'fr/developpeurs/', de: 'de/entwickler/', es: 'es/desarrolladores/', ru: 'ru/developers/', zh: 'zh/developers/', ar: 'ar/developers/' },
    stores: [
      { id: 'npm', kicker: 'npm', name: '@md2nativedocx/core', href: 'https://www.npmjs.com/package/@md2nativedocx/core', toolPageOnly: true },
      { id: 'npm', kicker: 'npm', name: '@md2nativedocx/cli', href: 'https://www.npmjs.com/package/@md2nativedocx/cli', toolPageOnly: true },
      { id: 'npm', kicker: 'npm', name: '@md2nativedocx/pptx', href: 'https://www.npmjs.com/package/@md2nativedocx/pptx', toolPageOnly: true },
      { id: 'npm', kicker: 'npm', name: '@md2nativedocx/pandoc-filter', href: 'https://www.npmjs.com/package/@md2nativedocx/pandoc-filter', toolPageOnly: true },
    ],
    image: null,
    art: {
      kind: 'terminal',
      lines: [
        { text: "import { renderDiagram } from '@md2nativedocx/core';" },
        { text: '' },
        { text: "const r = renderDiagram('flowchart LR\\n  A --> B');" },
        { text: "// r.kind: 'shapes', r.fragment: '<w:p>…'", dim: true },
      ],
    },
    // Each package's public entry point, as its README and TSDoc describe it (renderDiagram in
    // packages/core/src/render-diagram.ts, convert in packages/cli/README.md, exportPptx in
    // packages/pptx/src/write-pptx.ts).
    snippet: [
      "// One diagram, no Pandoc: a Word fragment and the parts it needs",
      "import { renderDiagram } from '@md2nativedocx/core';",
      "const { kind, fragment, parts } = renderDiagram('flowchart LR\\n  A --> B');",
      '',
      '// A whole document, Pandoc installed: the .docx as a Buffer',
      "import { convert } from '@md2nativedocx/cli';",
      "const { document, warnings } = await convert('# Report\\n\\n…');",
      '',
      '// One slide per Mermaid block: the .pptx as a Buffer',
      "import { exportPptx } from '@md2nativedocx/pptx';",
      'const { buffer } = await exportPptx(markdown);',
    ].join('\n'),
  }),
];

export { LANGUAGES };
