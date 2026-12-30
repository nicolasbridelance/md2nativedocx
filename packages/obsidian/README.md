# md2nativedocx for Obsidian

Export a note to **Word (`.docx`)**, **PowerPoint (`.pptx`)** or **LibreOffice (`.odt`)**. Mermaid and PlantUML diagrams become real
shapes, SmartArt graphics and charts that readers can edit in Word. They are not pictures.

The conversion runs on your computer. Your notes are never sent anywhere.

## Use

- Command palette: **Export current note to Word (.docx)**, **Export current note to PowerPoint (.pptx)** or **Export current note to OpenDocument (.odt)**.
- Or right-click a note in the file explorer: **Export to Word (.docx)**.

For PowerPoint, the whole note becomes slides: each `##` heading starts one, and what does not fit goes on to the next.
Diagrams are editable shapes there, not SmartArt or charts. A note that holds only diagrams gives one slide per diagram.

The document is written next to the note, under the note's name. You can choose another folder in the
settings. If a document with that name already exists, the plugin asks whether to replace it or keep both.

Each diagram's Mermaid or PlantUML text is kept inside the `.docx`, unseen, so the Word add-in can reopen it as
you wrote it. Turn off *Keep diagram text* in the settings when that text says more than the drawing (a `%%` comment).

When something could not go into the document, a list says what and why. For example, a missing image or a
note embedded inside a sentence.

The plugin speaks the language Obsidian is set to when it is English, French, German, Spanish, Russian or
Simplified Chinese, and English otherwise.

## What becomes what

| In the note | In the document |
|---|---|
| ` ```mermaid ` and ` ```plantuml ` blocks | Editable shapes, SmartArt or native charts (`.odt`: flowcharts and the types drawn as flowcharts) |
| Tables | Word tables across the full text width |
| Callouts `> [!info] Title` | Coloured boxes with their title |
| `==highlight==` | Highlighted text |
| `[[Note]]`, `[[Note\|alias]]`, `[[Note#Heading]]` | The link's text, as Obsidian shows it |
| `![[image.png]]`, `![[image.png\|300]]`, `![](image.png)` | The image, from the vault (PNG, JPEG, GIF, BMP, SVG; no SVG in a `.pptx`) |
| `![[Note]]`, `![[Note#Heading]]`, `![[Note#^block]]` on a line of its own | The note, section or block, in its place |
| `%% comments %%`, block ids `^abc` | Left out |
| Front matter (`title`, `author`, `lang`…) | The document's title block and properties; right to left for `lang: ar`, `he`, `fa` |
| Front matter `headertext`, `footertext`, `page-numbering: "1 / 1"`, `titlepage: true` | A header and footer with page fields ("Page 2 of 4"), a title page of its own (`.docx`) |
| Front matter `lof: true`, `lot: true` | Tables of figures and of tables, already filled in |

The engine is the one of the [browser converter](https://md2nativedocx.com/), so the rest of what
md2nativedocx does works in a note too: LaTeX math as Word equations, `{#fig:x}` captions and `@fig:x`
cross-references as Word fields, `[@key]` citations from `references:` in the front matter, and CriticMarkup
(`{++…++}`, `{--…--}`, `{>>…<<}`) as tracked changes and comments.

## Network use

The plugin needs its conversion engine: Pandoc compiled to WebAssembly (`pandoc.wasm`, about 64 MB).
Obsidian only installs a plugin's `main.js`, `manifest.json` and `styles.css`, so the engine cannot ship
with the plugin. On your first export, the plugin asks before downloading it. It downloads it **once**
from `https://md2nativedocx.com/pandoc/<version>/pandoc.wasm` and checks it against its pinned SHA-256 fingerprint
before running it. It is kept in Obsidian's browser cache, not in your vault.

This is the plugin's **only** network access. No telemetry, no account, no analytics. Your notes and images
are read from the vault and converted in memory on your computer.

## Files read and written

- **Read**: the exported note, the notes it embeds, and the images it shows. Only through Obsidian's vault
  API: a path that leads outside the vault is not read, and the list after the export says so.
- **Written**: the `.docx`, `.pptx` or `.odt` you asked for, in the vault. An existing file is never replaced
  without asking.

## Licences

The plugin's own code is public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). The
notices of the third-party code it contains are at the top of `main.js`. Pandoc is GPL-2.0-or-later. It is
not part of the plugin: its licence and source are served next to the engine on md2nativedocx.com.

## Desktop only

The engine is large (63 MB) and has not been tested on phones and tablets yet, so the plugin is marked
desktop-only for now.

## Build (contributors)

```bash
npm run build                                   # every workspace: the plugin bundles core, pptx, clipboard
npm run build:plugin -w packages/obsidian      # dist/main.js, manifest.json, styles.css
npm test -w packages/obsidian
node --experimental-wasm-exnref packages/obsidian/scripts/smoke.mjs   # real pandoc.wasm, Node 24+
```

`manifest.json` and `versions.json` live at the repository root, where Obsidian reads them; the build copies
the manifest into `dist/`. The plugin ID is `md-to-native-docx`, not the product name: Obsidian accepts only
lowercase letters and hyphens in an ID. A release is a tag `x.y.z` equal to the manifest's version, pushed on `main`:
`.github/workflows/obsidian-release.yml` builds the three files and attaches them to the release.

To try it, copy the three files of `dist/` into `<vault>/.obsidian/plugins/md-to-native-docx/` and enable the plugin
under *Settings → Community plugins*.
