# Labels in narrow flowchart shapes

Lot 0.16.0, point 6 (2026-12-01). Labels seen cut in Word on 2026-11-30: the lightning bolt (`com-link`) and
the braces (`brace`, `brace-r`, `braces`), even with a short label; a sentence in Chinese, without spaces, in
a circle; the `delay` shape.

## Lightning bolt and braces, short and longer labels

```mermaid
flowchart LR
    A@{ shape: com-link, label: "Link" } --> B@{ shape: com-link, label: "Radio uplink to ground station" }
    C@{ shape: brace, label: "Note" } --> D@{ shape: brace, label: "A comment that runs a little" }
    E@{ shape: brace-r, label: "Right" } --> F@{ shape: braces, label: "Both braces around a comment" }
```

## Chinese sentence without spaces, in round shapes

```mermaid
flowchart LR
    A(("用户提交订单后系统自动校验库存")) --> B(("库存不足"))
    C@{ shape: circle, label: "等待供应商确认发货时间" } --> D@{ shape: dbl-circ, label: "订单完成并归档" }
```

## Delay shape

A merge, so that the diagram is drawn as shapes, not as SmartArt.

```mermaid
flowchart LR
    A@{ shape: delay, label: "Wait" } --> B@{ shape: delay, label: "Wait for the payment provider to confirm" }
    B --> C@{ shape: delay, label: "等待支付服务商确认付款结果" }
    B --> D@{ shape: delay, label: "Timeout" }
    C --> D
```
