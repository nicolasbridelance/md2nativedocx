# md2nativedocx skill

A skill that teaches an AI coding agent to write Word documents with md2nativedocx: Markdown in, a
`.docx` (or `.odt`, `.pptx`, `.drawio`) out, Mermaid and PlantUML diagrams as editable shapes, SmartArt and charts.
The agent converts the whole document in one step, then fixes the diagrams the warnings point at.
The skill itself is [`skills/md2nativedocx/SKILL.md`](skills/md2nativedocx/SKILL.md).

The skill carries the command line it runs (`skills/md2nativedocx/cli/`, built from
[`packages/cli`](../packages/cli)): it downloads nothing. The machine needs **Node.js 18+** and **Pandoc 3.1.3+**. When the [MCP server](../packages/mcp) is installed, the agent calls it instead.

## Try it

- "Write a two-page release procedure as a Word document, with a flowchart of the approval steps."
- "Convert `docs/architecture.md` to .docx with a table of contents, and tell me which diagrams need fixing."
- "Turn the Mermaid diagrams of `design.md` into PowerPoint slides I can edit."

## What it reads, writes and sends

It reads the files you point the agent at and writes the document next to them, with a small `.log` of the warnings. It has
no account, no telemetry and no server. The one possible network access is Pandoc's: a picture the Markdown names by a web
address is fetched to be put in the document, unless `--sandbox` is given.
[Privacy](https://md2nativedocx.com/privacy/) · [Support](https://md2nativedocx.com/support/)

## Install

Claude or ChatGPT in the browser: download
[`md2nativedocx-skill.zip`](https://github.com/nicolasbridelance/md2nativedocx/releases/latest/download/md2nativedocx-skill.zip)
and add it as it is, from *Plugins*. Claude needs code execution allowed; ChatGPT offers it on some plans only.

Claude Code, as a plugin (`.claude-plugin/marketplace.json` at the repository's root lists it):

```text
/plugin install md2nativedocx --marketplace nicolasbridelance/md2nativedocx
```

On a Claude Code older than 2.1.275, in two steps: `/plugin marketplace add nicolasbridelance/md2nativedocx`,
then `/plugin install md2nativedocx@md2nativedocx`.

Codex, as a plugin (it reads the same marketplace file; tried with Codex 0.180.0):

```sh
codex plugin marketplace add nicolasbridelance/md2nativedocx
codex plugin add md2nativedocx@md2nativedocx
```

Cursor, GitHub Copilot, Gemini CLI and the other agents the [`skills`](https://www.npmjs.com/package/skills)
command knows:

```sh
npx skills add nicolasbridelance/md2nativedocx
```

Or copy `skills/md2nativedocx/` into the agent's skills folder (`~/.claude/skills/` for Claude Code).

## Building

`npm run build && npm run build:plugin` at the repository's root puts the CLI into the skill's folder and gives the
plugin's two manifests (`.claude-plugin/plugin.json`, and `plugin.json` for ChatGPT and Codex) the CLI's version. The result is committed, since agents install from the repository: do it in the commit
that changes the CLI's version (CI fails otherwise). Third-party notices: `skills/md2nativedocx/cli/licenses/`.

## Checks

`SKILL.md` names the diagram types with `-beta` (`radar-beta`): every version of Mermaid and of the published CLI
reads that spelling. `claude plugin validate .` (marketplace) and `claude plugin validate ./plugin` pass; `npx skills add <clone>
--list` finds the skill. Keep the options and exit codes in `SKILL.md` in step with
[`packages/cli/README.md`](../packages/cli/README.md).

CC0-1.0, like the rest of the repository.
