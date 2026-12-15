# Coordination RLE — Multi-Party Executive Coordination Benchmark

**Riri Versoza, Magic Labs Research** · Frozen Grader `v1.0.0` (tag `grader-v1.0.0`) · MIT License ([LICENSE](./LICENSE)) · Live portal: [coordination-rle.vercel.app](https://coordination-rle.vercel.app) · Correction ledger: [CHANGELOG.md](./CHANGELOG.md) · Execution provenance: [public/run-provenance.json](./public/run-provenance.json)

An open, deterministically graded benchmark and reinforcement learning environment evaluating whether AI agents can coordinate an executive's week across email, calendars, vendor payments, approvals, and back-office trackers over multiple simulated working days.

## Independent Verification (`npm run rescore`)

Clone this repository to audit the complete TypeScript world engine (`src/lib/rle/coordination/engine.ts`), deterministic grader (`score()`), released task definitions (`src/data/public-generated-tasks.json`, `src/lib/rle/coordination/adversarial-tasks.ts`), and all **352 published episode replays** (`public/replays/*.json`):

```bash
pnpm install   # or: npm install
pnpm rescore   # or: npm run rescore
```

`npm run rescore` runs three independent checks with zero external API calls:
1. **Gold-action self-verification** across all 24 Released 5-Track + 10 Released Adversarial tasks (every gold script replays through `step()` and must score `1.0`).
2. **End-to-end deterministic trace replay** of every tool call across all **352/352 published episodes** (144 five-track + 96 prospective client-only crossover isolating `claude-sonnet-5-5` vs. `gpt-6.1-sol` under frozen `grader-v1.0.0` + 72 OpenAI `gpt-4.1` client crossover + 40 adversarial) starting from `initialEnv(task)` through `step()` and `score()`, asserting exact match against every published verdict in `src/data/reference-runs.json`.
3. **Lossless RL export audit** verifying all exported tool calls carry exact structured arguments (zero placeholder `{"tab": ...}` payloads).

## Benchmark Splits

| Split | Tasks | Status |
|---|---:|---|
| Public Core | 22 | Public (`src/lib/rle/coordination/tasks.ts`) |
| Released 5-Track | 24 (6 × 4 templates) | Evaluated blind Dec 14, 2026, then released (`src/data/public-generated-tasks.json`) |
| Released Adversarial | 10 | Evaluated blind Dec 14, 2026, then released (`src/lib/rle/coordination/adversarial-tasks.ts`) |
| Private Holdout | 88 | Strictly offline (unpublished) |

## Application Routes

- **Technical Guide (`/`)** — Full specification of the 15–16 tool action space, correspondent state machine, 5-track mapping, deterministic reward invariants, statistical methodology (task-clustered bootstrap, Wilson score `pass^2`, Holm-Bonferroni exact paired sign-flip permutation), and `npm run rescore` reproducibility guide.
- **Results & Replays (`/results`)** — Matched 3-model 5-track leaderboard (144 episodes) + 12-task prospective client-only crossover isolating Anthropic `claude-sonnet-5-5` vs. OpenAI `gpt-6.1-sol` clients under frozen `grader-v1.0.0` (96 episodes) + 12-task OpenAI `gpt-4.1` crossover (72 episodes) + 2-model adversarial suite (40 episodes) + side-by-side comparison across all 34 shared tasks + interactive animated desktop replays.
- **Task Bank (`/tasks`)** — Searchable explorer of all 56 inspectable tasks (22 Core + 24 Released 5-Track + 10 Released Adversarial).
- **Run Your Model (`/benchmark`)** — BYOK runner supporting Anthropic, OpenAI, OpenRouter, Together, Fireworks, and local vLLM/Ollama servers via a stateless HTTPS proxy (`/api/byok/*`, keys held in browser memory only and never logged or stored).
- **RL Training (`/training`)** — Lossless ChatML `.jsonl` dataset export (`GET /api/export/rl?format=sft|rl|dpo`) and SFT / DPO / GRPO post-training recipe.

## Local Development & Tests

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm rescore
pnpm build
pnpm dev   # http://localhost:3100
```
