# Changelog

All notable changes to `md2nativedocx` are documented here. Format inspired by
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.46.0] — 2027-01-01

### Changed
- **Documents open in the current version of Word, no longer in Compatibility Mode**: an arrow you draw on a diagram attaches to its
  boxes, and comes back in the Mermaid or PlantUML, without converting the document first. Tables now line up with the text margins,
  and some cells take one line more.

### Added
- **A box added in Word to a class, state or entity-relationship diagram comes back in its Mermaid or PlantUML**, and so does an arrow
  added to a class or state diagram, when it is attached at both ends. They were only reported.
- **A message drawn in Word in a sequence diagram comes back in its Mermaid or PlantUML**: an arrow from one lifeline to another, at its
  height among the others, with the text just above it. So does a participant added to the right of the others.
- **A class, a state or an entity deleted in Word leaves its Mermaid or PlantUML too**, with its members and its style, once its arrows
  and notes are deleted as well. An arrow deleted when its line was the only one to name a box leaves that box declared in its place.
  Both were only reported.

### Fixed
- **Equations come back from Word with their columns aligned**: `\begin{cases}` stays `cases`, and an `array` keeps its left and right
  columns. Both came back as centred matrices, without a word.
- **A task with a second paragraph comes back from Word as one task**: from the second task of a list on, the paragraph became an item of
  its own.
- **Several comments on the same words**, a reply for instance, come back as `{== words ==}{>> one <<}{>> two <<}`, and that Markdown puts
  both on these words in Word. A comment on words that end with a space stays on them, and a change tracked inside a commented passage
  is a change again.

## [0.45.0] — 2026-12-31

### Added
- **Word's edits to a PlantUML sequence, class, object, state or entity-relationship diagram come back in its PlantUML**, as they do for
  Mermaid: a text, a name, a class member or an attribute changed, a message, relation, transition or note deleted. What PlantUML cannot
  take is still reported.

### Fixed
- **A note of several lines keeps them when it is edited in Word**: when the drawing had wrapped one of them, they came back as a single line.

## [0.44.2] — 2026-12-31

### Fixed
- **Export to PowerPoint no longer hangs on badly closed comments in a raw HTML block**: a short crafted Markdown could keep it busy for hours.

## [0.44.1] — 2026-12-31

### Fixed
- **Figure and table labels come back from Word as you wrote them**: `{#fig:p1}` stays `fig:p1`, and so do its references, instead of a
  label made from the caption's words. A `.docx` made by an earlier version still gets one made from them.
- **`adm-zip` 0.6.3**: the zip library the extension carries is updated past CVE-2026-162149, CVE-2026-144590 and CVE-2026-116137.

## [0.44.0] — 2026-12-31

### Added
- **HTML formatting tags become real formatting**: `<b>`, `<i>`, `<u>`, `<s>`, `<sub>`, `<sup>` and their synonyms, common in READMEs,
  were left out with a warning. They come back from Word as Markdown (`**bold**`). Other tags, such as `<kbd>`, are still named.
- **Check What Markdown Keeps of a Word Document**: right-click a `.docx` to know whether Markdown can give back all of its content and
  structure, and otherwise what it cannot, and where. Nothing is written. The command line has it as `--check`.
- **Paste from Office as Markdown says which fields and form controls became plain text**, and where they are: a date, a page number, a
  check box, a list to choose from. Opening the `.docx` already said so.

### Fixed
- **An arrow drawn or copied in Word and attached to nothing is said** when the document comes back to Markdown: it was left out without
  a word when the diagram's source was kept in the document.

## [0.43.0] — 2026-12-30

### Added
- **Export to PowerPoint takes the whole document**, not only its diagrams: one slide per `##` section, with its text, lists, tables,
  pictures and diagrams, every shape editable. A section too long for one slide goes on over the next ones, titled (1/2), (2/2). It is
  offered for a document without diagrams too. A document that holds only diagrams still gives one slide per diagram, and so does the
  setting `md2nativedocx.pptx.showSource`, with each diagram's source beside it.
- **Formulas written `\(…\)` and `\[…\]` become Word equations**, as AI assistants often write them. Until now the first came out as
  text and the second lost its commands. Brackets that hold no formula, such as `\[note\]`, stay brackets.

### Fixed
- **The first export no longer says "Setting up Pandoc" while it converts**, once the download is over.

## [0.42.0] — 2026-12-29

### Added
- **Word's edits to a sequence, class, state or entity-relationship diagram come back in its Mermaid**: a message, a note, a name, a
  label or a cardinality changed, a class member or an attribute changed, added or deleted, a message, a relation, a transition or a
  note deleted. Until now these edits were only named in a warning. What the Mermaid cannot take, such as a box or an arrow added in Word,
  still is, and so are edits to these diagrams in PlantUML. For documents exported from this version on.

- **What Word and LibreOffice have no place for is said**: HTML tags such as `<kbd>` or `<img>`, and raw TeX outside equations,
  used to disappear without a word. The export now names them, and notes how many HTML comments stayed out of the document.

- **Word to Markdown says what else Markdown has no words for**, and where it is: merged cells, a check box or a list to choose from, an
  endnote, a field such as a date, an embedded object. Until now each was replaced by its text, or left out, without a word.
  *Paste Word as Markdown* says it of merged cells and endnotes.

- **Merging Word's edits takes tables with merged cells**: a text changed, a row or a column added or deleted, and cells merged or
  split in Word now come back in a grid table (`+---+---+`). Such a table used to be kept as it was, with a warning.

### Fixed
- **Word to Markdown: Word documents that md2nativedocx did not write come back more complete.** Were lost without a word: a table with
  a line break inside bold text or with an equation in a cell, text after a backslash (`K:\folder`), subscript letters, the target of a
  link to a bookmark, a column's alignment when one of its cells is empty.
- **`©`, `™`, `☐` or `✔` stay the characters you typed**: the export added an invisible one that made them colour emojis, and that came
  back in the Markdown.
- **Word to Markdown: a diagram's title no longer comes back twice** when the diagram ends the document and something was
  typed after it in Word.
- **Word to Markdown: a time line whose section name has a line break keeps its source** once saved by Word, instead of being read as
  changed. In Word, that line break is now one, not a space.
- **Word to Markdown: bold in a heading, a title, a table's header or a defined term, italic in a caption and `:---` columns come
  back** once the document was saved by Word, which drops them when its styles already say it. Bold taken out in Word stays
  out. For documents exported from this version on.
- **Word to Markdown: relative links come back after *Save As***. Word turns `other.md` into a full path on your disk, and the link
  was lost. For documents exported from this version on.
- **Word to Markdown: links Word writes as a field, with a tooltip for example, are kept** with older versions of Pandoc
  (3.1.3) too, which dropped them.

## [0.41.0] — 2026-12-29

### Added
- **Paste an AI assistant's answer as Markdown**: what ChatGPT's and Copilot's copy buttons give, or any web page with headings, a table
  or a diagram, is offered as Markdown after a paste and in *Paste As…*, as Word content already was. The plain text of
  such a copy has lost its headings, tables and diagrams. Gemini's *Copy* is offered too when its plain text has lost the
  indentation of nested lists.

## [0.40.1] — 2026-12-29

### Fixed
- **A Mermaid block whose closing ``` line is missing is exported as a diagram**, with a warning saying where it was closed.
  This is what an AI assistant's answer often gives when copied from its Markdown block. Until now the diagram and all
  that followed came out as plain code.

## [0.40.0] — 2026-12-28

### Changed
- **A more polished Word document**: tables have a tinted header row, thin rules and more room around the text; the
  title is on the left, headings are bold and closer to their text; quotations have a rule and code a light background.
  Your own Word template, accent colour and table header colour still apply.
- **Table columns follow their text** in Word when the `|---|---|` line has equal dashes, and a column is never
  narrower than its longest word. Uneven dashes still set the proportions.
- **SmartArt diagrams are blue by default** (the document's first accent colour, white text), easier to read than one
  colour per shape, some of them yellow or grey. The former look is still there: `md2nativedocx.smartArt.style`, `colorful`.
  The one-colour looks no longer paint the lower levels of a tree in orange.
- **The Word template carries the project's signature**, the same for everyone: its theme is named Ennead. It says nothing
  about you or your document.

### Fixed
- In sandbox mode, a Pandoc from Debian's or Ubuntu's package failed with a bare "exit 97": the message now says why
  and what to install.

## [0.39.0] — 2026-12-28

### Added
- **Page breaks**: `\newpage` (or `\pagebreak`) alone on its line starts a new page in Word, LibreOffice, the PDF and
  the preview, and a page break made in Word comes back as `\newpage`. It was dropped without a word, both ways.

### Changed
- **Word to Markdown keeps underline, small capitals, superscript letters and definition lists**, written as Pandoc
  writes them (`[word]{.underline}`, `[word]{.smallcaps}`, `1^er^`, `: Definition`), and emoji as they were.
- **Word to Markdown keeps the lines of a table cell**: paragraphs and line breaks come back separated by `<br>`, instead of
  `; `. A warning now only names tables where a cell held a list, a nested table or code, written as plain lines.

### Fixed
- A list item that starts with a table, a diagram or a callout keeps its bullet or number in Word, on a line above it.

## [0.38.1] — 2026-12-27

### Fixed
- **Word to Markdown gives back the text of a diagram that could not be drawn** (an empty map, a diagram too large), instead of
  the note that stands for it in Word.
- **Merging Word's edits no longer ignores the header and footer**: a header, footer or page number changed in Word is carried
  into the front matter when it fits on one line. Any other change to them is reported instead of being left out silently.

## [0.38.0] — 2026-12-27

### Added
- **Word to Markdown keeps lists as they were written**: lettered, Roman and `(1)` lists keep their markers, and items
  separated by blank lines stay so. A list made in Word is still numbered `1.`, which every Markdown viewer shows.
- **Word to Markdown keeps the rest of the front matter**: the language, right-to-left direction, abstract, header, footer,
  page numbering, title page and list of tables come back as you wrote them. A header with more than a line of text and a
  page number (a logo, a table) is left out, and a warning says so.
- **Word to Markdown keeps a table's caption** (`: Caption`) when it has no number, for the tables md2nativedocx wrote.

### Fixed
- A callout inside a list item starts at the item's indent in Word, instead of the left margin, and a diagram in it fits.

## [0.37.0] — 2026-12-27

### Added
- **Word to Markdown keeps blocks where they were written**: a table, a diagram, a callout or code inside a list item, and
  a list, code, a table or another quotation inside a quotation, for documents written from this version on. The list goes
  on with its numbering.

### Fixed
- A table inside a list item stops at the right margin in Word, at every level, instead of running past it.

## [0.36.0] — 2026-12-27

### Added
- **Word to Markdown keeps the language of code blocks** (` ```python `), for documents written from this version on, and
  code always comes back in a fence.

### Fixed
- **Word to Markdown**: two code blocks in a row no longer come back as one.
- **A `<br>` breaks the line in Word**, in a table cell or a paragraph. It was dropped, and the words around it were glued
  together.
- **Word to Markdown**: a horizontal rule comes back as a rule, no longer as `[drawing]`, and a diagram's title no longer
  comes back twice.

## [0.35.0] — 2026-12-27

### Changed
- **Diagrams are centred**, with space under the heading above them, and so are captions and captioned pictures, in Word,
  LibreOffice and PDF. With your own template, its `Figure` style decides.

### Fixed
- **A warning when the text on a flowchart's links is too small to read** (below 6 pt), not only when its boxes are.
- **Chinese documents**: the abstract has its title, and Pandoc's translation warnings are gone.

## [0.34.0] — 2026-12-27

### Added
- **draw.io files to Word and LibreOffice.** Right-click a `.drawio` file, or its tab: each page becomes native shapes with
  arrows attached to them, under its own heading when there are several. What is simplified or left out is listed in the
  warnings; a specialised shape (a logic gate, a cloud provider's icon) becomes a rectangle.

## [0.33.1] — 2026-12-26

### Fixed
- **Equations inside a sentence survive the round trip**: Word to Markdown writes them as `$F$`, and Markdown to Word also
  reads GitHub's form, a formula between ``$` `` and `` `$ ``. They came back with stray backticks.

## [0.33.0] — 2026-12-25

### Added
- **Equations written in a code block become Word equations**: a ` ```math ` block, as on GitHub, and a ` ```latex ` block
  that holds one formula, as AI assistants write them. LaTeX that is not a formula stays code, and so does ` ```tex `.

### Fixed
- **macOS and Linux: diagrams are drawn whatever the installation folder.** A space in its path, or files installed without
  their executable permission, left every diagram out of the document.

## [0.32.0] — 2026-12-25

### Added
- **Export to draw.io.** Right-click a file, or use the command palette: one `.drawio` file, a page per diagram, made of
  draw.io's own shapes with arrows that follow them. **Export this diagram…** offers it too. Drawn: flowcharts and the types
  drawn as flowcharts, class, state, ER and sequence diagrams, in Mermaid and PlantUML; any other type becomes a note.

### Fixed
- **ER diagrams: two relationships between the same entities are readable.** They were drawn on one another, labels included;
  they are now side by side. A relationship from an entity to itself, which was missing, is now a loop beside it.
- **Class diagrams: a relation's label no longer lands on a namespace's title.** It moves along its line.
- **Sequence diagrams: with `autonumber`, the number of a two-way message no longer covers its arrowhead.**
- **LibreOffice: crossing links between the same two rows are readable.** They ran along one another; they are now drawn
  straight, as in Word.

## [0.31.3] — 2026-12-24

### Changed
- When Pandoc is not installed, the extension downloads **Pandoc 3.15** (3.14 before). Reading a Word table whose first row is
  shorter than the others no longer loses columns.

## [0.31.2] — 2026-12-23

### Fixed
- **Diagrams written for Mermaid 13 are read.** Mermaid 13 made `-beta` optional: `architecture`, `radar`, `venn`, `treeView`,
  `cynefin`, `ishikawa`, `railroad`, `agentflow`, `usecase` and `swimlane` written without it were drawn as garbled
  flowcharts. Both spellings now work. The new `json`, `yaml` and `c4-beta` diagrams are not drawn yet, and a note says so.
- **Flowcharts from left to right: the label of an arrow going back is readable.** In `a --> b --> c`, `c -->|no| a`, the
  arrow ran just under the middle box with its label on it. It now goes round, still attached at both ends.

## [0.31.1] — 2026-12-23

### Changed
- The extension page opens on a before and after: the Markdown, and the same diagram in Word with one box selected. A short
  clip shows its text changed and the box moved, arrows following. The description says it is free, open source and
  converts on your computer. Exports are unchanged.

## [0.31.0] — 2026-12-19

### Added
- **Export to PDF**, at the top of the file, in the right-click menus and for one diagram: the document in the same
  styles, diagrams as vector graphics, printed by the Edge, Chrome or Chromium already installed. Pictures of
  your disk are in it (PNG, JPEG, GIF, WebP, BMP; never in sandbox mode). SVG and web pictures, the table of contents,
  headers and footers are not in it yet, and a warning says so.
- **PDF from the command line and the MCP server** (`md2nativedocx report.md -o report.pdf`), printed by the Chrome,
  Edge or Chromium already installed, diagrams as vector graphics.
- **Paste from Excel and PowerPoint as Markdown**: cells become a table, a slide's text keeps its lists, levels, bold and
  links. The command *Paste Word as Markdown* is now *Paste from Office as Markdown*.

### Fixed
- **Word to Markdown keeps every caption**: a figure or table no text refers to came back as plain text, and with a
  Pandoc older than 3.8.3 every caption and cross-reference did. They now come back with their label, whatever the
  Pandoc.
- The title of a table of contents no longer comes back as a chapter heading.
- Command line: when Pandoc is missing, the message says what to install.

## [0.30.0] — 2026-12-19

### Added
- **A document written in Arabic, Hebrew, Persian or Urdu reads right to left**: `lang: ar` in its front matter is
  enough (paragraphs, headings, lists, tables); `dir: ltr` keeps it left to right.
- **Header, footer and title page from the front matter**, under Pandoc's own names so the same Markdown gives the
  same PDF: `headertext` and `footertext` (one value centred, two left and right), `page-numbering: "1 / 1"` for
  « Page 2 of 4 » in the document's language (`"i"`, `"A"`… too), and `titlepage: true` for the title block alone on
  page 1. Real Word fields, landscape pages included; ignored with a warning under a template of your own. Diagrams
  now fit the A4 page a header or footer sets (they were 0.23 in too wide).
- **Lists of figures and tables** (`lof: true`, `lot: true`), Word's own tables of figures, already filled in; and
  the table of contents is titled in the document's language (it was always in English).
- **PlantUML JSON diagrams become editable Word diagrams** (`@startjson`), drawn as PlantUML draws them: a table per
  object or array, with arrows to nested values that stay attached when a table is moved, and highlighted rows.
- **PlantUML EBNF diagrams become editable Word diagrams** (`@startebnf`), drawn as railroad tracks like Mermaid's:
  PlantUML's `{a}-` and `3 * a`, names in any script, and comments `(* … *)` shown as notes, as PlantUML shows them.
- **A railroad diagram too long for the page now says so**: when its text falls under 7 pt, a warning advises
  splitting the grammar (or its widest rule).
- **More files export**: R Markdown (`.Rmd`) and the rarer spellings of Markdown (`.markdown`, `.mdown`, `.mkd`,
  `.mkdn`), and a file holding one diagram: Mermaid (`.mmd`, `.mermaid`) or PlantUML (`.puml`, `.plantuml`). The
  export lines, the right-click menus and the Word preview are there for each of them.
- **PlantUML activity diagrams in the old syntax become editable Word diagrams** (`(*) --> "Action"`): start and
  end points, actions and aliases, `if` / `else` / `endif`, synchronisation bars (`===B1===`, drawn as thin bars)
  and partitions.
- **PlantUML Gantt diagrams become editable Word diagrams** (`@startgantt`): PlantUML's dates are computed as
  PlantUML does (open and closed days, `starts at [X]'s end`, `then`, milestones), with sections, task colours,
  `today` and separators; without a project start the axis numbers the days.
- **PlantUML mind maps and work breakdown structures become editable Word diagrams** (`@startmindmap`,
  `@startwbs`), branches on both sides and colours kept; a one-sided tree is a SmartArt hierarchy.
- **PlantUML object and entity-relationship diagrams become editable Word diagrams**: objects, `map` and `json`
  boxes with their lines, entities with their attributes and their relations.

### Changed
- **Markdown tables take the full text width**, their columns in proportion to the dashes of the `|---|` line, in
  every output (Word, LibreOffice, the site, the Word add-in). Word on the web used to shrink a table until words broke
  across lines; a diagram in a table cell is now sized to its column.

### Fixed
- The table of contents of a document with a `title:` was placed after its first chapter heading; it now follows the
  title block.
- **Class diagrams**: generics read `List<int>` and `Square<Shape>`, as Mermaid shows them, instead of `List~int~` and
  a lost `~Shape~`; two relations between the same classes are drawn side by side instead of one on the other.
- **Cynefin**: transitions between domains were hidden behind them, and *Clear*'s text lay under the *Confusion* circle.
- A Word chart from an `xychart` with several unnamed series showed a legend reading « Series 1 », « Series 2 ».
- *Copy for Word*: some turned arrows were pasted as straight lines, and architecture icons came with an outline.
- In a `.odt`, the text of the shapes was in a serif face, unlike the same diagram in Word.
- A use case diagram warned about every actor's icon, even when none was asked for.
- **An activity diagram with a start or end point is no longer a SmartArt** with the point drawn as a large black
  ellipse across the page: it stays in shapes, where the point is a small disc.
- **The command line now draws a `.mmd` file given to it** instead of writing its text as a paragraph (the extension
  already wrapped it; `md2nativedocx flow.mmd -o flow.docx` did not).

### Command line only
- **draw.io output**: `md2nativedocx doc.md -o doc.drawio` writes one draw.io page per diagram, with draw.io's own
  shapes, containers and attached connectors. Flowcharts, the types drawn as flowcharts, and class diagrams for now.

## [0.29.0] — 2026-12-15

### Added
- **Each diagram's Mermaid or PlantUML text is kept inside the `.docx`**, unseen in Word, so the Word add-in can reopen
  the diagram as you wrote it. On by default; `md2nativedocx.diagramSource.enabled` (or the settings panel's *Diagrams*
  section) turns it off for a document whose diagram text says more than its drawing.
- **Open Word Document as Markdown gives back each diagram as you wrote it**, from that kept text: `%%` comments and
  PlantUML blocks included, with the boxes renamed, added or removed in Word carried into it. A change the text cannot
  take is said in a warning.

## [0.28.0] — 2026-12-14

### Added
- **PlantUML use case, component and deployment diagrams become editable Word diagrams**, in `.docx`, `.pptx` and
  `.odt`: stick figures, interfaces, components, nodes, databases and their frames, with connectors attached.

### Fixed
- A flowchart or use case diagram with a stick figure that could be a SmartArt drew it as a rectangle: it now
  stays in shapes.
- In a `.odt`, the legs of a stick figure were filled as a triangle, and its connectors left from the edge of its
  label instead of the figure.
- A flowchart connector jumped to the wrong side when a cylinder, a circle, a parallelogram or a hexagon was moved
  in Word or PowerPoint: each of these shapes numbers its connection points differently, and one numbering was
  used for all.

## [0.27.0] — 2026-12-14

### Added
- **Paste Word as Markdown.** Copy a passage in Word, then right-click → *md2nativedocx* → *Paste Word as Markdown* in a
  Markdown file (also in the Command Palette and *Paste As…*): headings, nested lists, tables, notes, equations, links,
  tracked changes and comments (CriticMarkup), callouts, and flowcharts drawn as shapes as their Mermaid source. Ctrl+V
  still pastes plain text. VS Code 1.97 or later.

### Fixed
- A passage both highlighted and commented in Word came back with its marks twice (`{== {== … ==} ==}`).
- On Windows, with VS Code started from Git Bash, Pandoc was downloaded again at every export and preview, about 10
  seconds each time: its archive could not be unpacked with Git's `tar`. Windows' own is now used, for .NET too.
- When Pandoc cannot be set up and another one is on `PATH`, the download is no longer tried again before VS Code
  restarts, and the *md2nativedocx* output says why.

## [0.26.0] — 2026-12-13

### Added
- **Open Word Document as Markdown: the pictures come too.** They are written in `report-images`, beside
  `report.docx`, and the Markdown shows them where they were, numbered captions included. No file there is ever
  replaced. The command line does the same beside its output (`--images <folder>` to choose another place).

### Fixed
- A picture linked from outside a Word document vanished from its Markdown without a word; it now leaves
  `[image: …]` and is counted.

## [0.25.0] — 2026-12-13

### Added
- **Merge of Word's edits: columns.** A column added, deleted or moved in Word is now carried into the Markdown, in
  pipe tables and in grid tables, with its alignment and the diagrams it holds.
- Cells merged or split in Word are reported: Markdown has them separate, and nothing said so.

### Fixed
- **Merge of Word's edits: pipe tables** (`| a | b |`). When a column was added or deleted in a table holding a formula,
  an image or a note, some rows could come out with the wrong number of cells (the merge warned that the result
  differed), and a column's alignment (`--:`) could pass to its neighbour without a word. Each cell is now edited by
  itself.
- A grid table whose code holds a `|`, such as the source of a flowchart with `-->|yes|`, was kept as it was.

## [0.24.0] — 2026-12-13

### Added
- **Merge of Word's edits: diagrams in a table.** A flowchart in a cell of a grid table now gets the edits made to it
  in Word, as any other. Rows added or deleted in Word are too. A column is widened only when its new content does not
  fit, and the merge says so.

### Fixed
- **Merge of Word's edits: a text edited in a grid table** (`+---+---+`) moved the borders of its line, and the merged
  Markdown no longer had a table there (the merge warned that the result differed). Each cell is now edited by itself
  and the table drawn again, long texts wrapped in their column.

## [0.23.1] — 2026-12-13

### Added
- **CLI: `--no-smartart`**, for a document you will merge back from Word: a flowchart drawn as shapes keeps its ids,
  where SmartArt only has its texts. The merge recommends it when an edit to a SmartArt could not be carried.

### Fixed
- **Merge of Word's edits: a box inserted between two others in a SmartArt** was written as an arrow from that box to
  itself. It now takes its place between them, the arrow's label kept. The same could happen in shapes when the
  Mermaid ids are `n1`, `n2`…

## [0.23.0] — 2026-12-13

### Added
- **The edits made in Word, merged into your original Markdown.** Right-click a `.docx`, *Merge Word Edits into
  the Original Markdown*: your `.md` on the left, the merged text on the right, in a new, unsaved editor. What
  nobody touched in Word keeps your text to the character: line breaks, comments, citations, Mermaid sources. A
  box renamed, recoloured, added or deleted becomes the smallest edit of your Mermaid. What cannot be carried
  over (an edit on a citation, a sequence diagram) is listed with its line, and the result is converted again
  and compared with the Word document, so that a difference never goes unsaid.
- **CLI: `md2nativedocx edited.docx --merge-into notes.md -o merged.md`**, the same merge. `notes.md` is never
  written to.

### Changed
- Word back to Markdown: a Mermaid id with a hyphen (`check-stock`) comes back as it was.

## [0.22.0] — 2026-12-12

### Added
- **The Word preview hands you the document.** A bar above the page names the Word document it shows
  (`notes.docx`, in the tab as well, instead of `notes.md`) and has two buttons: *Create Word document*, the
  usual export, and *Copy for Word*, the whole document on the clipboard to paste into a Word document you
  already have, diagrams as editable shapes (Windows and macOS). A right-click on the preview, on its tab or
  on its page, offers the same in an *md2nativedocx* menu, with PowerPoint and LibreOffice.

### Changed
- In a generated `.docx`, an arrow's label is named after its arrow (`check--pack label`, seen in Word's
  Selection Pane), and a second arrow between the same two boxes has its own name.

### Fixed
- **Word back to Markdown: a box or an arrow deleted in Word no longer costs the whole diagram.** It comes back
  without it; the arrows left attached to nothing, and the labels left without their arrow, are left out and
  counted in a warning. A loop comes back on its box even when the box was moved.

## [0.21.0] — 2026-12-12

### Changed
- **Pandoc 3.14**, the version the website already runs, instead of 3.1.3. The extension downloads it once
  on the first export after the update (about 30-45 MB, checked against its pinned SHA-256 as before); a Pandoc
  you installed yourself is still used only when the download is not possible. What changes in the documents:
  the abstract's title follows the document's language (« Résumé » for `lang: fr`) or `abstract-title`, as
  the preview already showed; captions and cross-references come back from a `.docx` opened as Markdown
  (`{#tbl:x}`, `@tbl:x`); and the `.docx` passes Word's schema check, where Pandoc 3.1.3 wrote hundreds of
  small deviations (bold and italic, list paragraphs, tables, numbering) that Word tolerated.
- The *Word Preview* button at the top of a Markdown file has its own icon, the extension's diamond with a
  magnifier, instead of the same icon as VS Code's own Markdown preview beside it.

### Fixed
- An image next to a diagram could share its drawing id (Word may then offer to repair the file): Pandoc's
  images are now numbered with the diagrams.
- With a custom reference document whose last section sets footnote properties, a landscape table at the
  end of the document wrote them in an order Word's schema rejects.
- A diagram in a table cell is fitted to its column. Pandoc 3.14 gives a table with column widths (every grid
  table, a pipe table with a long line) a fixed layout, and Word clipped a diagram wider than its cell. Same
  in the `.odt`, and on the website, which already ran Pandoc 3.14.

## [0.20.0] — 2026-12-11

### Added
- **Word preview beside the editor.** *Open Word Preview to the Side* (button at the top of a `.md`, `.qmd`
  or `.mmd` file, md2nativedocx menu, Command Palette) shows the document as Word will, title block,
  diagrams and SmartArt included, with the site's live preview: kept up to date while you type (only the changed part is
  drawn again), at the same place as the editor both ways, footnotes and cross-references numbered across
  the document when you pause. Read-only. It runs the same Pandoc as the export, always sandboxed, and
  leaves images out. A preview left open is open again when VS Code starts again.

## [0.19.0] — 2026-12-11

### Changed
- **Each export gets its own name: the source's, followed by the date and time** (`notes 2026-12-10 14-32.docx`).
  Exporting again no longer replaces the previous document, which may be open in Word or being synced by
  OneDrive (the cause of the "file in use" failures); two exports within a minute give `… (2)`. The new
  setting `md2nativedocx.timestampExports` (default: on, also in the settings panel) goes back to the fixed
  name, replaced on each export. "Export as…" still writes exactly where you choose.

## [0.18.0] — 2026-12-10

### Added
- **Open a Word document as Markdown.** Right-click a `.docx` in the Explorer, **Open Word Document as
  Markdown** (or the command palette): the document opens as Markdown in a new, unsaved editor, so no file
  next to it, often the very `.md` it was exported from, is overwritten. Tracked changes and comments come
  back as CriticMarkup, callouts as `> [!NOTE]`, the title block as front matter, and the diagrams
  md2nativedocx wrote (flowcharts, SmartArt, charts) as their Mermaid source. Pictures and other drawings
  leave a placeholder, each counted in a warning. A document above 50 MB once decompressed is read only once
  you say so; above 200 MB, never (the CLI's `md2nativedocx doc.docx -o doc.md`, below).
- **CLI: `md2nativedocx report.docx -o report.md`**, and `docxToMarkdown()` from `@md2nativedocx/cli`: the
  same way back, from a file. The archive is read by the project's own ZIP reader, which counts the bytes
  really decompressed (`--allow-large-input` above 50 MB, refused above 200 MB) and refuses encrypted, ZIP64
  and multi-disk archives, odd entry names and XML declarations. With a Pandoc older than 3.8.3
  (3.1.3 included), captions and cross-references come back as text, with a warning (3.8.3 and later read them).

## [0.17.0] — 2026-12-08

### Added
- **Callouts.** GitHub alerts (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`), Obsidian
  callouts (`> [!info] Title`) and Quarto callouts (`::: {.callout-tip title="…"}`, `::: warning`) become a
  coloured box in Word and LibreOffice instead of a plain quotation: a one-column table whose header row is
  the title, with the `Callout Note`… table styles of the bundled reference document. Lists, code, tables and
  diagrams stay inside the box. Same result in the CLI, the MCP server and the browser converter.

- **Numbered captions and cross-references.** An image, a diagram or a table labelled `{#fig:x}` /
  `{#tbl:x}` gets a numbered caption ("Figure 1: …", "Table 2: …"), and `@fig:x` refers to it: pandoc-crossref's
  syntax, Quarto's (`#fig-x`, `%%| label:` and `%%| fig-cap:` in a diagram) too. In Word they are real
  caption and cross-reference fields (`SEQ`, `REF` to a bookmark): F9 renumbers them, a table of figures
  lists them, Ctrl+click follows them. The label word follows the document language (`Tableau` in French),
  as Word's own captions do. LibreOffice gets its sequence fields. `@Fig:x` capitalises, `[-@fig:x]` gives the
  number alone, `[@fig:a; @fig:b]` gives "figures 1 and 2"; a reference to a missing label is left as
  written, with a warning. Same result in the CLI, the MCP server and the browser converter.

- **Copy for Word**, above each diagram and in the md2nativedocx menu: the diagram goes on the clipboard
  and pastes into any Word document as editable shapes in a canvas, arrows attached. SmartArt and charts
  arrive as shapes. Windows and macOS.

- **Document language.** With no `lang:` in the Markdown, an export takes VS Code's display language
  instead of English (United States), so Word checks a French text in French. The new setting
  `md2nativedocx.document.language` (Advanced) sets another one; the Markdown's own `lang:` still wins.
  The CLI keeps `en-US`, for the same document on every machine, and gains `--lang` and
  `MD2NATIVEDOCX_LANG`.

- **Alternative text on every diagram.** Word's accessibility checker no longer reports "Missing
  alternative text": each SmartArt, chart and drawing describes itself, with the diagram's own
  `accDescr` / `accTitle` when it has them, otherwise its title and labels in drawing order. In a `.odt`,
  the same text is the diagram's title and description in LibreOffice; in a `.pptx`, the diagram's
  shapes form one group that carries it, each shape still editable.

- **Citations and bibliography.** `[@key]` citations are formatted and a bibliography is added when the
  document has a `bibliography:` file or `references:` in its front matter, in the style a `csl:` names.
  Under the sandbox (`md2nativedocx.sandbox.enabled`, CLI `--sandbox`, always in the MCP server and the
  browser converter), a bibliography or style the document itself names is ignored with a warning, since
  Pandoc's citation processor would read that file or download that URL anyway; `references:` written in the
  document still work. The CLI gains `--bibliography` and `--csl` for the caller's own files.

- **CriticMarkup becomes tracked changes.** `{++added++}`, `{--deleted--}`, `{~~old~>new~~}`,
  `{>>comment<<}` and `{==highlight==}` become revisions and comments in Word (accept or reject them in the
  Review tab) and real tracked changes and comments in LibreOffice. Author and date come from
  `revision-author` / `author` and `revision-date`. Delimiters inside code stay as written.

- **Flowcharts: a second link between two joined nodes goes round them** (`B --> C` then `C --> B`) instead
  of lying on the first one, where both read as a single double-headed arrow. It stays attached in Word and
  in LibreOffice.

- **Each flowchart shape is named after its Mermaid node id** (Word's Selection Pane), and its label is its
  alternative text.

### Changed
- **PlantUML is named in the Marketplace and Open VSX description.** The extension has converted PlantUML
  sequence, class, state and activity diagrams since 0.12.0; the listing said only Mermaid.

### Fixed
- **Quarto ```` ```{mermaid} ```` cells are converted.** Pandoc read them as inline code, and the diagram was
  lost without a warning.
- **Block, gitGraph, agentflow and Wardley diagrams drawn as Mermaid draws them**, after a comparison with
  Mermaid's own reading of its official examples: block cylinders, hexagons, trapezoids, flags and block
  arrows were drawn as rectangles; gitGraph tags and cherry-pick tags were missing; agentflow shapes and
  arrows to a flow's frame differed; a Wardley component lost its strategy when it also had inertia.
- **SmartArt fits narrow pages.** On an A5 page, with wide margins or in columns, a SmartArt used to run
  past the margins; it now shrinks to the text area, text included.
- **A document Word has saved passes the Open XML validator again**: shape names repeated across drawings
  became duplicate ids when Word saved them.
- **In the `.odt`, links that go round sit where LibreOffice draws them**, no longer 1.76 times further out
  than planned, and their labels follow.
- **Word underlines spelling and grammar mistakes again.** Pandoc marks every `.docx` as already checked
  (`w:proofState` in `settings.xml`), so Word showed no mistake until the text was edited. The mark is now
  removed.
- **A diagram's `title:` titles its slide.** In a `.pptx`, a frontmatter `title:` used to sit at the
  bottom of the slide as a note. It is now the slide's title, or a second line under the Markdown heading
  that introduces the diagram, when it says something else.

## [0.16.0] — 2026-12-02

### Added
- **Landscape page for diagrams too small to read** (`md2nativedocx.layout.landscapeDiagrams`, CLI
  `MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS=1`, MCP `landscapeDiagrams`; off by default). A flowchart moves to a
  landscape page, with its heading and short lead-in, only when its text goes from below 7 pt to 7 pt or
  more. Diagrams separated by little text share the section. The page before may be left partly empty.
  When the option is off, the "text too small" warning says when it would help. `renderDiagram()` now
  reports the text size in `metadata.textFit`.

### Changed
- **The settings panel is redesigned for the sidebar.** A search box finds a setting by its name or
  description; each setting shows the first sentence of its description; a bar marks the settings changed
  from their default and each section counts them. On/off settings are switches, short choices are
  segmented buttons, and every choice is shown translated (`Portrait`, `Justified`, `Colourful`…) instead
  of its raw value. A compact preview shows the page shape and a sample in the chosen fonts and colours.
  A "Saved" mark confirms each change.

### Fixed
- **No more `\n`, `<br>` or HTML tags printed in diagram text.** In a flowchart, `\n` now breaks the line as
  in Mermaid (1 flowchart in 20 of a sample of real diagrams showed it as written). In a state diagram, `<br>`
  breaks a transition, state or composite label over several lines. HTML formatting tags (`<b>`, `<i>`,
  `<code>`, `<small>`, `<span>`…) are read as Mermaid draws them; an unknown tag (`List<Item>`) stays as written.
- **Labels no longer cut off in Word.** Transition, relationship, cardinality and tag labels (state, class, ER,
  gitGraph, cynefin) were measured a quarter too narrow and could lose their second line. Circles, single
  braces and the `delay` shape are now sized for the area Word keeps for their text: a Chinese sentence in a
  circle, or a short `brace` label, lost letters or a line. A lightning bolt (`com-link`) is drawn without its
  label, as in Mermaid, with a warning when one was written.
- **Labels stay readable where they meet.** In class, ER and requirement diagrams a label's white background
  no longer covers the end of the label beside it; a line no longer runs along the border of a box it does
  not join; a link's label no longer sits on a node its line passes.
- **In the `.odt`, a link that goes round has its label on its line** (a decision's "no" branch), not floating
  beside it.
- **A Gantt chart fits the page instead of being shrunk to unreadable text**, and keeps weekly or daily ticks.
- **Gantt dates that Mermaid accepts are no longer refused**: `dateFormat` tokens such as `YY-M-D`, and a start
  date that does not match its format (`2025-12-4`, `3/5/2024`), which Mermaid reads anyway. A day-first
  format keeps its order there, with a warning where Mermaid reads the month first.
- **Diagrams opening with a `%%{init}%%` directive over several lines, or with `accTitle` / `accDescr`, are
  recognised**, and those statements no longer turn into a class, a task or a warning in any type.
- **ER diagrams**: an entity's attributes written on one line (`USER { string email UK }`) are read, as are
  several attributes on a line. `erDiagram LR` is read as `direction LR`, with a warning (Mermaid draws an
  entity named `LR` there).
- **State diagrams**: a full-width colon (`A --> B： text`, as a Chinese or Japanese keyboard types it)
  separates the label, with a warning since Mermaid reads it as part of the state name.
- The export log no longer counts Pandoc's bold and italic runs as unknown schema errors.
- **The settings panel no longer folds every section after each change.** It also keeps its scroll
  position, its search and the focus.
- **Landscape sections no longer lose the page number.** With the page-number footer and tables in
  landscape both on, only the last section was numbered, and none when the document ended on such a table.
  A document opening on one also started with an empty section.
- With only the page-number footer or a landscape option set, diagrams were sized for Letter on an A4 page,
  slightly wider than the text.

## [0.15.0] — 2026-11-30

### Changed
- **Flowcharts are laid out more compactly, so their text prints larger.** Nodes and ranks are closer and
  boxes fit their label more tightly. Most flowcharts that did not fit the page now shrink less; direction
  and page format are unchanged. Diagrams will look different from earlier versions. ER diagrams with
  groups get the same spacing.

### Fixed
- **Links no longer run through boxes**: they leave and arrive along the flow of the chart (bottom to top
  in a top-down one), in `.docx` and in `.odt`.
- **Nested subgraph frames stay inside their parent**, and neighbouring frames no longer overlap under
  their titles.
- **Downward trapezoids and triangles no longer show their text upside down** in Word (`[\text/]`,
  `manual`, `flipped-triangle`); they now use Word's own downward shapes, also in SmartArt.
- **Triangles, hourglasses, horizontal and lined cylinders and paper tapes are large enough for their label**, which was cut short.
- **The two sideways and lined cylinders were swapped in `.docx`**: `das` / `h-cyl` now lies on its side, and
  `disk` / `lin-cyl` stands upright.
- Chinese, Japanese and Korean labels get boxes wide enough and wrap between characters; a cylinder's
  label no longer runs into its lid.
- **Flowchart lines found in real-world diagrams are no longer dropped**: a link label written after a space
  (`A --> |yes| B`); node ids with accents or other scripts, apostrophes, dots and other punctuation
  (`Rôles`, `ec2-1.web`, `embed&save`, `fa:fa-check`); links with a head at both ends (`<-- text -->`,
  `<-.->`, `<==>`, `o-.-o`, drawn dotted or thick as written); and
  `A[Label]@{ shape: … }`. `accTitle` and `accDescr` no longer raise a warning.

## [0.14.1] — 2026-11-30

### Fixed
- **Entities in labels are read as Mermaid reads them, in every diagram type.** `#amp;`, `#quot;`, `#9829;`
  and the like now give their character everywhere (they appeared as written, or cut the label, in most
  types), and so does `&amp;` where Mermaid renders it: flowcharts, agent flows, state, class and ER
  diagrams, mind maps, requirement, block, kanban and architecture diagrams. The `;` of an entity no longer
  cuts a line: `A -->|R &amp; D| B` lost both its boxes and its arrow. In the types where Mermaid shows
  `&amp;` as written, it still is. In a sequence diagram, which Mermaid rejects with `&amp;`, it is read,
  with a warning.
- **Architecture diagrams show their texts as Mermaid shows them.** In a title, a link label or an icon text,
  `&amp;`, `#amp;` and the like now give their character and `<br/>` a new line, where they appeared as
  written; a group's frame grows with a title on several lines. Bold and italic markers are removed, with a
  warning (not drawn yet).
- **An ER relationship no longer runs through a box.** When its straight line would cross another entity or
  group, it goes around, its label halfway along.

## [0.14.0] — 2026-11-28

### Added
- **`md2nativedocx.sandbox.enabled`** (default off, also in the settings panel under *Advanced*): for Markdown
  you did not write. Pandoc then reads no image, local file, URL or network share the document names, so a
  received document cannot copy one of your files into the export, fetch a web address or send your Windows
  identity to a `\\server\share` path. Images are left out, each with a warning. Turned on at any level
  (user, workspace, folder), it stays on: a repository's `.vscode/settings.json` cannot turn it off.

### Changed
- **A flowchart SmartArt cannot take no longer counts as a warning.** A loop, a merge or a subgraph is a
  correct diagram, drawn as editable shapes: the reason ("Native shapes used …") is now listed under
  *Notes* in the export log, and the export no longer says "with 1 warning(s)" for it.
- **C4 diagrams are drawn as Mermaid draws them.** Boundaries (`Boundary`, `Enterprise_Boundary`,
  `System_Boundary`, `Container_Boundary`) are dashed frames and deployment nodes solid ones, nested, around
  what they hold; elements sit on a grid in the order they are written (`UpdateLayoutConfig` sets how many per
  row). Mermaid's colours, a person with a head, `Db` as a cylinder, `Queue` as a lying cylinder; relations
  numbered in a `C4Dynamic`. `UpdateElementStyle` and `UpdateRelStyle` (colours, label offset) are applied.
  Boundaries used to be flattened and the style directives ignored, each with a warning.
- **Sequence diagrams draw each participant as its UML symbol**, as Mermaid does: a stick figure for an actor,
  the boundary, control and entity circles, a database cylinder, stacked boxes for `collections` and a lying
  cylinder for `queue` (Mermaid `participant X@{ "type": "database" }`, PlantUML `database X`, ZenUML
  `@Database X`). They used to be plain boxes, with a warning.
- **Sequence diagram `box` groups are drawn**: a band behind the grouped participants with its title on top,
  tinted when a colour is given (Mermaid `box Purple Team`, `box rgb(33,66,99)`; PlantUML `box "Team" #LightBlue`
  ... `end box`), outlined otherwise. They used to be ignored, with a warning.
- **Central connections** (Mermaid `A->>()B`, `A()->>B`) are drawn as a dot on the lifeline at the marked end,
  as in Mermaid, instead of being ignored with a warning.
- **ER diagram groups and colours.** `subgraph` groups are drawn as titled boxes, nested, laid out like
  flowchart subgraphs (a group keeps its own `direction` unless a relationship crosses its border, as in
  Mermaid); a relationship can join two groups. `style`, `classDef` (through `:::` or `class`) and
  `classDef default` colour entities and groups. Both used to be ignored, with a warning.
- **Gantt charts: the whole time axis.** Dates are computed as Mermaid computes them (checked against its 11
  official examples): `after`/`until` may name a task declared further down, durations in `ms`, `s`, `m`
  (minutes) as well as hours to years, `dateFormat X`/`x` (Unix time), `includes`, `weekend friday`,
  `inclusiveEndDates`. The axis runs from minutes to centuries, with ticks chosen for the span, `axisFormat`,
  `tickInterval` and `weekday` applied, and a long plan fitted to the page instead of shrunk to unreadable.
  Excluded days are shaded; a milestone sits on the middle of its span; `vert` draws a dated vertical line.
  These used to be ignored or to drop the task, with a warning. An invalid duration now gives a task with no
  duration (as in Mermaid) instead of dropping it.
- **Mind maps: Markdown labels.** Every label is read as Markdown, as Mermaid reads it: bold, italic, `<br/>`,
  and a quoted label may run over several lines (the official example with a three-line root used to lose two
  of its nodes). A long label wraps instead of widening its node. In the radial (shapes) layout, a circle,
  cloud, bang or hexagon is now sized to the text area of its shape: a root circle or a bang used to cut its
  text. `::icon(…)` and `:::classes` stay undrawn, with a clearer warning that names the node.
- **Requirement diagrams drawn as Mermaid draws them.** Each box shows its type (`«Functional Requirement»`),
  its name in bold, then `ID:`, `Text:`, `Risk: High`, `Verification: Test` (or `Type:`, `Doc Ref:`), each line
  read as Markdown. `contains` is a solid line with a circled cross on the containing box; the other relations
  are dashed with an open arrowhead, and their labels sit on a white background with room left for them.
  `direction`, `style`, `classDef`, `class` and `:::` now apply (they used to be ignored, with a warning).
  Quoted names and values lose their quotes, and a name may hold spaces.
- **File trees (`treeView-beta`) read and drawn as Mermaid does.** Like Mermaid, the tree hangs from a `/`
  root, so a tree with several top-level entries is now one SmartArt hierarchy too. Folders are bold without
  their trailing `/`; with SmartArt off, descriptions line up in a green italic column and a `highlight` row
  sits on an amber band, as in Mermaid. `title` is drawn above the tree, box-drawing trees (`├──`) and
  `'single quotes'` are read as Mermaid reads them, and `icon(none)` no longer warns.
- **Class diagrams: what Mermaid draws, now drawn too.** Annotations (`<<interface>>`) appear as
  `«interface»` above the class name, and PlantUML stereotypes with them; `namespace` blocks are dashed boxes
  around their classes; `note` and `note for Class` are folded-corner notes, the second joined to its class;
  `Class --() name` draws a lollipop (a provided interface); cardinalities (`"1" --> "*"`) sit at their end of
  the line. `style`, `classDef` (through `:::` or `cssClass`) and `classDef default` colour the boxes, layered
  as in Mermaid. Relations are read with Mermaid's own rules: `classM <|.. classN`, `Animal <|--|> Zebra` and
  names in backticks used to be dropped. All of these used to be ignored, with a warning.
- **State diagrams: composite states and notes.** A composite state is a box around its inner states, and
  `--` splits it into concurrent regions; `note left of X : text` (and the `end note` block form, PlantUML's
  `top`/`bottom` too) is a note beside its state. `classDef`, `class`, `:::` and `style` colour states (fill,
  border, text, bold, italic). Transitions are routed around the boxes, and their labels sit beside slanted
  lines instead of on them.
- **Architecture diagrams drawn as Mermaid draws them**: nodes placed on the grid their ports describe
  (`db:R -- L:server`), Mermaid's built-in icons (cloud, database, disk, internet, server) as Word shapes,
  groups as nested dashed frames, `-[label]-` edge labels and `align row|column`. An undeclared id or an
  edge to a group is left out with a warning instead of guessed.
- **Flowcharts: links to a subgraph and folded subgraphs.** `A --> S`, where `S` is a subgraph, used to be
  dropped: the arrow now ends on the subgraph's box, laid out as Mermaid lays it out. `S@{ view: collapsed }`
  folds a subgraph into one box (its title, then `• • •`) instead of drawing it open.
- **A frontmatter `title:` is drawn above the diagram**, as Mermaid draws it, on every type that has no title
  statement of its own (flowchart, class, state, ER…). It used to be ignored, with a warning. The title is
  kept on the same page as its diagram.
- **CSS colour names in styles.** `fill:white`, `color:red`, `stroke:DarkOrange`: the 148 CSS colour names are
  read in flowcharts, class and state diagrams. Only `#hex` values were understood, the names silently ignored.

### Fixed
- **Flowchart colours are layered as in Mermaid.** `classDef default` now colours every node (it was ignored),
  then each class in the order it is given, and `style` last: a `style` written before a `class` or `:::` no
  longer loses to it. Use case diagrams follow the same rule.
- **Class and ER boxes fit their members.** Each member or attribute line reserved 22 px where Word draws it
  in under 16, so an empty band grew under the list (about 30 px for five members). Boxes are now as tall as
  their text, in Word and in LibreOffice.
- **Each diagram warning says which diagram it is about**: its number in the document and the line of its
  fence (`diagram 2, line 14: ...`), in the export log, the CLI output and the MCP server's reply (also as data,
  `diagnostics`). A long document no longer leaves you guessing which block to fix.
- Relationship labels of class and ER diagrams (`Vehicle ..> Inspection : requires`, `CUSTOMER ||--o{ ORDER :
  places`) sit on a white background, as in Mermaid. The line used to run through the text, which read as
  struck through.
- The warning for a flowchart with a subgraph no longer says "nested subgraph": any subgraph keeps it out of
  SmartArt, nested or not.
- In real Word, a SmartArt box with a light colour of its own (`classDef`, `style`, a highlighted file) showed
  white text that could hardly be read; its text is now dark, as LibreOffice already showed it.
- The extension package now carries the license notices of all the third-party code inside it (layout,
  zip and XML libraries, the Open XML SDK of the Word compatibility check) in `dist/licenses/`; before, only
  `adm-zip` was named.
- Two mistakes in a flowchart no longer produce a wrong drawing without a word. A bracket left open
  (`A[Receive ticket --> B`) used to turn the rest of the diagram into one box's label, and `->` between two
  nodes (`A[x] -> B[y]`) made a single box labelled `x] -> B[y`. Both lines are now left out with a warning
  that names the cause (`unclosed bracket or quote`, `` `->` is not a link, use `-->` ``), and the rest of
  the diagram is drawn. Found by the agent benchmark, where the export succeeded silently.
- In Word and PowerPoint, an arrow that goes around a node in a flowchart now stays attached to its two
  shapes: it is Word's own elbow connector, squared off along the route the layout chose, instead of a
  free-form line that Word detached from its shapes. Unchanged in LibreOffice, which, when it opens the
  `.docx`, already drew such an arrow as a straight line through the node (it redraws connectors itself);
  the `.odt` export is not affected.

## [0.13.0] — 2026-11-20

### Added
- **Railroad diagrams** (Mermaid `railroad-ebnf-beta`, `railroad-abnf-beta`, `railroad-peg-beta` and the
  function form) become editable Word diagrams: one track per rule, with sequences, choices, optional and
  repeated parts.
- **Mermaid `agentflow-beta` and `usecase-beta`** are drawn instead of a "not converted" note, through the
  flowchart engine (layout, SmartArt for a plain chain, `.pptx` and `.odt` too). Use case actors are drawn as a
  stick figure.
- UML arrow ends: class diagrams now draw the **hollow triangle** of inheritance and realization and the
  **hollow diamond** of aggregation; use case generalization and realization get the hollow triangle too
  (a plain arrow in `.odt`, with a warning).

### Fixed
- **Text placed where it belongs in real Word.** Word shrinks some text boxes to their text, so centred titles
  (pie, quadrant, sequence), participant names, Venn labels, quadrant axes, edge labels and mindmap nodes drifted
  sideways, and Ishikawa boxes shrank. They now stay where they are drawn, as in LibreOffice.
- Sequence diagrams: a `;` ends a statement, as in Mermaid (no more phantom `A;` participant); `alt`/`else`
  guards and block tags are no longer hidden behind activation bars.
- A Mermaid YAML frontmatter (`---` block: `title:`, `config:`...) is read for every diagram type instead of
  being reported as unsupported lines; `title:` becomes the diagram's title.
- Flowcharts: edge ids (`A e1@--> B`) and their `e1@{ ... }` statements, quoted labels spanning several lines,
  and interactive directives no longer break the diagram.
- Use case actors and their connectors render correctly in LibreOffice (`.docx`).
- Word template: `Caption` and `TOC Heading` appear in Word's style gallery.

## [0.12.1] — 2026-11-19

### Fixed
- Command line: an output with an unsupported extension (`-o report.pdf`) is refused before converting; it
  used to write a Word file under that name and report success.
- Command line: an output that names the input file itself is refused, however the path is written.
- A Word template set in the settings that no longer exists is now reported as a warning (the bundled
  template is used, as before), instead of being skipped silently.
- If the `.log` next to the document cannot be written, the export no longer reports a failure: the
  document is kept and the problem is reported.

### Added
- Command line (`@md2nativedocx/cli` 0.6.1): `--reference-doc <file>` (fails if the file is missing), `--toc`
  and `--version`; the help and the README document the exit codes for scripts and CI.

## [0.12.0] — 2026-11-19

### Added
- **PlantUML activity diagrams become editable Word flowcharts**, in `.docx`, `.pptx` and `.odt` (LibreOffice).
  Actions, start and stop, `if` / `elseif` / `else` and `switch` with their branch labels, `while` and `repeat`
  loops, `fork`, arrow labels, swimlanes and partitions (drawn as frames). A straight sequence of actions
  becomes a SmartArt process. Every example of the official reference page (plantuml.com/activity-diagram-beta)
  converts; notes and fork bars are not drawn yet (a warning says so). A `[[link]]` keeps only its text and an
  `<img:...>` is dropped: nothing is ever fetched or linked.

## [0.11.0] — 2026-11-19

### Added
- **PlantUML state diagrams become editable Word diagrams.** Start and end points, transitions with their
  labels, choice, fork and join, history states. A state's description lines (`State : text`) are drawn
  inside its box, under the name. A plain chain or loop of states becomes SmartArt, like a Mermaid one. Every
  example of the official reference page (plantuml.com/state-diagram) converts; composite states are
  flattened and notes are not drawn yet (a warning says so).

### Fixed
- State diagrams (Mermaid too): a transition from a state to itself is drawn as a loop beside the state; it
  used to be invisible, with its label written over the box.
- State diagrams: the labels of two transitions leaving the same state no longer overlap.

## [0.10.0] — 2026-11-19

### Added
- **PlantUML class diagrams become editable Word diagrams.** A ```` ```plantuml ```` block holding a class
  diagram is drawn like a Mermaid one: boxes with their attributes and methods, inheritance, realization,
  composition, aggregation, association and dependency arrows, labels. An inheritance-only tree becomes a
  SmartArt hierarchy. Every example of the official reference page (plantuml.com/class-diagram) converts;
  cardinalities, stereotypes, notes and package frames are not drawn yet (a warning says so).

### Fixed
- **A diagram element named `constructor`, `valueOf`, `toString` or `__proto__` no longer breaks the export.**
  In class, ER, state, requirement, C4 and architecture diagrams, such a name made the whole conversion fail
  (or drew the box in the wrong place).
- Class diagrams with many unrelated classes are laid out in a grid instead of one long, unreadable row.

## [0.9.1] — 2026-11-19

### Improved
- **PlantUML sequence diagrams: every example of the official reference page now converts.** The 89 examples
  of plantuml.com/sequence-diagram were run through the converter; 17 lost a line, none does now. New:
  `autoactivate on`, `partition`, multi-line participant names, `A -> "Long name" as B`, a colour after the
  receiver (`B #red : text`), `note left A` without `of`. Slanted arrows (`->(10)`), parallel `&` messages and
  `{anchor}` prefixes are drawn in a simpler form, with a warning; `<style>` blocks are skipped.

## [0.9.0] — 2026-11-18

### Added
- **PlantUML sequence diagrams become editable Word shapes.** A ```` ```plantuml ```` or ```` ```puml ```` block
  (with or without `@startuml` / `@enduml`) holding a sequence diagram is drawn like a Mermaid one: participants,
  arrows, activations, notes, `alt` / `loop` / `par` / `group` frames, `autonumber`. It works in `.docx` and
  `.pptx`, with the CodeLens, the hover and "Export this diagram" above the block. Other PlantUML diagram types
  (class, activity, state…) get a note in the document and a warning. `!include` is never followed.

## [0.8.3] — 2026-11-18

### Fixed
- **A labelled arrow no longer cuts a white notch out of the box it points to.** A label wider than the gap between
  two columns of boxes overhung the box at the arrow's end (seen in PowerPoint, also present in Word). The layout
  now makes room for each label.
- Sequence diagrams: a `loop` / `alt` / `opt` frame now widens to hold the text of a message a participant sends to
  itself, and the second line of a two-line message is no longer cut off at the bottom.
- SmartArt arrows (process, cycle, timeline axis) turned black when you picked another palette or style in Word's
  SmartArt Design tab. They now follow the chosen colours, like Word's own SmartArt.

### Changed
- When a flowchart cannot become SmartArt (a merge, a self-loop, a nested subgraph…), the reason is now a warning
  in the export log ("View warnings"), no longer an English sentence written under the diagram in the document,
  where every reader saw it.
- Every setting is now described in French, German, Spanish, Russian and Chinese (43 descriptions were still shown
  in English: page layout, typography, table of contents, mirrors for locked-down networks).
- The README warns that Pandoc reads images on network shares (`\\server\share`) and URLs: avoid exporting
  Markdown you do not trust on a machine where that matters.

## [0.8.2] — 2026-11-16

### Added
- **A `direction` inside a `subgraph` is now applied** (flowcharts): the subgraph is laid out in its own direction, then
  placed as one block in the diagram. Like Mermaid, it is ignored, with a warning, when a node inside is linked to
  a node outside.
- A flowchart node's `color:` in `classDef` / `style` now sets its text colour (Word and LibreOffice).
- A warning (export log) when a flowchart is scaled down until its text is under 7 pt, with a suggestion.

### Fixed
- **Nested subgraphs keep their nesting.** A subgraph listed before the one it contains used to come out squashed
  (zero width) or with its levels stacked side by side instead of inside each other.
- Subgraph titles no longer touch or get cut by the box border on diagrams shown at full size (10 pt, was 12 pt).
- Text coming from a diagram can no longer break the file: characters that XML forbids are replaced, in the
  diagrams and in chart parts. SmartArt and chart markers are only accepted in the exact form this tool writes.
- Exports now stop after 10 minutes (`MD2NATIVEDOCX_TIMEOUT_MS`) instead of waiting forever on a stuck Pandoc, and
  a very dense diagram is refused up front with a clear message instead of freezing the editor.
- Word compatibility check: the error classification is the same in the export log and in CI.

## [0.8.1] — 2026-11-13

### Fixed
- **An export no longer overwrites a `.docx` that is open in Word.** If Word holds the file (or it cannot be
  written), the export stops before writing anything, leaves the existing file untouched and offers
  "Export as…". The result is otherwise written to a temporary file and swapped in, so a failed export never
  leaves a truncated document.
- The unsaved edits of the document are saved before an export, so the result matches what the editor shows.
- A ```` ```mermaid ```` block that is never closed is now flagged (editor warning with a quick fix, and in the
  export log). Before, everything from that block on was exported as plain text without any notice.
- The Word compatibility check in the export log now says what it validated, part by part (your diagrams and
  charts / the rest of the document, written by Pandoc), and also covers the diagrams drawn directly in the
  document body, which it used to skip. It no longer claims that remaining notes have no effect on Word.

## [0.8.0] — 2026-10-08

### Added
- **Export to LibreOffice (.odt)**, for a document or a single diagram (md2nativedocx menu, command
  palette): flowcharts become native LibreOffice shapes, with connectors attached to them that follow
  a moved box, subgraphs as containers, `classDef`/`style`/`linkStyle` colours kept. Other diagram types
  become a note for now. Uses Pandoc like the Word export, with a page and styles written by the project.

### Changed
- The Word template bundled with the extension is now written by the project itself (it was derived from
  Pandoc's own); documents look the same.

### Fixed
- A diagram whose subgraph listed its own name as a member was left as raw Mermaid text.

## [0.7.0] — 2026-10-06

### Added
- More diagrams become SmartArt (each one confirmed in real Word): a `timeline` becomes a SmartArt time
  line (one bar per section when it has sections), a `journey` a grouped time line, a `kanban` board a
  grouped list, and simple `gitGraph` (one branch), `stateDiagram` (a chain or a loop) and
  `classDiagram` (inheritance only) a process, cycle or hierarchy.
- Each flowchart node keeps its Mermaid shape inside SmartArt (diamond, circle, cylinder, hexagon…), as
  Word's own *Change Shape* writes it; *Reset Shape* goes back to the layout's box.
- Line breaks (`<br/>`) and bold/italic Markdown strings are kept in SmartArt boxes.

### Changed
- The Marketplace description and README lead with the complete Markdown-to-Word conversion (headings,
  tables, footnotes, math, table of contents), diagrams being what sets it apart.
- Smaller README images.

### Fixed
- A word could break mid-letter inside a diamond-shaped SmartArt box.

### Removed
- Setting `md2nativedocx.smartArt.preRenderedDrawing`: the pre-rendered SmartArt drawing is always
  embedded (it is what makes Word and other viewers show the same layout).

## [0.6.0] — 2026-10-06

### Changed
- **PowerPoint from the extension.** "Export to PowerPoint" (one slide per diagram) sits next to "Export to
  Word" everywhere. New setting `md2nativedocx.pptx.showSource` puts each diagram's Mermaid source beside it.
- **Clearer CodeLenses.** One line at the top of the file for the whole document — Export to Word · Export
  to PowerPoint · Settings — instead of a whole-document "Export to Word" repeated above every diagram.
  Above each diagram, **Export this diagram…** (Word or a one-slide deck) replaces "Export this block only".
- **Right-click menu** is now an `md2nativedocx` submenu (Explorer, editor, tab bar): Export to Word, Export
  to PowerPoint, and — with the cursor inside a diagram — Export this diagram to Word / PowerPoint.
  Several files selected in the Explorer are exported in one go.
- **Settings in sections** (Output · Diagrams · Page layout · Typography · Document structure · Advanced), in
  the Settings UI and in the side panel. The panel gains **Diagrams** (SmartArt on/look/drawing, Word charts,
  PowerPoint source) and **Output** (output folder, company template), and now follows VS Code's language
  (it was French only). Corporate download mirrors for Pandoc/.NET moved under Advanced.
- **New defaults: SmartArt on, native Word charts on** (`pie`, `xychart`, `radar`) — all confirmed in real Word.
  A value you set explicitly is kept.
- Marketplace title: "md2nativedocx — Markdown to Word with editable diagrams (+ PowerPoint)".
- **Know before you export.** Above each diagram, the CodeLens now says what it will become in Word —
  "SmartArt — hierarchy, 3 levels", "Word chart", "Word shapes (no SmartArt: branches merge again at B, C)" —
  and, when a setting would change that ("SmartArt possible"), clicking it turns the setting on. Hover the
  ```` ```mermaid ```` line for the details (what you can do with it in Word, what is not kept). The status bar
  tooltip tallies the document's diagrams. Same rules as the exporter (the core's `planRendering`).
- Listing and READMEs now say what the name means: `md2nativedocx` converts **Markdown** to a complete Word
  `.docx` (the `md` is the input format, not Mermaid) and "native" describes the Word output (OOXML shapes,
  SmartArt, charts with an embedded workbook), Mermaid diagrams included. README openings now lead with what the
  reader of the document gains (diagrams they can edit in Word). Title: "md2nativedocx — Markdown to Word
  with editable diagrams"; the "mermaid to word / docx" search keywords stay.

### Added
- SmartArt trees with grandchildren (up to 10 levels, any width, all four directions) are now real SmartArt
  instead of falling back to native shapes; each subtree gets room in proportion to its leaves. A wide
  top-down tree switches to an org-chart layout (leaves in a column under their parent) to stay readable.
- With SmartArt on, `mindmap` (left to right) and single-root `treeView-beta` (top-down) diagrams become
  SmartArt hierarchies too. The SmartArt setting's description no longer calls it experimental.
- New settings `md2nativedocx.smartArt.style` (`simple` | `colorful` — default | `intense`) and
  `md2nativedocx.smartArt.preRenderedDrawing` (default on) for SmartArt diagrams: a different theme
  accent per shape, optionally the theme's gradient + drop shadow, and the cached drawing Word itself
  stores so Word and LibreOffice show the same shapes. They stay real, restylable SmartArt.
- New setting `md2nativedocx.nativeCharts.enabled` (off by default): a Mermaid `pie`, `xychart` or
  `radar` becomes a native Word chart with an embedded workbook — Chart Design → Edit Data changes the
  values — instead of editable shapes. A horizontal `xychart` with a line series, or a radar with fewer
  than three axes, stays shapes with a warning. Confirmed in real Word for `pie`; `xychart`/`radar` pending.

## [0.5.6] — 2026-10-05

### Changed
- Marketplace listing rewritten around what the extension actually does: the title is now
  "md2nativedocx — Mermaid to Word (.docx)", with the `Visualization` category and search keywords
  ("mermaid to word", "mermaid to docx", …), so search engines and AI summaries stop describing it as a
  generic Markdown converter.
- README: new animated demo (Mermaid source → native Word shapes), a gallery of all 29 supported
  diagram types, and a short FAQ.

## [0.5.5] — 2026-09-10

### Added
- `.qmd` (Quarto Markdown) files are now exportable everywhere `.md` already was — CodeLens,
  status bar, Command Palette, and the Explorer/editor right-click menus — since a ` ```mermaid `
  fence inside one parses exactly like it does in plain Markdown.
- Right-click **Export to Word** in the editor tab bar itself (not just inside the editor or the
  Explorer) via a new `editor/title/context` menu entry.

### Fixed
- The generated `.docx` for a `.qmd` source was misnamed (e.g. `report.qmd.docx` instead of
  `report.docx`) — the output basename only ever stripped an exact `.md` suffix.

## [0.5.4] — 2026-09-08

### Changed
- No functional/user-facing changes — release/tooling only, cut to keep the published version
  aligned with `main` after CI hardening: a macOS CI job (mirroring the Windows one added in
  0.5.3 — typecheck, the cli/core/pandoc-filter suites, and a real `.vsix` build, all now
  verified on `macos-latest`), and the packaging pipeline's own Word-compatibility-validator
  smoke test no longer depends on a local, gitignored fixture file (it generates one on the fly
  instead) — that dependency meant the packaging step could only ever succeed on a machine that
  happened to already have that file, CI included.

## [0.5.3] — 2026-09-08

### Fixed
- Every export crashed on some real Windows machines with an opaque Pandoc access violation
  ("Access violation in generated code when reading 0xffffffffffffffff") — root-caused to
  `md2nativedocx.lua` calling `os.tmpname()` for every mermaid block, which has long-standing,
  version-dependent Windows quirks and crashes outright on at least one real Pandoc build. Replaced
  with Pandoc's own `pandoc.system.with_temporary_directory`/`pandoc.path.join` primitives.
- A second, independent Windows bug, uncovered while fixing the first: the Lua filter invoked its
  Node "core bridge" as a bare `.mjs` path, which only ever worked on Unix (shebang + exec bit) —
  Windows has neither, so every diagram silently failed to render there regardless of the crash
  above. Now invoked through Node explicitly on Windows, using the editor's own bundled Node
  (`process.execPath`, threaded down via a new `MD2NATIVEDOCX_NODE_BIN` env var) rather than an
  unverified `node` on `PATH` — the same fix already applied one process up in exportService.ts for
  0.5.1, now applied one process deeper too.
- `ensurePandoc()` checked a `PATH` pandoc *before* this project's own pinned, tested build — so an
  arbitrary, unverified system pandoc (found via WinGet, Chocolatey, a prior manual install, ...)
  silently won over the build this project's own tests actually run against, and could carry its
  own unrelated bugs (confirmed by the crash above: a `PATH` pandoc 3.9.0.2 crashed where the
  pinned 3.1.3 build doesn't). Flipped: the pinned build is tried first, `PATH` is now a last
  resort only when provisioning is exhausted.
- `isBlockedByPolicy()`'s security-policy detection scanned the *whole* Pandoc-failure stderr for
  "EACCES"/"EPERM"/"1260", which could misclassify an unrelated internal failure (e.g. a transient
  antivirus file lock, already known to be retryable) as "blocked by a security policy" — a branch
  that offers no retry action at all. Scoped to the CLI's own controlled failure marker first.
- Added a Windows CI job — the actual gap that let both this release's and 0.5.2's bugs ship
  undetected: nothing had ever run this project's test suite, let alone the packaged `.vsix`
  itself, on Windows before.

## [0.5.2] — 2026-09-08

### Fixed
- Every export on a plain Windows machine (no Git Bash/WSL/third-party `zip`/`unzip` installed)
  used to fail outright: the CLI shelled out to `unzip`/`zip`, absent from stock Windows, to patch
  a handful of entries inside the generated `.docx`. Since `md2nativedocx.layout.pageSize`/
  `.orientation` default to non-empty values, this ran on every export, not just customized ones.
  Replaced with `adm-zip` (pure JS, no external binary) in `postprocess.mjs`/
  `referenceDocBuilder.mjs`. Found via a from-scratch Windows diagnostic report on v0.5.1.
- The failure above was misdiagnosed by the extension as "Pandoc could not be found on this
  machine" — `runCli()` classified *any* stderr containing the substring `ENOENT` as Pandoc
  missing, even though Pandoc itself was fully provisioned and had never run yet. Tightened to key
  off the CLI's own controlled `md2nativedocx: Pandoc failed (exit ENOENT)` marker.
- A failure while building the patched reference document used to crash the CLI with a raw,
  unprefixed Node stack trace (it ran before `main()`'s own error handling existed) instead of the
  `md2nativedocx: ... failed: ...` message every other CLI error path produces.

## [0.5.1] — 2026-09-08

### Fixed
- The export CLI is now launched with the editor's own bundled Node/Electron binary
  (`process.execPath`) instead of a bare `node` resolved from the system `PATH`. On a machine with
  no Node.js installed (the norm for a non-technical corporate workstation), that spawn used to fail
  before the child process ever started — with no stderr to inspect, it surfaced as a bare,
  undiagnosable "spawn node ENOENT", even when Pandoc/.NET were correctly provisioned by 0.5.0. This
  was a separate root cause from 0.5.0's Pandoc-provisioning hardening, and could make the export
  fail outright regardless of it.

## [0.5.0] — 2026-09-07

### Added
- Hardened Pandoc/.NET auto-provisioning so the extension works natively on a locked-down corporate
  workstation with no admin rights (implements `docs/missing_pandoc_bugfix.md` V0.5.0):
  - `md2nativedocx.pandoc.downloadUrl`/`md2nativedocx.pandoc.sha256` and
    `md2nativedocx.dotnet.downloadUrl`/`md2nativedocx.dotnet.sha512` settings let IT mirror the
    binaries internally (hash still mandatory) for networks that block the default download hosts.
  - `downloadFile()` falls back from `fetch` to `curl` (reads the OS proxy + cert store) for
    corporate networks.
  - Cached binaries are re-verified (size + re-hash against the sentinel) once per session; a
    quarantined/truncated cache is wiped and re-provisioned automatically.

### Changed
- The Pandoc-missing toast now offers **Retry (automatic install)** ahead of **Install manually
  (requires admin rights)**, re-running the exact export command and re-invoking the no-elevation
  auto-provisioning.
- A new `PandocBlockedByPolicyError` distinguishes "missing" from "blocked by AppLocker/WDAC/
  SmartScreen" (exit 1260 / EACCES / EPERM), with a dedicated toast and a **Copy technical details**
  action instead of a retry.
- `PandocMissingError` now carries the real stderr as details, and the error handler logs it before
  showing the toast — no more diagnostic black hole.
- Temp-dir cleanup in `provisionForPlatform()` is now best-effort, so a transient EDR/antivirus lock
  on the freshly-extracted binary can never silently discard a provisioning that already succeeded.

## [0.4.0] — 2026-09-05

### Added
- Page/typography export customization (page format, orientation, margins, heading/body fonts,
  base font size, line spacing, justification, theme accent color, a page-numbered footer) via 12
  new `md2nativedocx.layout.*`/`md2nativedocx.typography.*` settings. Ignored (with a note) when
  `md2nativedocx.referenceDocument` points at a custom template — its own page setup wins.
- Automatic table of contents via `md2nativedocx.toc.enabled`/`md2nativedocx.toc.depth`, placed
  after the document's title and set to refresh automatically when Word opens the file. Works
  even alongside a custom `md2nativedocx.referenceDocument`.
- Colored emoji/badge rendering (✅/⚠️/❌ and others) via `md2nativedocx.emoji.forceColorFont`
  (default: on) — forces the emoji color font on pictographic characters without affecting the
  surrounding text's own font, bold, or italic. Depends on local font substitution on
  macOS/Linux/LibreOffice; turn off if it renders worse there than doing nothing.
- A dedicated Activity Bar icon opens a configuration panel exposing every page/typography/TOC/
  emoji setting above visually (page mockup preview included), grouped by topic, always in sync
  with `settings.json`. Greys out page/typography controls when a custom
  `md2nativedocx.referenceDocument` is set.
- Wide tables now get their own landscape-oriented page section instead of being squeezed into a
  portrait page.
- Three new Mermaid diagram types export as native, editable OOXML shapes: `quadrantChart`,
  `venn-beta` (2-3 sets, true overlapping-circle geometry), and `mindmap` (radial layout, all 6
  node shapes). No extension-side changes were needed — the same `` ```mermaid `` block detection
  and export path already worked for any diagram type, only `packages/core`'s translator gained
  the new modules. Any other still-unsupported Mermaid diagram type continues to get a clear
  in-document note instead of a silently wrong flowchart-shaped guess.
- Broader Mermaid flowchart syntax support: `BT`/`RL` directions, asymmetric node shapes,
  edge-length modifiers, mid-chain edge labels, the generic `@{shape: ...}` syntax, `style`/
  `linkStyle` statements, and `<br/>`/HTML entities/Markdown-string (`**bold**`, `*italic*`)
  formatting inside labels.
- Chain-shaped SmartArt diagrams now show a real connector arrow between consecutive boxes
  (previously just boxes, with no visual link between them).
- Every export is now validated against **the exact schema Word itself enforces**, using
  Microsoft's own Open XML SDK — not a guess, not a reimplementation. On by default
  (`md2nativedocx.wordCompatibilityCheck.enabled`, can be turned off); the result (a clean
  "0 errors", or exactly what and where otherwise) is written to the export's own `.log` file. The
  one-time `.NET` runtime download this needs is verified and cached the same way Pandoc already
  is.

### Fixed
- A SmartArt-eligible chain, cycle, or tree diagram could produce a `.docx` that real Word refused
  to open outright ("Word encountered an error and needs to close") even though it opened fine in
  LibreOffice — caused by an invalid `modelId` scheme in the generated diagram data. Found and
  confirmed fixed using the new Open XML SDK validation above.
- A tree-shaped SmartArt's root box could show an extra bulleted list of every child's text on top
  of the correctly-rendered child boxes below it, in real Word only (LibreOffice always rendered it
  correctly, which is why this one took longer to catch).
- Self-loop connectors (`A --> A`) rendering incorrectly.
- Arrowhead markers not shrinking along with a thin connector line's own width.
- A flowchart with clustered subgraphs could crash the layout engine in some arrangements; it now
  retries without clustering instead of failing the export.

## [0.3.0] — 2026-09-03

### Added
- A diagram with a simple chain, tree, or cycle shape now exports as a native, editable Word
  **SmartArt** graphic instead of the OOXML canvas shapes every diagram previously got — richer,
  Word-native diagram type for the cases it applies to; anything else (branches that merge,
  subgraphs, deeper structures) still falls back to the canvas shapes automatically, with a
  visible in-document note when a diagram was eligible-looking but couldn't be converted.
- `md2nativedocx.smartArt.enabled` setting (default: on) to force the canvas fallback for every
  diagram instead, e.g. for consistent shape rendering across a whole document.

### Changed
- New extension icon: a split diamond (Mermaid graph on one half, paragraph lines on the other),
  visualizing the graph → Word-text conversion the extension does.

## [0.2.0] — 2026-09-02

### Added
- Pandoc is no longer a manual prerequisite: the first export downloads Pandoc's official,
  checksum-verified binary automatically if it isn't already installed, and caches it outside the
  extension for every export after that. See README → Prerequisites and `THIRD_PARTY_NOTICES.md`.
- Full Markdown export no longer requires a Mermaid diagram: the CodeLens and the status bar item
  are now shown on any open `.md`/`.mmd` file, with or without a diagram (a document with no block
  gets a single top-of-file lens instead of the per-block pair).
- Right-click **Export to Word** in the Explorer and in the editor, on any `.md`/`.mmd` file — no
  need to open it first.
- Support for exporting a raw `.mmd` (Mermaid-only, no Markdown fencing) file directly.

### Fixed
- Marketplace README images (`demo-vscode.gif`, `demo-word.png`) resolving to broken links — the
  packaging script now passes explicit `--baseContentUrl`/`--baseImagesUrl` so relative links
  resolve into `packages/vscode-extension/` instead of the monorepo root.

### Changed
- README and Marketplace description rebalanced: led with full Markdown → `.docx` export (the
  extension's actual name/scope), with native Mermaid shapes presented as the standout feature
  rather than the whole premise.

## [0.1.0] — 2026-09-02

First functional version.

### Added
- Automatic detection of ` ```mermaid ` blocks in an open Markdown file.
- CodeLens **⚙️ Export to Word** (whole document) and **Export this block only** (a single
  diagram), above every detected block.
- Status bar item, redundant with the CodeLens, for documents containing at least one diagram.
- End-of-export notification with **Open in Word** / **Reveal in Explorer** actions.
- `md2nativedocx.outputDirectory` setting (output folder for `.docx` files, empty by default =
  same folder as the source).
- Guided 3-step Getting Started walkthrough.
- Every Mermaid diagram is translated into native OOXML shapes (`wpg:wgp`) — nodes and
  connectors stay individually selectable and editable in Word, not a flattened image.
- LaTeX math formulas (`$...$`/`$$...$$`) convert to native, editable Word equations (via
  Pandoc's own texmath support) — no code written for this, verified and locked with a
  regression test.
- UI localized into English (source language), French, Spanish, German, Russian, and Simplified
  Chinese (`vscode.l10n` for runtime strings, `package.nls.*.json` for the manifest). The
  walkthrough's in-depth pages remain English-only for now — see README.
