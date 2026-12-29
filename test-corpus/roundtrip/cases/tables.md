<!-- case: table -->
| Name | Role |
|---|---|
| Ada | Author |
| Alan | Reader |

<!-- case: table-alignment -->
| Left | Centre | Right |
|:---|:---:|---:|
| a | b | 1 |
| c | d | 20 |

<!-- case: table-header-formatted -->
| **Bold** *slanted* | Plain |
|---|---|
| a | b |

<!-- case: table-left-empty-header -->
|  | Right |
|:---|---:|
| **a** | 1 |
| b | 20 |

<!-- case: table-formatting -->
| Item | Note |
|---|---|
| **bold** | `code` |
| *italic* | [link](https://example.org) |

<!-- case: table-empty-cells -->
| A | B | C |
|---|---|---|
| 1 |  | 3 |
|  | 2 |  |

<!-- case: table-pipe-in-cell -->
| Expression | Meaning |
|---|---|
| a \| b | or |

<!-- case: table-single-column -->
| Only |
|---|
| one |
| two |

<!-- case: table-long-cells -->
| Topic | Explanation |
|---|---|
| Storage | The documents stay on the computer of the person who converts them, and nothing is ever sent to a server of any kind. |
| Format | The file is a Word document like any other, which can be opened, changed and sent back by people who have never heard of Markdown. |

<!-- case: table-caption -->
| A | B |
|---|---|
| 1 | 2 |

: The results.

<!-- case: table-caption-formatted -->
Before.

| A | B |
|---|---|
| 1 | 2 |

: The *results* of [2026](https://example.org).

| C | D |
|---|---|
| 3 | 4 |

: Others.

After.

<!-- case: table-caption-in-list -->
1. An item:

    | A | B |
    |---|---|
    | 1 | 2 |

    : The results.

2. Another.

<!-- case: table-without-header -->
|   |   |
|---|---|
| a | b |
| c | d |

<!-- case: table-line-break-in-cell -->
| A | B |
|---|---|
| one<br>two | 2 |

<!-- case: table-grid-several-lines -->
+-------+-------------+
| A     | B           |
+=======+=============+
| one   | - first     |
|       | - second    |
+-------+-------------+

<!-- case: two-tables -->
| A | B |
|---|---|
| 1 | 2 |

Between.

| C | D |
|---|---|
| 3 | 4 |

<!-- case: aligned-with-empty-cells -->
|     | Left | Right |
|:---:|:-----|------:|
| x   |      | 1     |
|     | a    |       |

<!-- case: bold-line-break-and-equation -->
| Name | Value |
|------|-------|
| **First<br>second** | $x^2$ |
