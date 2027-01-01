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

<!-- edit: sequence-texts-changed -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Alice
  participant B
  A->>B: Hello
  loop every day
    B->>A: check
  end
  B--xA: no
  Note over A,B: first note
  A->>B: Hello
```
<!-- do: ["shape-text", "4: message", "Hello", "Goodbye"] -->
<!-- do: ["shape-text", "1: block", "every day", "weekly"] -->
<!-- do: ["shape-text", "1: note", "first", "other"] -->
<!-- do: ["shape-text", "A: participant", "Alice", "Zoé"] -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Zoé
  participant B
  A->>B: Hello
  loop weekly
    B->>A: check
  end
  B--xA: no
  Note over A,B: other note
  A->>B: Goodbye
```

<!-- edit: sequence-message-deleted -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Alice
  participant B
  A->>B: Hello
  loop every day
    B->>A: check
  end
  B--xA: no
  Note over A,B: first note
  A->>B: Hello
```
<!-- do: ["shape-delete", "3: message", "3: message arrow"] -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Alice
  participant B
  A->>B: Hello
  loop every day
    B->>A: check
  end
  Note over A,B: first note
  A->>B: Hello
```

<!-- edit: class-texts-changed -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : has
  Order --> Line : counts
  note for Order "Read me"
```
<!-- do: ["shape-text", "1: relation label", "has", "holds"] -->
<!-- do: ["shape-text", "Order: attributes", "int", "uuid"] -->
<!-- do: ["shape-text", "1: note", "me", "this"] -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: uuid
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : holds
  Order --> Line : counts
  note for Order "Read this"
```

<!-- edit: class-member-added -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : has
  Order --> Line : counts
  note for Order "Read me"
```
<!-- do: ["shape-line-after", "Order: attributes", "+id: int", "+date: Date"] -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
    +date: Date
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : has
  Order --> Line : counts
  note for Order "Read me"
```

<!-- edit: class-relation-deleted -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : has
  Order --> Line : counts
  note for Order "Read me"
```
<!-- do: ["shape-delete", "2: relation", "2: relation label"] -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
    +total() Money
  }
  class Line
  Order "1" *-- "many" Line : has
  note for Order "Read me"
```

<!-- edit: state-texts-changed -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  state "Long name" as L
  Idle --> L : start
  L --> Idle : stop
  note right of Idle : short
```
<!-- do: ["shape-text", "L: state", "Long", "Short"] -->
<!-- do: ["shape-text", "2: transition label", "start", "begin"] -->
<!-- do: ["shape-text", "1: note", "short", "brief"] -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  state "Short name" as L
  Idle --> L : begin
  L --> Idle : stop
  note right of Idle : brief
```

<!-- edit: state-box-added -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  Idle --> Busy : go
  note right of Idle : short
```
<!-- do: ["box-add", "Busy", "On hold"] -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  Idle --> Busy : go
  note right of Idle : short
  state "On hold" as on_hold
```

<!-- edit: class-box-added -->
```mermaid
classDiagram
  %% kept
  class Order
  Order --> Line : has
```
<!-- do: ["box-add", "Order", "Invoice"] -->
```mermaid
classDiagram
  %% kept
  class Order
  Order --> Line : has
  class invoice["Invoice"]
```

<!-- edit: er-box-added -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
```
<!-- do: ["box-add", "CUSTOMER", "Invoice"] -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  invoice["Invoice"]
```

<!-- edit: plantuml-state-box-added -->
```plantuml
@startuml
[*] --> Idle
Idle --> Busy : go
note right of Idle : short
@enduml
```
<!-- do: ["box-add", "Busy", "On hold"] -->
```plantuml
@startuml
[*] --> Idle
Idle --> Busy : go
note right of Idle : short
state "On hold" as on_hold
@enduml
```

<!-- edit: state-transition-deleted -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  state "Long name" as L
  Idle --> L : start
  L --> Idle : stop
  note right of Idle : short
```
<!-- do: ["shape-delete", "3: transition", "3: transition label"] -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  state "Long name" as L
  Idle --> L : start
  note right of Idle : short
```

<!-- edit: er-texts-changed -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER ||--o{ ORDER : cancels
  CUSTOMER {
    string id PK
    string name
  }
```
<!-- do: ["shape-text", "1: relation label", "places", "sends"] -->
<!-- do: ["shape-text", "CUSTOMER: attributes", "PK string", "PK uuid"] -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : sends
  CUSTOMER ||--o{ ORDER : cancels
  CUSTOMER {
    uuid id PK
    string name
  }
```

<!-- edit: er-attribute-added -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER ||--o{ ORDER : cancels
  CUSTOMER {
    string id PK
    string name
  }
```
<!-- do: ["shape-line-after", "CUSTOMER: attributes", "string name", "date born"] -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER ||--o{ ORDER : cancels
  CUSTOMER {
    string id PK
    string name
    date born
  }
```

<!-- edit: er-relation-deleted -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER ||--o{ ORDER : cancels
  CUSTOMER {
    string id PK
    string name
  }
```
<!-- do: ["shape-delete", "2: relation", "2: relation label"] -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER {
    string id PK
    string name
  }
```

<!-- edit: arrow-attached-to-nothing -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| D[Wait]
  D --> B
```
<!-- do: ["arrow-add", "Go"] -->
```mermaid
flowchart LR
  %% kept
  A[Start] --> B{Ready?}
  B -->|yes| C[Go]
  B -->|no| D[Wait]
  D --> B
```
<!-- said: attached to nothing in Word -->

<!-- edit: picture-added -->
First paragraph.

Last paragraph.
<!-- do: ["picture-after", "First", "packages/word-addin/assets/icons/ribbon/addin-24.png", "A logo"] -->
First paragraph.

![A logo](pictures/image-1.png)

Last paragraph.

<!-- edit: table-cells-merged -->
| Name | Price |
|------|-------|
| One  | 1     |
| Two  | 2     |
<!-- do: ["cells-merge", "One", "Two"] -->
| Name       | Price |
|------------|-------|
| One<br>Two | 1     |
|            | 2     |
<!-- said: 1 table with merged cells, written with each cell apart -->

<!-- edit: merged-table-word-added -->
+-------+-------+
| Name  | Price |
+=======+=======+
| One   | 1     |
|       +-------+
|       | 2     |
+-------+-------+
<!-- do: ["type-after", "One", " more"] -->
| Name     | Price |
|----------|-------|
| One more | 1     |
|          | 2     |
<!-- said: 1 table with merged cells, written with each cell apart -->

<!-- edit: plantuml-sequence-texts-changed -->
```plantuml
' kept
actor "The client" as C
participant Shop
C -> Shop : hello
alt paid
  Shop -[#red]> C : hello
else late
  Shop --> C : sorry
end
== Later ==
note right of Shop : short
```
<!-- do: ["shape-text", "2: message", "hello", "goodbye"] -->
<!-- do: ["shape-text", "1.1: block", "late", "too late"] -->
<!-- do: ["shape-text", "2: note", "short", "brief"] -->
<!-- do: ["shape-text", "C: participant", "client", "buyer"] -->
<!-- do: ["shape-text", "Shop: participant", "Shop", "Store"] -->
```plantuml
' kept
actor "The buyer" as C
participant "Store" as Shop
C -> Shop : hello
alt paid
  Shop -[#red]> C : goodbye
else too late
  Shop --> C : sorry
end
== Later ==
note right of Shop : brief
```

<!-- edit: plantuml-sequence-message-deleted -->
```plantuml
' kept
actor "The client" as C
participant Shop
C -> Shop : hello
alt paid
  Shop -[#red]> C : hello
else late
  Shop --> C : sorry
end
== Later ==
note right of Shop : short
```
<!-- do: ["shape-delete", "3: message", "3: message arrow"] -->
```plantuml
' kept
actor "The client" as C
participant Shop
C -> Shop : hello
alt paid
  Shop -[#red]> C : hello
else late
end
== Later ==
note right of Shop : short
```

<!-- edit: plantuml-class-changed -->
```plantuml
' kept
class Order {
  +id : int
  {static} +count : int
}
class Line
Order "1" *-- "many" Line : has >
Order --> Line : counts
```
<!-- do: ["shape-text", "1: relation label", "has", "holds"] -->
<!-- do: ["shape-text", "1: relation end", "many", "all"] -->
<!-- do: ["shape-line-after", "Order: attributes", "+id : int", "+date : Date"] -->
<!-- do: ["shape-text", "Line: class", "Line", "Row"] -->
```plantuml
' kept
class Order {
  +id : int
  +date : Date
  {static} +count : int
}
class "Row" as Line
Order "1" *-- "all" Line : holds >
Order --> Line : counts
```

<!-- edit: plantuml-state-changed -->
```plantuml
[*] --> Idle
Idle --> Busy : start
Busy : works
Busy --> Idle
Busy --> [*]
note right of Idle
  line one
  line two
end note
```
<!-- do: ["shape-text", "2: transition label", "start", "begin"] -->
<!-- do: ["shape-text", "Busy: description", "works", "sleeps"] -->
<!-- do: ["shape-text", "1: note", "two", "2"] -->
<!-- do: ["shape-delete", "3: transition"] -->
```plantuml
[*] --> Idle
Idle --> Busy : begin
Busy : sleeps
Busy --> [*]
note right of Idle
  line one
  line 2
end note
```

<!-- edit: plantuml-entity-changed -->
```plantuml
entity "The user" as U {
  * id : number <<generated>>
  --
  name : text
}
entity Card
U ||--o{ Card : holds
```
<!-- do: ["shape-text", "U: attributes", "number", "uuid"] -->
<!-- do: ["shape-text", "U: entity", "user", "client"] -->
<!-- do: ["shape-text", "1: relation label", "holds", "owns"] -->
```plantuml
entity "The client" as U {
  * id : uuid <<generated>>
  --
  name : text
}
entity Card
U ||--o{ Card : owns
```

<!-- edit: sequence-message-drawn -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Ann
  participant B as Bob
  A->>B: one
  alt yes
    B-->>A: two
  end
```
<!-- do: ["arrow-draw", "one", 153.8, 120, 48.8, 120] -->
```mermaid
sequenceDiagram
  %% kept
  participant A as Ann
  participant B as Bob
  A->>B: one
  alt yes
    B-->>A: two
    B->>A:
  end
```

<!-- edit: plantuml-sequence-message-drawn -->
```plantuml
' kept
participant "Ann" as A
participant "Bob" as B
participant "Cy" as C
A -> B : one
B --> A : two
```
<!-- do: ["arrow-draw", "one", 48.8, 86, 258.8, 86, "ask Cy"] -->
```plantuml
' kept
participant "Ann" as A
participant "Bob" as B
participant "Cy" as C
A -> B : one
A -> C : ask Cy
B --> A : two
```

<!-- edit: sequence-participant-drawn -->
```mermaid
sequenceDiagram
  A->>B: one
  B-->>A: two
  Note right of B: a note
```
<!-- do: ["box-draw", "one", "Bank", 205, 8, 50, 24] -->
<!-- do: ["arrow-draw", "one", 153.8, 86, 230, 86, "pay"] -->
```mermaid
sequenceDiagram
  A->>B: one
  participant bank as Bank
  B->>bank: pay
  B-->>A: two
  Note right of B: a note
```

<!-- edit: class-box-deleted -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
  }
  class Line
  Line : +qty
  Order --> Line : has
  Line --> Product
```
<!-- do: ["shape-delete", "Line: class", "Line: attributes", "Line title", "Line", "1: relation", "1: relation label", "2: relation"] -->
```mermaid
classDiagram
  %% kept
  class Order {
    +id: int
  }
  class Product
```

<!-- edit: state-box-deleted -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  Idle --> Busy : go
  Busy --> Done
  Busy : Working
  note right of Idle : short
```
<!-- do: ["shape-delete", "Busy: state", "Working", "2: transition", "2: transition label", "3: transition"] -->
```mermaid
stateDiagram-v2
  %% kept
  [*] --> Idle
  state Done
  note right of Idle : short
```

<!-- edit: er-box-deleted -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--o{ ORDER : places
  ORDER {
    string id
  }
  CUSTOMER ||--|| CARD : pays
```
<!-- do: ["shape-delete", "ORDER: entity", "ORDER: attributes", "ORDER title", "ORDER", "1: relation", "1: relation label"] -->
```mermaid
erDiagram
  %% kept
  CUSTOMER ||--|| CARD : pays
```

<!-- edit: plantuml-class-box-deleted -->
```plantuml
@startuml
class Order {
  +id : int
}
class Line
Order --> Line : has
@enduml
```
<!-- do: ["shape-delete", "Order: class", "Order: attributes", "Order title", "Order", "1: relation", "1: relation label"] -->
```plantuml
@startuml
class Line
@enduml
```
