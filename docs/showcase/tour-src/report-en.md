---
title: Order handling review
author: Operations team
lang: en
---

## What we measured

Each order goes through the steps in @fig:flow. We followed {--forty--}{++sixty++} orders for a month;
@tbl:times gives the median time of each step.{>>Same sample as last year?<<}

```{.mermaid #fig:flow caption="The path of an order"}
flowchart LR
  stock{In stock?} -->|Yes| pick[Pick]
  pick --> pack[Pack]
  pack --> ship[Ship]
  ship --> done([Delivered])
  stock -->|No| buy[Order parts]
  buy --> done
  classDef test fill:#F59E0B,stroke:#B45309,color:#1F2937
  classDef step fill:#E0E7FF,stroke:#4F46E5,color:#1E1B4B
  classDef move fill:#DB2777,stroke:#9D174D,color:#FFFFFF
  classDef edge fill:#4F46E5,stroke:#3730A3,color:#FFFFFF
  class stock test
  class pick,pack,ship step
  class buy move
  class done edge
  linkStyle default stroke:#4338CA,stroke-width:2px
```

Shipping is by far the longest step.

| Step  | Median time | Owner     |
|:------|------------:|:----------|
| Pick  |        2 h  | Warehouse |
| Pack  |        1 h  | Warehouse |
| Ship  |       26 h  | Carrier   |

: Time per step {#tbl:times}

## What it costs

The average cost per order spreads the fixed costs $F$ over $n$ orders:[^1]

$$ C = \frac{F}{n} + \sum_{k=1}^{3} t_k \, w_k $$

> [!TIP] Where to start
> Shipping takes most of the time: {++change the carrier's pick-up hour++} first.

[^1]: $t_k$ is the time of step $k$ and $w_k$ its hourly rate.
