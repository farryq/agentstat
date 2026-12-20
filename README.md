# agentstat

[![npm version](https://img.shields.io/npm/v/@farryq/agentstat)](https://www.npmjs.com/package/@farryq/agentstat)
[![CI](https://github.com/farryq/agentstat/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/agentstat/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency AI Agent repository inventory & readiness scorecard. In 1 second, summarize every AI Agent artifact in a repo — context/rule files (`CLAUDE.md`, `AGENTS.md`, `.cursorrules`, `.cursor/rules/*.mdc`), `SKILL.md` skills, MCP configs & server count, A2A `agent.json` cards, prompt templates, eval JSONL row counts, and estimated agent-context tokens.

## Install

```bash
npx @farryq/agentstat .
# or globally
npm install -g @farryq/agentstat
```

## Usage

```bash
# Inspect current repository
agentstat .

# Export Markdown scorecard or enforce minimum score in CI
agentstat . --format markdown
agentstat . --min-score 60 --ci
```

## GitHub Action

```yaml
- uses: farryq/agentstat@v0.2.0
  with:
    dir: .
    min-score: "60"
```

## Related Tools

- [`@farryq/agentguard`](https://github.com/farryq/agentguard) — 1-command AI Agent repo security auditor & CI gatekeeper
- [`@farryq/ctxbudget`](https://github.com/farryq/ctxbudget) — AI context-file token budget gate
- [`@farryq/tokenmap`](https://github.com/farryq/tokenmap) — Repository token footprint heatmap
- [`@farryq/agentlock`](https://github.com/farryq/agentlock) — AI Agent integrity lockfile CLI

## License

MIT © farryq
