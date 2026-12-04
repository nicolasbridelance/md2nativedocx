# Wardley map: as Mermaid draws it

Checked against Mermaid 12.3 (stage 2 differential). `Database` is bought and has inertia: a diamond with
the inertia bar. Links, pipelines and evolve arrows may name a component declared further down.

```mermaid
wardley-beta
title Software Platform Strategy
size [1100, 800]

evolution Genesis@0.25 -> Custom@0.5 -> Product@0.75 -> Commodity@1.0

anchor Customer [0.90, 0.95]

component "Mobile App" [0.80, 0.85] (build)
component "Web App" [0.75, 0.80] label [-60, 10] (build)
component "API Gateway" [0.70, 0.65] (buy)
component "Auth Service" [0.60, 0.55] (outsource)
component "Database" [0.50, 0.45] (buy) (inertia)
component "Cloud Platform" [0.30, 0.95] (market)

Customer -> "Mobile App"
Customer -> "Web App"
"Mobile App" -> "API Gateway"
"Web App" -> "API Gateway"
"API Gateway" -> "Auth Service"
"API Gateway" -> "Database"
"Database" -> "Cloud Platform"

evolve "API Gateway" 0.85
evolve "Database" 0.75

accelerator "Cloud Native" [0.20, 0.85]
deaccelerator "Legacy Data" [0.45, 0.35]

annotations [0.10, 0.20]
annotation 1,[0.78, 0.82] "User touchpoints"
annotation 2,[0.70, 0.60] "Integration layer"
annotation 3,[0.50, 0.40] "Data persistence"

note "Build mobile-first experience" [0.85, 0.90]
note "Migrate to cloud-native database" [0.60, 0.50]
```

Declared after use: the link, the pipeline and the evolve arrow come first. `Storage` has a pipeline
whose first component is also called `Cache`, like the separate component `Cache`: two nodes. The link
`Service -> Cache` reaches the component, `Service -> Files` the pipeline component.

```mermaid
wardley-beta
title Declared after use
Service -> Storage
Service -> Cache
Service -> Files
evolve Service 0.85
pipeline Storage {
  component "Cache" [0.35]
  component "Files" [0.70]
}
anchor User [0.95, 0.80]
User -> Service
component Service [0.75, 0.60] (buy) (inertia)
component Storage [0.40, 0.50]
component Cache [0.20, 0.75]
```
