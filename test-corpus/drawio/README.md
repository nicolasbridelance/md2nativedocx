# draw.io fixtures

Inputs of `npm run test:drawio` (ADR 0020) besides the flowcharts, class, state, ER and sequence diagrams of `test-corpus/visual/fixtures/`: the
other languages of the flowchart family and the cases the visual corpus does not hold (shapes it leaves out,
containers with links across them, a folded subgraph, hostile labels). Each file is converted by the real CLI
and opened in real draw.io; see `scripts/test-drawio.mjs` for what is checked.
