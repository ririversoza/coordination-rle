# Coordination RLE — Standalone Research Portal & BYOK Benchmark

A completely standalone Next.js web application for the **Multi-Party Coordination RLE** benchmark:

- **Technical Guide (`/`)** — Third-party researcher specification of the 15–16 tool action space, correspondent state machine, 5-track 2-hop calendar domino cascade, deterministic grading gates, and Magic-grounded zero-PII benchmark design.
- **Results & Animated Replays (`/results`)** — Verified frontier model leaderboard, per-archetype heatmap, and an interactive animated virtual-desktop episode replay (Inbox, Multi-Calendar, Budget Sheets, Payments, Client Chat & Approvals, Correspondents Threads, and Multi-Day Transitions) with deterministic verdict inspection.
- **Public Task Bank (`/tasks`)** — Searchable explorer of all 22 Core Coordination tasks + 12 public 5-track Magic-grounded tasks (with 60 held-out tasks retained offline against contamination).
- **BYOK Live Benchmark Runner (`/benchmark`)** — Bring Your Own API Key runner supporting **Anthropic** (with ephemeral prompt caching), **OpenAI**, **OpenRouter**, **Together AI**, **Fireworks AI**, and **Custom / Local vLLM / Ollama** endpoints via a zero-storage stateless SSE streaming proxy, with direct JSON & RL JSONL exports.
- **RL Training & Dataset Export (`/training`)** — Post-training playbook (rejection-sampled SFT, ordering-focused DPO/KTO, and online GRPO/RLOO over the deterministic verifier) plus one-click `.jsonl` exports (`GET /api/export/rl?format=sft|rl|dpo`) from recorded benchmark trajectories.

## Local Development

```bash
pnpm install
pnpm dev
# Opens on http://localhost:3100
```

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Deployment

Deploy this directory directly as an independent Next.js app (Vercel, Railway, Fly.io, or Docker) on its own domain. No database, authentication provider, or server-side LLM API keys are required.
