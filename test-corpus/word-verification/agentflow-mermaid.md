# agentflow: as Mermaid draws it

Checked against Mermaid 12.3 (stage 2 differential). Shapes: input is a parallelogram, task a rounded
rectangle, tool a subroutine, decision a diamond, refdoc a document, action a hexagon; a connector and a node
without a shape are rounded rectangles. An arrow to or from a flow ends on the flow's frame.

```mermaid
agentflow-beta TB
  brief["Release brief"]@{ shape: input }
  flow writer["Drafting Agent"]
    draft["Draft the notes"]@{ shape: task }
    lookup["changelog_search"]@{ shape: tool }
    guide["Tone of voice"]@{ shape: refdoc }
    draft --> lookup
    draft -.- guide
  end
  flow reviewer["Review Agent"]
    check["Check the claims"]@{ shape: task }
    ok["Accurate?"]@{ shape: decision }
    check --> ok
  end
  publish["Publish"]@{ shape: action }
  brief --> writer
  writer --> reviewer
  ok --> publish
```

A flow with `view: "collapsed"` is one box (its title, then a mark); the arrows to its nodes end on it.

```mermaid
agentflow-beta TB
  flow intake["Intake"]
    receive["Receive request"]@{ shape: input }
  end

  flow processing["Processing"]
    validate["Validate"]@{ shape: task }
    enrich["Enrich"]@{ shape: task }
    validate --> enrich
  end
  processing@{ view: "collapsed" }

  flow output["Output"]
    publish["Publish"]@{ shape: action }
  end

  receive --> validate
  enrich --> publish
```

`city` is declared in Coffee Team but linked inside Researcher: it belongs to Researcher, as in Mermaid. A
connector is a rounded rectangle; a failure arrow (`--x`) ends in a cross.

```mermaid
agentflow-beta TB
  connector llm["LLM API"]
  flow coffee_team["Coffee Team"]
    city["city"]@{ shape: input, value: "Stockholm" }

    flow researcher["Researcher"]
      research["research_location"]@{ shape: tool }
      write["write_copy"]@{ shape: tool }
      city --> research --> write
    end

    flow designer["Designer"]
      render["generate_html"]@{ shape: tool }
      brand["Nordic Brand Guide"]@{ shape: refdoc }
      render -.- brand
    end

    researcher --> designer
  end
  write --x llm
```
