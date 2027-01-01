<!-- case: bullets -->
- one
- two
- three

<!-- case: bullets-star -->
* one
* two

<!-- case: numbers -->
1. one
2. two
3. three

<!-- case: numbers-start -->
4. four
5. five

<!-- case: letters -->
a. first
b. second

<!-- case: numbers-parenthesis -->
1) one
2) two

<!-- case: nested-bullets -->
- fruit
    - apple
    - pear
- bread

<!-- case: nested-three-levels -->
- a
    - b
        - c
        - d
    - e

<!-- case: nested-mixed -->
1. first
    - detail
    - other detail
2. second

<!-- case: loose-list -->
- First item.

- Second item.

<!-- case: item-with-paragraphs -->
1. First item.

    Its second paragraph.

2. Second item.

<!-- case: item-with-code -->
1. Install:

    ```bash
    npm install
    ```

2. Run.

<!-- case: item-with-quote -->
- An item:

    > a quotation

- Another.

<!-- case: item-with-table -->
- An item:

    | A | B |
    |---|---|
    | 1 | 2 |

- Another.

<!-- case: tasks -->
- [ ] to do
- [x] done

<!-- case: tasks-with-paragraphs -->
- [ ] to do

  its second paragraph

- [x] done

  another one

- [ ] last

  - [x] nested

<!-- case: two-lists -->
- a
- b

Between.

- c
- d

<!-- case: numbered-lists-restart -->
1. a
2. b

Between.

1. c
2. d

<!-- case: numbered-list-continues -->
1. a
2. b

Between.

3. c
4. d

<!-- case: letters-roman-parentheses -->
A) first
B) second

Between.

iv. fourth
v. fifth

Between.

(1) one
(2) two

<!-- case: letters-nested -->
1. first
    a. detail
    b. other detail
        i. finer
        ii. finer still
2. second

<!-- case: loose-numbers -->
1. First item.

2. Second item, **bold**.

3. *Third* item.

<!-- case: loose-holding-tight -->
- First item.
    - tight
    - still tight

- Second item.

<!-- case: tight-holding-loose -->
- [ ] to do
- [x] done

Between.

a. First.

b. Second.

<!-- case: nested-item-with-callout -->
1. First.

    - Deeper:

        > [!WARNING] Mind this
        > A paragraph.
        >
        > - a list
        > - in it

    - Next.

2. Second.

<!-- case: definition-list-formatted -->
A **bold** term

:   Its *definition*.

<!-- case: definition-list -->
Term

:   Its definition.

Other term

:   Another definition.

<!-- case: example-list -->
(@) First example.

(@) Second example.

<!-- case: list-with-formatting -->
- **Bold**: text
- `code`: text
- [link](https://example.org)

<!-- case: item-with-diagram -->
1. The process:

    ```mermaid
    flowchart LR
      A --> B
    ```

    What it means.

2. Next.

<!-- case: item-with-callout -->
1. Before you start:

    > [!WARNING]
    > Save your work.
    >
    > - twice

2. Go.

<!-- case: nested-item-with-table -->
- Outer:
    - Inner:

        | A | B |
        |---|---|
        | 1 | 2 |

    - Next inner.

    | C | D |
    |---|---|
    | 3 | 4 |

- Next outer.

<!-- case: item-with-everything -->
1. All of it:

    ```mermaid
    flowchart LR
      A --> B
    ```

    ```mermaid
    flowchart LR
      C --> D
    ```

    | A | B |
    |---|---|
    | 1 | 2 |

    ```bash
    npm install
    ```

    > A quotation.
    >
    > - with a list

2. Next.

<!-- case: item-starting-with-table -->
- | A | B |
  |---|---|
  | 1 | 2 |

- Next.

<!-- case: numbered-item-starting-with-diagram -->
1. ```mermaid
   flowchart LR
     A --> B
   ```

2. Next.

<!-- case: definition-of-two-paragraphs -->
Term

:   Its definition.

    More of it.
