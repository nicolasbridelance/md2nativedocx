---
title: Opening the online service
lang: en-GB
revision-author: Sam Taylor
revision-date: 2026-12-16
lof: true
lot: true
---

# How a request flows

Each request goes through three steps, shown in @fig:flow. Their {~~ average ~> median ~~} length is in
@tbl:times{++, measured over the last quarter++}.

```{.mermaid #fig:flow caption="How a request flows"}
flowchart LR
  A[Request received] --> B{Complete?}
  B -->|yes| C[Processing]
  B -->|no| D[Remind the customer]
  D --> A
  C --> E[Answer sent]
```

| Step | Length | Owner |
|---|---:|---|
| Check | 1 d | Front desk |
| Processing | 3 d | Case team |
| Answer | 1 d | Front desk |

: Length of each step {#tbl:times}

> [!IMPORTANT] Guaranteed delay
> A complete request is answered within {--seven--}{++five++} working days.

{==The automatic reminder==}{>>To be checked with the legal team before opening.<<} is sent
after two days without an answer from the customer.

# The expected load

@fig:load shows how the requests expected over the year are spread.

```{.mermaid #fig:load caption="Expected requests by channel"}
pie showData
  "Website" : 55
  "Phone" : 25
  "Front desk" : 20
```
