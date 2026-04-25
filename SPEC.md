# Local Agent Authority Audit (Local AAA) — MVP

## What it does

Observes AI agent permissions in real-time and detects toxic permission combinations before they cascade.

## Core Features

1. **Authority Graph** — maps agent → identity fragments (OAuth tokens, API keys, role grants) in real-time
2. **Toxic Combo Detection** — rule engine that flags dangerous permission combos (e.g., read-all + write-external + no-rate-limit)
3. **Active Guardrail** — blocks or warns when a toxic combo is triggered (demo: log + alert only)

## MVP Scope

- Demo/prototype only — in-memory graph, hardcoded rules
- No production persistence, no rearchitecture
- Ships as a runnable Node.js script

## Stack

- Node.js (ESM)
- No external dependencies (skeleton only)

## TODO

- [ ] Authority graph in memory
- [ ] Toxic combo rule engine
- [ ] Guardrail trigger (log + alert)
- [ ] Simple API endpoint to inspect graph