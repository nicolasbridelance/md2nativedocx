// The tool pages' drawings, for the tools that have no recording yet. Drawn, not screenshots: no vendor's
// artwork, and they speak every language of the site. Colours come from styles.css (classes only: the CSP
// allows no inline style).

// The Word add-in page's drawing: Word's Home tab with the add-in's Markdown group, above a page where a
// pasted flowchart has just landed as shapes. The words are Word's and the add-in's own in each language
// (packages/word-addin/manifest.xml).

/**
 * @param {{ artHome?: string, artPaste?: string, artFile?: string, artSettings?: string }} text
 * @param {(text: string) => string} escapeHtml
 * @returns {string}
 */
export function wordAddInArt(text, escapeHtml) {
  const e = (/** @type {string | undefined} */ s) => escapeHtml(s ?? '');
  return `    <figure class="hero-art" aria-hidden="true">
      <svg viewBox="0 0 460 316" width="460" height="316" focusable="false">
        <defs>
          <marker id="art-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" class="art-tip"/>
          </marker>
        </defs>
        <rect class="art-window" x="0" y="0" width="460" height="316" rx="12"/>
        <text class="art-tab" x="24" y="26">${e(text.artHome)}</text>
        <rect class="art-tab-line" x="20" y="34" width="64" height="3" rx="1.5"/>
        <rect class="art-ribbon" x="0" y="40" width="460" height="92"/>
        <rect class="art-line" x="18" y="54" width="26" height="22" rx="4"/>
        <rect class="art-line" x="52" y="54" width="60" height="6" rx="3"/>
        <rect class="art-line" x="52" y="66" width="44" height="6" rx="3"/>
        <rect class="art-line" x="52" y="78" width="52" height="6" rx="3"/>
        <path class="art-separator" d="M124 50 V122"/>
        <rect class="art-button" x="136" y="50" width="128" height="64" rx="8"/>
        <path class="art-button-icon" d="M187 56 h18 l6 6 v22 h-24 z M205 56 v6 h6 M192 68 h14 M192 74 h14 M192 80 h9"/>
        <text class="art-button-text" x="200" y="102">${e(text.artPaste)}</text>
        <path class="art-small-icon" d="M276 56 h9 l4 4 v11 h-13 z"/>
        <text class="art-ribbon-text" x="296" y="67">${e(text.artFile)}</text>
        <circle class="art-small-icon" cx="282.5" cy="88" r="5.5"/>
        <text class="art-ribbon-text" x="296" y="92">${e(text.artSettings)}</text>
        <text class="art-group-label" x="236" y="126">Markdown</text>
        <path class="art-separator" d="M386 50 V122"/>
        <rect class="art-page" x="40" y="148" width="380" height="168" rx="4"/>
        <rect class="art-line strong" x="72" y="166" width="120" height="8" rx="4"/>
        <rect class="art-line" x="72" y="184" width="300" height="5" rx="2.5"/>
        <rect class="art-line" x="72" y="195" width="250" height="5" rx="2.5"/>
        <rect class="art-node" x="80" y="226" width="82" height="30" rx="6"/>
        <path class="art-edge" d="M162 241 H196" marker-end="url(#art-tip)"/>
        <polygon class="art-node decision" points="240,220 282,241 240,262 198,241"/>
        <path class="art-edge" d="M282 241 H316" marker-end="url(#art-tip)"/>
        <rect class="art-node" x="318" y="226" width="82" height="30" rx="6"/>
        <rect class="art-line" x="72" y="282" width="280" height="5" rx="2.5"/>
        <rect class="art-caret" x="72" y="292" width="2" height="14"/>
      </svg>
    </figure>`;
}

// The MCP server page's drawing: a conversation where someone asks for a Word document, the assistant calls
// convert_document (the server's own tool name, packages/mcp) and hands over the file, its flowchart drawn
// as shapes. No assistant's or client's look: a neutral chat.

/**
 * @param {{ artAsk?: string }} text
 * @param {(text: string) => string} escapeHtml
 * @returns {string}
 */
export function mcpServerArt(text, escapeHtml) {
  return `    <figure class="hero-art" aria-hidden="true">
      <svg viewBox="0 0 460 316" width="460" height="316" focusable="false">
        <defs>
          <marker id="art-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" class="art-tip"/>
          </marker>
        </defs>
        <rect class="art-window" x="0" y="0" width="460" height="316" rx="12"/>
        <rect class="art-button" x="130" y="20" width="310" height="36" rx="12"/>
        <text class="art-button-text" x="285" y="42">${escapeHtml(text.artAsk ?? '')}</text>
        <rect class="art-line" x="20" y="72" width="250" height="6" rx="3"/>
        <rect class="art-line" x="20" y="84" width="190" height="6" rx="3"/>
        <rect class="art-code" x="20" y="102" width="270" height="30" rx="6"/>
        <text class="art-code-name" x="32" y="121">md2nativedocx</text>
        <text class="art-code-text" x="124" y="121">convert_document</text>
        <path class="art-button-icon" d="M262 117 l5 5 l9 -10"/>
        <rect class="art-page" x="20" y="148" width="320" height="150" rx="6"/>
        <path class="art-small-icon" d="M34 160 h10 l5 5 v14 h-15 z M44 160 v5 h5"/>
        <text class="art-ribbon-text" x="58" y="174">report.docx</text>
        <rect class="art-line strong" x="34" y="192" width="110" height="7" rx="3.5"/>
        <rect class="art-line" x="34" y="207" width="280" height="5" rx="2.5"/>
        <rect class="art-node" x="40" y="230" width="70" height="28" rx="6"/>
        <path class="art-edge" d="M110 244 H140" marker-end="url(#art-tip)"/>
        <polygon class="art-node decision" points="180,226 218,244 180,262 142,244"/>
        <path class="art-edge" d="M218 244 H248" marker-end="url(#art-tip)"/>
        <rect class="art-node" x="250" y="230" width="70" height="28" rx="6"/>
        <rect class="art-line" x="34" y="276" width="240" height="5" rx="2.5"/>
      </svg>
    </figure>`;
}
