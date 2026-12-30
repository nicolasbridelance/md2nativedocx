# @md2nativedocx/pandoc-filter — Mermaid and PlantUML as native Word shapes in Pandoc

Pandoc Lua filters of `md2nativedocx` (**Markdown → native Word, diagrams included**). `md2nativedocx.lua` converts ` ```mermaid ` and ` ```plantuml ` code blocks into native OOXML/DrawingML fragments
via the [`@md2nativedocx/core`](https://www.npmjs.com/package/@md2nativedocx/core) engine, and loads the
filters that turn callouts into styled tables (`callouts.lua`), captions and `@fig:x` into Word fields
and `lof` / `lot` into Word's tables of figures (`crossrefs.lua`), `[@key]` into formatted citations (`citations.lua`) and CriticMarkup into tracked changes
and comments (`criticmarkup.lua`; its delimiters are first protected by the CLI), and keep each code block's language
for the way back from Word and what each list item or quotation holds (`codeblocks.lua`). `deck.lua` runs the same
filters to read a Markdown document that becomes slides, and `deck-media.lua` hands their pictures to Pandoc. A
dependency of [`@md2nativedocx/cli`](https://www.npmjs.com/package/@md2nativedocx/cli), not meant
to be installed directly by most users.

Looking for the actual tool? See [`@md2nativedocx/cli`](https://www.npmjs.com/package/@md2nativedocx/cli)
or the [VS Code extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx).

Full project, architecture, and license details: <https://github.com/nicolasbridelance/md2nativedocx>

## License

CC0-1.0 (public domain).
