# Local Agent Authority Audit (Local AAA)

Real-time authority graph and toxic permission combo detection for AI agents.

**Status:** MVP / Prototype — not for production use.

## What it does

- Maps agent identity fragments (OAuth tokens, API keys, role grants) into a live authority graph
- Detects toxic permission combinations before they cascade
- Acts as an active guardrail (demo: log + alert) rather than a passive dashboard

## Quick Start

```bash
node index.js
```

API runs on `http://localhost:3000`.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/agents` | List all registered agents |
| `GET` | `/agents/:id` | Inspect agent and run guardrail |
| `POST` | `/agents` | Register agent `{ agentId, name, permissions[] }` |

## Example

```bash
# Inspect demo-toxic agent (should trigger guardrail)
curl http://localhost:3000/agents/demo-toxic

# Register a new agent
curl -X POST http://localhost:3000/agents \
  -H "Content-Type: application/json" \
  -d '{"agentId":"my-agent","name":"My Agent","permissions":["read:all","write:external"]}'
```

## MVP Scope

- In-memory graph (no persistence)
- Hardcoded toxic combo rules
- No external dependencies
- Ships as a runnable Node.js script

## Stack

- Node.js (ESM)

## License

MIT