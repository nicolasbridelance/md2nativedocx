# Markdown → Word → Markdown: what comes back

Written by `npm run test:roundtrip -- --write`; do not edit. What the columns mean: [README.md](README.md).

| Group | Same text | Same document, written another way | Changed |
|---|---:|---:|---:|
| added-by-md2nativedocx | 8 | 7 | 4 |
| code-math | 8 | 13 | 0 |
| document | 16 | 0 | 4 |
| headings | 6 | 1 | 2 |
| links-notes-pictures | 10 | 3 | 0 |
| lists | 5 | 29 | 1 |
| tables | 0 | 17 | 1 |
| text | 31 | 13 | 2 |
| documents | 0 | 2 | 1 |
| site | 21 | 21 | 0 |
| mermaid | 0 | 122 | 0 |
| plantuml | 0 | 9 | 0 |

## In the scope

Each of these comes back as the same document, and CI fails if one no longer does.

- **added-by-md2nativedocx**: callout-note, callout-all-github, callout-paragraphs-and-list, critic-insertion, critic-deletion, critic-substitution, critic-comment, critic-highlight-comment, figure-diagram-caption, figure-diagram-caption-formatted, table-caption-numbered, diagram-flowchart, diagram-between-paragraphs, diagram-plantuml, diagram-in-list
- **code-math**: code-block, code-block-language, code-block-empty-lines, code-block-unknown-language, code-block-indented, code-block-with-fence, code-block-special-characters, code-block-tabs, math-inline, math-display, math-fraction-sum, math-matrix, math-greek, math-fence, math-latex-delimiters-inline, math-latex-delimiters-display, math-latex-delimiters-in-quote, brackets-kept-as-text, code-blocks-in-a-row, code-block-language-with-symbols, code-block-empty
- **document**: title-block, title-block-several-authors, title-block-subtitle-abstract, title-block-formatted, title-with-colon, language, header-and-footer, abstract-several-paragraphs, abstract-title, right-to-left, direction, header-left-and-right, page-number, list-of-tables, list-of-figures, newpage
- **headings**: levels-1-to-6, heading-with-formatting, heading-all-bold, heading-underlined-syntax, same-heading-twice, heading-with-accents, internal-link
- **links-notes-pictures**: link, link-bare, link-email, link-title, link-formatted, link-reference, link-relative, footnote, footnote-named, footnote-inline, footnotes-several, footnote-paragraphs, link-to-bookmark
- **lists**: bullets, bullets-star, numbers, numbers-start, letters, numbers-parenthesis, nested-bullets, nested-three-levels, nested-mixed, loose-list, item-with-paragraphs, item-with-code, item-with-quote, item-with-table, tasks, two-lists, numbered-lists-restart, numbered-list-continues, letters-roman-parentheses, letters-nested, loose-numbers, loose-holding-tight, tight-holding-loose, nested-item-with-callout, definition-list-formatted, definition-list, list-with-formatting, item-with-diagram, item-with-callout, nested-item-with-table, item-with-everything, item-starting-with-table, numbered-item-starting-with-diagram, definition-of-two-paragraphs
- **tables**: table, table-alignment, table-header-formatted, table-left-empty-header, table-formatting, table-empty-cells, table-pipe-in-cell, table-single-column, table-long-cells, table-caption, table-caption-formatted, table-caption-in-list, table-without-header, table-line-break-in-cell, two-tables, aligned-with-empty-cells, bold-line-break-and-equation
- **text**: paragraphs, wrapped-paragraph, bold, italic, bold-italic, bold-holding-italic, underscore-emphasis, strikethrough, inline-code, inline-code-special, underline, highlight, small-caps, hard-break-backslash, hard-break-spaces, special-characters, escaped-characters, snake-case-and-numbers, dashes-and-ellipsis, typed-dashes, non-breaking-space, french, chinese, arabic, russian, emoji, symbols, horizontal-rule, block-quote, block-quote-paragraphs, block-quote-nested, block-quote-with-list, block-quote-with-code, block-quote-with-table, block-quote-with-diagram, block-quote-three-levels, block-quote-in-item-of-quote, line-starting-like-a-list, superscript-letters, underline-and-formatting, subscript-letters, backslashes, bold-across-line-break, paragraph-starting-with-a-colon

## Outside the scope

What each of the others becomes today, and what the person is told (`outside.json`).

### added-by-md2nativedocx/callout-obsidian-title

Written:

```text
> [!info] My title
> The text.
```

Comes back as:

```text
> [!NOTE] My title
> The text.
```

Written another way: Obsidian's `[!info]` comes back as the GitHub callout Word shows, its title and text kept.

### added-by-md2nativedocx/callout-quarto

Written:

```text
::: callout-tip
The text.
:::
```

Comes back as:

```text
> [!TIP]
> The text.
```

Written another way: a Quarto callout comes back in GitHub's form, its kind and text kept.

### added-by-md2nativedocx/figure-label-of-its-own

Written:

````text
```{.mermaid #fig:p1 caption="The process"}
flowchart LR
  A[Start] --> B[End]
```

See @fig:p1.
````

Comes back as:

````text
```{.mermaid #fig:process caption="The process"}
flowchart LR
  A[Start] --> B[End]
```

See @fig:process.
````

The label is not in the .docx (no label from the Markdown enters Word's XML): a new one is made from the caption's words, and every reference follows it.

### added-by-md2nativedocx/citation

Written:

```text
---
references:
- id: ada1843
  type: article
  title: Notes
  author:
  - family: Lovelace
    given: Ada
  issued: 1843
---

As shown [@ada1843].
```

Comes back as:

```text
As shown (Lovelace 1843).

Lovelace, Ada. 1843. “Notes.” Preprint.
```

Written another way: the citation and the bibliography are in the document as text, which is what Word shows and edits.

### document/html-comment

Written:

```text
Before.

<!-- a private note -->

After.
```

Comes back as:

```text
Before.

After.
```

Told on the way to Word: “HTML comment(s) left out”.

### document/html-inline

Written:

```text
A <kbd>key</kbd> to press.
```

Comes back as:

```text
A key to press.
```

Told on the way to Word: “HTML tags left out, the document has no place for them (text between tags is kept): <kbd>”.

### document/page-break

Written:

````text
Before.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

After.
````

Comes back as:

```text
Before.

\newpage

After.
```

Written another way: a page break typed as raw OpenXML comes back as `\newpage`, which gives the same break.

### document/custom-style

Written:

```text
::: {custom-style="Quote"}
In a style of its own.
:::
```

Comes back as:

```text
> In a style of its own.
```

Written another way: Word's `Quote` style is a quotation, and comes back as one.

### headings/heading-custom-id

Written:

```text
## Results {#my-results}

See [the results](#my-results).
```

Comes back as:

```text
## Results

See [the results](#results).
```

Written another way: the heading takes the id GitHub gives it, and the links to it follow.

### headings/heading-unnumbered

Written:

```text
## Preface {.unnumbered}

Text.
```

Comes back as:

```text
## Preface

Text.
```

Nothing to lose: headings are not numbered here, so `{.unnumbered}` has no effect in the document.

### lists/example-list

Written:

```text
(@) First example.

(@) Second example.
```

Comes back as:

```text
(1) First example.

(2) Second example.
```

Written another way: `(@)` comes back as the number it had.

### tables/table-grid-several-lines

Written:

```text
+-------+-------------+
| A     | B           |
+=======+=============+
| one   | - first     |
|       | - second    |
+-------+-------------+
```

Comes back as:

```text
| A   | B               |
|-----|-----------------|
| one | first<br>second |
```

Told on the way back: “table(s) with a list, a nested table or code in a cell, written as plain lines”.

### text/superscript-subscript

Written:

```text
H~2~O and x^2^.
```

Comes back as:

```text
H₂O and x².
```

Written another way: `H~2~O` comes back as `H₂O`, since GitHub strikes `~2~` through.

### text/line-block

Written:

```text
| Roses are red,
|   violets are blue.
```

Comes back as:

```text
Roses are red,\
  violets are blue.
```

Written another way: the lines of a line block come back as lines ended by `\`.

## Whole documents and diagrams that change

- `documents/medium-report`: `` block 6: {"t":"BulletList","c":[[{"t":"Plain","c":[{"t":"Str","c":"Les"},{"t":"Space"},{"t":"Str","c":"labels"},{"t":"Space"},{"t":"Str","c":"multi-lignes"},{"t… ``; `` block 8: {"t":"DefinitionList","c":[[[{"t":"Str","c":"Parseur"}],[[{"t":"Plain","c":[{"t":"Str","c":"Transforme"},{"t":"Space"},{"t":"Str","c":"le"},{"t":"Space… ``. Told on the way to Word: “HTML tags left out, the document has no place for them (text between tags is kept): <strong>”.
