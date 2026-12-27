# Markdown → Word → Markdown: what comes back

Written by `npm run test:roundtrip -- --write`; do not edit. What the columns mean: [README.md](README.md).

| Group | Same text | Same document, written another way | Changed |
|---|---:|---:|---:|
| added-by-md2nativedocx | 7 | 6 | 4 |
| code-math | 2 | 6 | 6 |
| document | 1 | 2 | 8 |
| headings | 5 | 1 | 2 |
| links-notes-pictures | 9 | 3 | 0 |
| lists | 4 | 11 | 6 |
| tables | 0 | 9 | 3 |
| text | 17 | 10 | 7 |
| documents | 0 | 0 | 3 |
| site | 20 | 18 | 4 |
| mermaid | 0 | 120 | 2 |
| plantuml | 0 | 9 | 0 |

## In the scope

Each of these comes back as the same document, and CI fails if one no longer does.

- **added-by-md2nativedocx**: callout-note, callout-all-github, callout-paragraphs-and-list, critic-insertion, critic-deletion, critic-substitution, critic-comment, critic-highlight-comment, figure-diagram-caption, table-caption-numbered, diagram-flowchart, diagram-between-paragraphs, diagram-plantuml
- **code-math**: code-block, code-block-indented, math-inline, math-display, math-fraction-sum, math-matrix, math-greek, math-fence
- **document**: title-block, title-block-several-authors, title-with-colon
- **headings**: levels-1-to-6, heading-with-formatting, heading-underlined-syntax, same-heading-twice, heading-with-accents, internal-link
- **links-notes-pictures**: link, link-bare, link-email, link-title, link-formatted, link-reference, link-relative, footnote, footnote-named, footnote-inline, footnotes-several, footnote-paragraphs
- **lists**: bullets, bullets-star, numbers, numbers-start, numbers-parenthesis, nested-bullets, nested-three-levels, nested-mixed, item-with-paragraphs, item-with-quote, tasks, two-lists, numbered-lists-restart, numbered-list-continues, list-with-formatting
- **tables**: table, table-alignment, table-formatting, table-empty-cells, table-pipe-in-cell, table-single-column, table-long-cells, table-without-header, two-tables
- **text**: paragraphs, wrapped-paragraph, bold, italic, bold-italic, bold-holding-italic, underscore-emphasis, strikethrough, inline-code, inline-code-special, highlight, hard-break-backslash, hard-break-spaces, special-characters, escaped-characters, snake-case-and-numbers, dashes-and-ellipsis, typed-dashes, non-breaking-space, french, chinese, arabic, russian, horizontal-rule, block-quote, block-quote-paragraphs, line-starting-like-a-list

## Outside the scope

What each of the others becomes today.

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

### added-by-md2nativedocx/diagram-in-list

Written:

````text
1. The process:

    ```mermaid
    flowchart LR
      A --> B
    ```

2. Next.
````

Comes back as:

````text
1.  The process:

```mermaid
flowchart LR
  A --> B
```

1.  Next.
````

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

### code-math/code-block-language

Written:

````text
```python
def f(x):
    # a comment
    return x * 2
```
````

Comes back as:

```text
    def f(x):
        # a comment
        return x * 2
```

### code-math/code-block-empty-lines

Written:

````text
```js
const a = 1;

const b = 2;
```
````

Comes back as:

```text
    const a = 1;

    const b = 2;
```

### code-math/code-block-unknown-language

Written:

````text
```mylang
do something
```
````

Comes back as:

```text
    do something
```

### code-math/code-block-with-fence

Written:

`````text
````markdown
```js
x
```
````
`````

Comes back as:

````text
    ```js
    x
    ```
````

### code-math/code-block-special-characters

Written:

````text
```html
<p class="a">A & B</p>
```
````

Comes back as:

```text
    <p class="a">A & B</p>
```

### code-math/code-block-tabs

Written:

````text
```make
all:
	echo done
```
````

Comes back as:

```text
    all:
        echo done
```

### document/title-block-subtitle-abstract

Written:

```text
---
title: The report
subtitle: A subtitle
abstract: What it says.
---

Text.
```

Comes back as:

```text
---
subtitle: A subtitle
title: The report
---

Abstract

What it says.

Text.
```

### document/language

Written:

```text
---
title: Le rapport
lang: fr-FR
---

Texte.
```

Comes back as:

```text
---
title: Le rapport
---

Texte.
```

### document/header-and-footer

Written:

```text
---
title: The report
headertext: Confidential
footertext: Draft
---

Text.
```

Comes back as:

```text
---
title: The report
---

Text.
```

### document/list-of-figures

Written:

```text
---
lof: true
lot: true
---

Text.
```

Comes back as:

```text
---
lof: true
---

Text.
```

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

### document/html-inline

Written:

```text
A <kbd>key</kbd> to press.
```

Comes back as:

```text
A key to press.
```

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

After.
```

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

### lists/letters

Written:

```text
a. first
b. second
```

Comes back as:

```text
1.  first
2.  second
```

### lists/loose-list

Written:

```text
- First item.

- Second item.
```

Comes back as:

```text
- First item.
- Second item.
```

### lists/item-with-code

Written:

````text
1. Install:

    ```bash
    npm install
    ```

2. Run.
````

Comes back as:

```text
1.  Install:

        npm install

2.  Run.
```

### lists/item-with-table

Written:

```text
- An item:

    | A | B |
    |---|---|
    | 1 | 2 |

- Another.
```

Comes back as:

```text
- An item:

| A   | B   |
|-----|-----|
| 1   | 2   |

- Another.
```

### lists/definition-list

Written:

```text
Term

:   Its definition.

Other term

:   Another definition.
```

Comes back as:

```text
Term  
Its definition.

Other term  
Another definition.
```

### lists/example-list

Written:

```text
(@) First example.

(@) Second example.
```

Comes back as:

```text
1)  First example.
2)  Second example.
```

### tables/table-caption

Written:

```text
| A | B |
|---|---|
| 1 | 2 |

: The results.
```

Comes back as:

```text
| A   | B   |
|-----|-----|
| 1   | 2   |

The results.
```

### tables/table-line-break-in-cell

Written:

```text
| A | B |
|---|---|
| one<br>two | 2 |
```

Comes back as:

```text
| A        | B   |
|----------|-----|
| one; two | 2   |
```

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
| A   | B             |
|-----|---------------|
| one | first; second |
```

### text/superscript-subscript

Written:

```text
H~2~O and x^2^.
```

Comes back as:

```text
H₂O and x².
```

### text/underline

Written:

```text
An [underlined]{.underline} word.
```

Comes back as:

```text
An *underlined* word.
```

### text/small-caps

Written:

```text
A word in [small caps]{.smallcaps}.
```

Comes back as:

```text
A word in SMALL CAPS.
```

### text/emoji

Written:

```text
Done ✅, warning ⚠️, family 👨‍👩‍👧.
```

Comes back as:

```text
Done ✅️, warning ⚠️, family 👨‍👩‍👧.
```

### text/block-quote-nested

Written:

```text
> Outside.
>
> > Inside.
```

Comes back as:

```text
> Outside.
>
> Inside.
```

### text/block-quote-with-list

Written:

```text
> A list:
>
> - one
> - two
```

Comes back as:

```text
> A list:

- one
- two
```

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

## Whole documents and diagrams that change

- `documents/large-report`: `` block 14: {"t":"CodeBlock","c":[["",["python"],[]],"def check_shape_count(docx_path, expected_min=300):\n # Compte les wps:wsp — chaque forme doit rester indivi… ``; `` block 16: {"t":"CodeBlock","c":[["",["powershell"],[]],"$word = New-Object -ComObject Word.Application\n$doc = $word.Documents.Open(\"large-report.docx\")\nWrit… ``
- `documents/medium-report`: `` blocks from 6: {"t":"BulletList","c":[[{"t":"Plain","c":[{"t":"Str","c":"Les"},{"t":"Space"},{"t":"Str","c":"labels"},{"t":"Space"},{"t":"Str","c":"multi-lignes… ``
- `documents/mixed-content`: `` block 17: {"t":"CodeBlock","c":[["",["python"],[]],"def process(message, attempts=0):\n if attempts >= MAX_RETRIES:\n # ne plus retenter indéfiniment\n return d… ``
- `site/markdown-to-word-ar`: `` meta dir: {"t":"MetaInlines","c":[{"t":"Str","c":"rtl"}]} → undefined… ``
- `site/plantuml-to-word-ar`: `` meta dir: {"t":"MetaInlines","c":[{"t":"Str","c":"rtl"}]} → undefined… ``
- `site/markdown-to-libreoffice-ar`: `` meta dir: {"t":"MetaInlines","c":[{"t":"Str","c":"rtl"}]} → undefined… ``
- `site/markdown-to-pdf-ar`: `` meta dir: {"t":"MetaInlines","c":[{"t":"Str","c":"rtl"}]} → undefined… ``
- `mermaid/wardley-1`: `` block 2: {"t":"CodeBlock","c":[["",["mermaid"],[]],"wardley-beta\ntitle Your Map Title\nsize [1100, 600]"]} → {"t":"Para","c":[{"t":"Emph","c":[{"t":"Str","c":"… ``
- `mermaid/wardley-4`: `` block 3: {"t":"CodeBlock","c":[["",["mermaid"],[]],"wardley-beta\ntitle Custom Size\nsize [800, 1000]"]} → {"t":"Para","c":[{"t":"Emph","c":[{"t":"Str","c":"A"}… ``
