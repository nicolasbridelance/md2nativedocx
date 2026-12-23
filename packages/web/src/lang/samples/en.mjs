/**
 * The sample documents "Load an example" draws from (samples.mjs), in English: six colourful documents that
 * together use every Mermaid type the engine draws. Every other language's file holds the same documents, in
 * the same order and with the same diagrams; only the words change. scripts/check-examples.mjs converts each one.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: Launching a mobile app
---

# The life of an idea

${FENCE}mermaid
flowchart LR
  idea([Idea]) --> proto[Prototype]
  proto --> test{Tested?}
  test -- yes --> launch[[Launch]]
  test -- no --> rethink[Rethink]
  launch --> metrics[(Metrics)]
  classDef warm fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef cool fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef green fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idea,launch warm
  class proto,test,rethink cool
  class metrics green
${FENCE}

## The schedule

${FENCE}mermaid
gantt
  title Six weeks to launch
  dateFormat YYYY-MM-DD
  section Design
  Mock-ups         :done, m1, 2026-03-02, 7d
  User testing     :active, m2, after m1, 5d
  section Build
  Development      :crit, d1, after m2, 14d
  Launch           :milestone, l1, after d1, 0d
${FENCE}

## The team's board

${FENCE}mermaid
kanban
  todo[To do]
    t1[Home screen]
    t2[Notifications]
  doing[In progress]
    t3[Payment]@{ assigned: 'Lea' }
  done[Done]
    t4[Sign-in]
${FENCE}

## What the user goes through

${FENCE}mermaid
journey
  title First day with the app
  section Discovery
    Download: 5: Customer
    Create an account: 3: Customer
  section Use
    First order: 4: Customer, Support
    Receive the delivery: 5: Customer
${FENCE}

## Where to put the effort

${FENCE}mermaid
quadrantChart
  title Effort and value of each feature
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  quadrant-1 Plan it
  quadrant-2 Do it now
  quadrant-3 Drop it
  quadrant-4 Discuss it
  Notifications: [0.25, 0.8] color: #16A34A
  Dark mode: [0.3, 0.3] color: #F59E0B
  Payment: [0.75, 0.85] color: #2563EB
  Video chat: [0.85, 0.25] color: #DC2626
${FENCE}

## The code's history

${FENCE}mermaid
gitGraph
  commit id: "Start"
  branch payment
  commit id: "Basket"
  commit id: "Card"
  checkout main
  commit id: "Home"
  merge payment id: "Version 1.0"
${FENCE}
`,

  `---
title: The co-op's year in review
---

# The year in figures

${FENCE}mermaid
pie showData
  title Where the revenue comes from
  "Vegetables" : 42
  "Fruit" : 28
  "Cheese" : 18
  "Bread" : 12
${FENCE}

## Month by month

${FENCE}mermaid
xychart-beta
  title "Monthly sales (k$)"
  x-axis [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Sales" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## What the members say

${FENCE}mermaid
radar-beta
  title Satisfaction (out of 10)
  axis q["Quality"], p["Price"], a["Welcome"], c["Choice"], h["Opening hours"]
  curve n["This year"]{9, 7, 8, 7, 6}
  curve v["Last year"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## Where each dollar goes

${FENCE}mermaid
sankey-beta

Sales,Growers,62
Sales,Wages,21
Sales,Rent,9
Sales,Reserve,8
Growers,Vegetables,30
Growers,Fruit,20
Growers,Cheese,12
${FENCE}

## The share of each aisle

${FENCE}mermaid
treemap-beta
"Grocery"
    "Vegetables": 42
    "Fruit": 28
"Dairy"
    "Cheese": 18
    "Yogurt": 6
"Bakery"
    "Bread": 12
${FENCE}

## The year's highlights

${FENCE}mermaid
timeline
  title A year at the co-op
  section Spring
    March : New strawberry grower
    May : Tenth birthday party
  section Autumn
    September : Bigger bulk aisle
    November : 500 members
${FENCE}
`,

  `---
title: Architecture of an online shop
---

# Overview

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[Hosting]
  service web(internet)[Website]
  service api(server)[API] in cloud
  service db(database)[Database] in cloud
  service files(disk)[Files] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:files
${FENCE}

## The context

${FENCE}mermaid
C4Context
  title The shop and its surroundings
  Person(customer, "Customer", "Buys online")
  System(shop, "Shop", "Catalogue and orders")
  System_Ext(bank, "Bank", "Card payment")
  System_Ext(carrier, "Carrier", "Delivery")
  Rel(customer, shop, "Orders")
  Rel(shop, bank, "Charges")
  Rel(shop, carrier, "Ships")
${FENCE}

## An order, step by step

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as Customer
  participant S as Shop
  participant P as Payment
  C->>S: Check out the basket
  S->>P: Charge the card
  P-->>S: Approved
  Note over S,P: Three attempts at most
  S-->>C: Confirmation
${FENCE}

## The data

${FENCE}mermaid
erDiagram
  CUSTOMER {
    int id PK
    string email
  }
  ORDER {
    int id PK
    date day
  }
  ITEM {
    int id PK
    string name
  }
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ITEM : contains
${FENCE}

## The service's building blocks

${FENCE}mermaid
block-beta
  columns 3
  front["Website"] space api["API"]
  space:3
  cache[("Cache")] space db[("Database")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## The network packet of an order

${FENCE}mermaid
packet-beta
  0-15: "Source port"
  16-31: "Destination port"
  32-63: "Sequence number"
  64-95: "Acknowledgement number"
  96-127: "Data"
${FENCE}
`,

  `---
title: Designing a booking service
---

# The objects

${FENCE}mermaid
classDiagram
  direction LR
  class Booking {
    +Date day
    +int seats
    +confirm() void
  }
  class Customer {
    +String name
    +book() Booking
  }
  class Room {
    +String name
    +int capacity
  }
  Customer "1" --> "*" Booking : makes
  Booking --> Room : uses
${FENCE}

## The life of a booking

${FENCE}mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Confirmed : payment
  Requested --> Cancelled : timed out
  Confirmed --> Finished : day passed
  Confirmed --> Cancelled : cancellation
  Finished --> [*]
  Cancelled --> [*]
${FENCE}

## The requirements

${FENCE}mermaid
requirementDiagram
  requirement live {
    id: 1
    text: Show free seats live.
    risk: medium
    verifymethod: test
  }
  performanceRequirement fast {
    id: 1.1
    text: Answer in under a second.
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> live
  fast - derives -> live
${FENCE}

## A call to the service

${FENCE}mermaid
zenuml
  title Book
  @Actor Customer
  @Database Store
  Service as Booking service
  Customer->Service.book(day) {
    Store.free(day)
    if(seat) {
      Store.save(day)
      return confirmed
    } else {
      return full
    }
  }
${FENCE}

## The shape of a booking code

${FENCE}mermaid
railroad-ebnf-beta
title "Booking code"

code = letter letter "-" digit digit digit ;
letter = "A" | "B" | "C" ;
digit = "0" | "1" | "2" ;
${FENCE}

## The events

${FENCE}mermaid
eventmodeling
tf 01 ui RoomScreen
tf 02 cmd Book ->> 01
tf 03 evt BookingMade ->> 02
tf 04 rmo FreeSeats ->> 03
tf 05 ui ScreenUpdated ->> 04
${FENCE}
`,

  `---
title: Strategy workshop
---

# The workshop's ideas

${FENCE}mermaid
mindmap
  root((Strategy 2027))
    Customers
      Keep them
      New markets
    Product
      Quality
      Fair price
    Team
      Hire
      Train
${FENCE}

## What the team can do

${FENCE}mermaid
venn-beta
  title Skills
  set A ["Design"]
  set B ["Code"]
  set C ["Sales"]
  union A,B
    text ["Product"]
  union B,C
    text ["Demo"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## Why deliveries are late

${FENCE}mermaid
ishikawa-beta
  Late deliveries
  Method
    Batched orders
    No priorities
  Machines
    Van too small
  People
    Short-staffed
  Environment
    Roadworks in town
${FENCE}

## The value chain map

${FENCE}mermaid
wardley-beta
title Delivered basket
anchor Customer [0.95, 0.65]
component Order [0.8, 0.6]
component Website [0.65, 0.75]
component Warehouse [0.5, 0.45]
component Delivery [0.35, 0.7] (buy)
component Power [0.15, 0.9] (outsource)
Customer->Order
Order->Website
Order->Warehouse
Warehouse->Delivery
Website->Power
evolve Warehouse 0.7
${FENCE}

## Sorting the topics

${FENCE}mermaid
cynefin-beta
  title Our topics
  complex
    "New market"
  complicated
    "Logistics"
  clear
    "Invoicing"
  chaotic
    "Website outage"
${FENCE}

## The workshop's folders

${FENCE}mermaid
treeView-beta
  "Workshop/"
    "Notes/"
      day-1.md
      day-2.md
    "Decisions/"
      roadmap.md
    photos/
${FENCE}
`,

  `---
title: A team and its agents
---

# Who does what

${FENCE}mermaid
swimlane-beta TB
  subgraph Customer[Customer]
    request[Request]
    gets([Gets the answer])
  end
  subgraph Support[Support]
    triage{Urgent?}
    reply[Replies]
  end
  subgraph Tech[Engineering]
    fix[Fixes]
  end
  request --> triage
  triage -- yes --> fix
  triage -- no --> reply
  fix --> reply
  reply --> gets
  style request fill:#FBCFE8,stroke:#BE185D
  style triage fill:#FDE68A,stroke:#B45309
  style fix fill:#BFDBFE,stroke:#1D4ED8
  style gets fill:#BBF7D0,stroke:#15803D
${FENCE}

## The agents that help

${FENCE}mermaid
agentflow-beta TB
  ticket["Ticket received"]@{ shape: input }
  flow triage["Triage agent"]
    read["Read the ticket"]@{ shape: task }
    faq["search_faq"]@{ shape: tool }
    read --> faq
  end
  flow writer["Reply agent"]
    write["Write the reply"]@{ shape: task }
    ok["Correct?"]@{ shape: decision }
    write --> ok
  end
  send["Send"]@{ shape: action }
  ticket --> triage
  triage --> writer
  ok --> send
${FENCE}

## The use cases

${FENCE}mermaid
usecase-beta
direction LR
actor Customer
actor Agent
systemBoundary Helpdesk
  Ask("Ask a question")
  Track("Track a ticket")
end
Customer --> Ask
Customer --> Track
Agent --> Track
${FENCE}

## A typical week

${FENCE}mermaid
flowchart TB
  subgraph monday [Monday]
    plan[Plan]
  end
  subgraph week [Tuesday to Thursday]
    handle[Handle the tickets] --> review[Review the replies]
  end
  subgraph friday [Friday]
    wrap[Wrap-up]
  end
  plan --> handle
  review --> wrap
  classDef pink fill:#FBCFE8,stroke:#BE185D
  classDef blue fill:#BFDBFE,stroke:#1D4ED8
  classDef green fill:#BBF7D0,stroke:#15803D
  class plan pink
  class handle,review blue
  class wrap green
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'A random one',
  minutes: 'Meeting minutes',
  procedure: 'Procedure',
  orgchart: 'Organisation chart',
  quality: 'Quality improvement',
  launch: 'Product launch',
  review: 'Annual report',
  architecture: 'Software architecture',
  design: 'Service design',
  workshop: 'Strategy workshop',
  support: 'Team workflow',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: Opening the customer portal
---

## Decision of 8 June

The committee chose a gradual launch. The ten pilot branches open their access on 15 June. The general roll-out will depend on their feedback.

${FENCE}mermaid
flowchart LR
  a["Preparation"] --> b["Pilot"] --> c["Review"] --> d["Opening"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## Actions agreed

| Who | Action | Due |
|---|---|---|
| Lina | Send the invitations | 12 June |
| Samir | Collect the incidents | 18 June |
| Zoe | Present the review | 19 June |
`,
  procedure: `---
title: Pending orders
---

## How to resume

If an order stays pending for more than ten minutes, look up its identifier in the payment log before trying again.

${FENCE}mermaid
flowchart TD
  a["Find the order"] --> b{"Payment received?"}
  b -- "Yes" --> c["Confirm the order"]
  b -- "No" --> d["Contact the customer"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## Closing check

Record the payment reference or the contact date in the ticket. Close the ticket once the customer confirms.
`,
  orgchart: `---
title: The support department
---

## Who reports to whom

Three teams answer the customers, each with its own lead.

${FENCE}mermaid
flowchart TD
  n0["Head of support"]
  n1["First line"]
  n2["Technical"]
  n3["Billing"]
  n4["Phone"]
  n5["Chat"]
  n6["Incidents"]
  n7["Integrations"]
  n8["Invoices"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## Contacts

For an emergency outside office hours, call the technical lead.
`,
  quality: `---
title: Cutting response times
---

The support team aims at a first answer within four hours. Last week, 36 requests out of 50 met that goal.

## Why answers are late

${FENCE}mermaid
ishikawa-beta
  Late answers
  People
    Absences
    Night backlog
  Method
    No priority rule
    Manual sorting
  Tools
    Slow search
    Two inboxes
${FENCE}

## This week’s trial

Each morning, one person handles the requests received overnight. On Friday, the team keeps this rota if at least 45 requests out of 50 got an answer within four hours.
`,
};
