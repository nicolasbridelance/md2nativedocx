/**
 * Finds the ```mermaid (and ```plantuml / ```puml) blocks of a Markdown document and the heading that introduces each one.
 *
 * Deliberately tiny: slide structure is "one slide per Mermaid block, titled with the nearest
 * preceding heading". All other Markdown (prose, lists, tables) is out of scope for the pptx
 * export (docs/specs/cahier_des_charges_google_slides.md §5) and is ignored, not parsed.
 */

/** One Mermaid diagram and its slide title, if a heading precedes it. */
export interface MermaidBlock {
  /** Raw Mermaid text between the fences. */
  text: string;
  /** Nearest preceding Markdown heading (inline markup stripped), if any. */
  title?: string;
}

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}#{1,6}[ \t]+(.*)$/;

/** Drop an optional closing `##` sequence (ATX headings) without a backtracking regex. */
function stripClosingHashes(text: string): string {
  const trimmed = text.trimEnd();
  const without = trimmed.replace(/#+$/, '');
  return without !== trimmed && /[ \t]$/.test(without) ? without : trimmed;
}

function stripInlineMarkup(text: string): string {
  return stripClosingHashes(text)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();
}

/** Extract every Mermaid block (in order) with its slide title. */
export function extractMermaidBlocks(markdown: string): MermaidBlock[] {
  const blocks: MermaidBlock[] = [];
  const lines = markdown.split(/\r?\n/);
  let title: string | undefined;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const open = FENCE_OPEN.exec(line);
    if (open) {
      const fence = open[1] ?? '```';
      // ```mermaid, Pandoc's ```{.mermaid #fig:x} and Quarto's ```{mermaid} all name the language first.
      const lang = (open[2] ?? '').toLowerCase().replace(/^\{\.?/, '').replace(/\}$/, '');
      const body: string[] = [];
      i++;
      while (i < lines.length && !isClosingFence(lines[i] ?? '', fence)) {
        body.push(lines[i] ?? '');
        i++;
      }
      i++; // closing fence (or end of input for an unterminated block)
      if (lang === 'mermaid' || lang === 'plantuml' || lang === 'puml') {
        let text = body.join('\n');
        // A PlantUML block may leave out @startuml/@enduml; the core recognises PlantUML by that header
        // (same rule as packages/pandoc-filter/md2nativedocx.lua).
        if (lang !== 'mermaid' && !/^\s*@start/.test(text)) text = `@startuml\n${text}\n@enduml`;
        blocks.push(title === undefined ? { text } : { text, title });
      }
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const cleaned = stripInlineMarkup(heading[1] ?? '');
      title = cleaned === '' ? undefined : cleaned;
    }
    i++;
  }
  return blocks;
}

function isClosingFence(line: string, fence: string): boolean {
  const ch = fence.charAt(0);
  const trimmed = line.trim();
  return trimmed.length >= fence.length && trimmed === ch.repeat(trimmed.length);
}

/**
 * Whether a Markdown holds nothing but diagrams: apart from them, only headings, `---` rules, HTML comments and its
 * front matter. Such a document is a deck of diagrams (ADR 0010); any other is laid out as slides (ADR 0019).
 */
export function holdsOnlyDiagrams(markdown: string): boolean {
  const body = markdown.replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/, '');
  const lines = body.split(/\r?\n/);
  let inComment = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i] ?? '';
    const open = inComment ? null : FENCE_OPEN.exec(line);
    if (open) {
      const lang = (open[2] ?? '').toLowerCase().replace(/^\{\.?/, '').replace(/\}$/, '');
      if (lang !== 'mermaid' && lang !== 'plantuml' && lang !== 'puml') return false;
      i++;
      while (i < lines.length && !isClosingFence(lines[i] ?? '', open[1] ?? '```')) i++;
      continue;
    }
    // Comments may open and close on one line, or run over several.
    for (;;) {
      const at = line.indexOf(inComment ? '-->' : '<!--');
      if (at === -1) break;
      line = inComment ? line.slice(at + 3) : line.slice(0, at) + line.slice(at).replace('<!--', '\u0000');
      if (!inComment) {
        const [kept = '', rest = ''] = line.split('\u0000');
        if (kept.trim() !== '' && !HEADING.test(kept)) return false;
        line = rest;
      }
      inComment = !inComment;
    }
    if (inComment || line.trim() === '' || HEADING.test(line) || /^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/.test(line)) continue;
    return false;
  }
  return true;
}
