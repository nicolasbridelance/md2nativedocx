# block: shapes, block arrows, links, titles

Every shape Mermaid reads from a delimiter pair, in the order of its syntax page: rectangle, round, stadium,
subroutine, cylinder, circle, double circle, flag, diamond, hexagon, parallelogram, mirrored parallelogram,
trapezoid, inverted trapezoid.

```mermaid
block
  columns 4
  a["Rectangle"] b("Round") c(["Stadium"]) d[["Subroutine"]]
  e[("Cylinder")] f(("Circle")) g((("Double"))) h>"Flag"]
  i{"Diamond"} j{{"Hexagon"}} k[/"Lean right"/] l[\"Lean left"\]
  m[/"Trapezoid"\] n[\"Inverted"/]
```

Block arrows, one per set of directions. The first row holds the two turned ones (right/up/down and
left/up/down): their frame before turning sticks out of the top of the drawing, which Word must not clip.

```mermaid
block
  columns 5
  r1<["R U D"]>(right, y) r2<["L U D"]>(left, y) r3<["Right"]>(right) r4<["Left"]>(left) r5<["Up"]>(up)
  r6<["Down"]>(down) r7<["X"]>(x) r8<["Y"]>(y) r9<["All"]>(x, y) r10<["R L U"]>(x, up)
  r11<["R L D"]>(x, down) r12<["L U"]>(left, up) r13<["R U"]>(right, up) r14<["L D"]>(left, down) r15<["R D"]>(right, down)
```

Links: thick, cross end, circle end, both ends, dotted with a label on two lines.

```mermaid
block
  columns 3
  a b c
  space space space
  d e f
  a ==> b
  b --x c
  a --o d
  d <--> e
  e -. "two<br/>lines" .-> f
```

Group titles above their blocks; labels on several lines, in bold and italic.

```mermaid
block
  columns 2
  block:g["<b>Front end</b>"]:2
    columns 2
    ui["Web<br/>client"] api["<i>API</i><br/>gateway<br/>v2"]
  end
  block:h("Storage")
    db[("Main DB")]
  end
  cache["A &lt;b&gt; stays text"]
  api --> db
```
