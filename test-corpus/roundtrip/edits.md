<!-- edit: word-in-paragraph -->
The first sentence. The last one.
<!-- do: ["type-after", "first", " and best"] -->
The first and best sentence. The last one.

<!-- edit: word-in-bold-heading -->
# The **main point** here

Text.
<!-- do: ["type-after", "The main", " and only"] -->
# The **main and only point** here

Text.

<!-- edit: bold-given -->
One word matters here.
<!-- do: ["bold", "matters"] -->
One word **matters** here.

<!-- edit: words-deleted -->
Keep this, not that, thank you.

- one
- two
<!-- do: ["delete", ", not that"] -->
Keep this, thank you.

- one
- two

<!-- edit: paragraph-added -->
First paragraph.

Last paragraph.
<!-- do: ["enter-after", "First", "Second paragraph."] -->
First paragraph.

Second paragraph.

Last paragraph.

<!-- edit: paragraph-after-heading -->
# Title

Text.
<!-- do: ["enter-after", "Title", "New text."] -->
# Title

New text.

Text.

<!-- edit: bullet-added -->
Before.

- one
- two

After.
<!-- do: ["enter-after", "one", "one and a half"] -->
Before.

- one
- one and a half
- two

After.

<!-- edit: numbered-item-added -->
1. one
2. two
<!-- do: ["enter-after", "two", "three"] -->
1. one
2. two
3. three

<!-- edit: task-added -->
- [ ] to do
- [x] done
<!-- do: ["type-after", "to do", " today"] -->
- [ ] to do today
- [x] done

<!-- edit: table-row-added -->
| Name | Price |
|:-----|------:|
| One  |     1 |
| Two  |     2 |

After.
<!-- do: ["row-after", "Two", "Three", "3"] -->
| Name  | Price |
|:------|------:|
| One   |     1 |
| Two   |     2 |
| Three |     3 |

After.

<!-- edit: table-column-added -->
| Name | Price |
|------|-------|
| One  | 1     |
| Two  | 2     |
<!-- do: ["column-after", "Price", "Note", "a", "b"] -->
| Name | Price | Note |
|------|-------|------|
| One  | 1     | a    |
| Two  | 2     | b    |

<!-- edit: table-row-deleted -->
| Name | Price |
|------|-------|
| One  | 1     |
| Two  | 2     |
<!-- do: ["row-delete", "One"] -->
| Name | Price |
|------|-------|
| Two  | 2     |

<!-- edit: code-line-added -->
```js
const a = 1;
const c = 3;
```
<!-- do: ["type-after", "const a = 1;", " // one"] -->
```js
const a = 1; // one
const c = 3;
```

<!-- edit: link-text-changed -->
See [the guide](docs/guide.md) first.
<!-- do: ["type-after", "the guide", " here"] -->
See [the guide here](docs/guide.md) first.

<!-- edit: callout-word-added -->
> [!NOTE]
> Read this.
<!-- do: ["type-after", "Read this", " twice"] -->
> [!NOTE]
> Read this twice.

<!-- edit: box-text-changed -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| D[Wait]
  D --> B
```
<!-- do: ["box-text", "Go", "Go now"] -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go now]
  B -->|no| D[Wait]
  D --> B
```

<!-- edit: box-added -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| D[Wait]
  D --> B
```
<!-- do: ["box-add", "Go", "Extra"] -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| D[Wait]
  D --> B
  extra["Extra"]
```

<!-- edit: smartart-text-changed -->
```mermaid
flowchart LR
  %% kept
  A[Plan] --> B[Build] --> C[Ship]
```
<!-- do: ["smartart-text", "Build", "Build it"] -->
```mermaid
flowchart LR
  %% kept
  A[Plan] --> B[Build it] --> C[Ship]
```
