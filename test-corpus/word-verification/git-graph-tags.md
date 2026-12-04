# gitGraph: tags and cherry-picks

Cherry-pick of a merge: no id label, Mermaid's tag `cherry-pick:MERGE|parent:B` instead.

```mermaid
gitGraph
    commit id: "ZERO"
    branch develop
    branch release
    commit id:"A"
    checkout main
    commit id:"ONE"
    checkout develop
    commit id:"B"
    checkout main
    merge develop id:"MERGE"
    commit id:"TWO"
    checkout release
    cherry-pick id:"MERGE" parent:"B"
    commit id:"THREE"
    checkout develop
    commit id:"C"
```

Several tags on one commit, left to right: stacked above it.

```mermaid
gitGraph
    commit id: "init" tag: "v1.0" tag: "stable" tag: "R & D <beta>"
    branch hotfix
    commit id: "fix"
    checkout main
    cherry-pick id: "fix" tag: "picked"
    commit id: "next"
```

Top to bottom: side by side, to the left of the commit.

```mermaid
gitGraph TB:
    commit id: "init" tag: "v1.0" tag: "stable"
    branch hotfix
    commit id: "fix"
    checkout main
    cherry-pick id: "fix"
    commit id: "next" tag: "v1.1"
```

Bottom to top (a branch, so it stays in shapes: a main-branch-only history becomes a SmartArt).

```mermaid
gitGraph BT:
    commit id: "init" tag: "v1.0" tag: "a longer second tag"
    branch dev
    commit id: "work"
    checkout main
    merge dev tag: "m"
```
