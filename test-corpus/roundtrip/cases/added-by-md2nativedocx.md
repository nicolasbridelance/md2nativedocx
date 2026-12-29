<!-- case: callout-note -->
> [!NOTE]
> Worth knowing.

<!-- case: callout-all-github -->
> [!TIP]
> A tip.

> [!IMPORTANT]
> Important.

> [!WARNING]
> A warning.

> [!CAUTION]
> A caution.

<!-- case: callout-paragraphs-and-list -->
> [!NOTE]
> First paragraph, **bold**.
>
> - one
> - two

<!-- case: callout-obsidian-title -->
> [!info] My title
> The text.

<!-- case: callout-quarto -->
::: callout-tip
The text.
:::

<!-- case: critic-insertion -->
A sentence with {++an added++} word.

<!-- case: critic-deletion -->
A sentence with {--a removed--} word.

<!-- case: critic-substitution -->
A sentence with {~~an old~>a new~~} word.

<!-- case: critic-comment -->
A sentence{>>to check<<} with a comment.

<!-- case: critic-highlight-comment -->
A {==commented passage==}{>>to check<<} here.

<!-- case: figure-diagram-caption -->
```mermaid
flowchart LR
  A[Start] --> B[End]
```

: The process {#fig:process}

See @fig:process.

<!-- case: figure-diagram-caption-formatted -->
```mermaid
flowchart LR
  A[Start] --> B[End]
```

: The *whole* **process** {#fig:process}

See @fig:process.

<!-- case: table-caption-numbered -->
| A | B |
|---|---|
| 1 | 2 |

: The results {#tbl:results}

See @tbl:results.

<!-- case: diagram-flowchart -->
```mermaid
flowchart LR
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| A
```

<!-- case: diagram-between-paragraphs -->
Before.

```mermaid
sequenceDiagram
  Alice->>Bob: Hello
  Bob-->>Alice: Hi
```

After.

<!-- case: diagram-plantuml -->
```plantuml
@startuml
Alice -> Bob : Hello
@enduml
```

<!-- case: diagram-in-list -->
1. The process:

    ```mermaid
    flowchart LR
      A --> B
    ```

2. Next.

<!-- case: citation -->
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
