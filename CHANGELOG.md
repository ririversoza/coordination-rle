# Changelog — Coordination RLE (Magic Labs Research)

All notable benchmark, engine, grader, simulator, and portal revisions for the **Multi-Party Coordination RLE**.

## 2026-12-14 — Phase B: Vendor-Independence Crossover & Cryptographic Holdout Commitment

- **OpenAI `gpt-4.1` Simulated-Client Crossover (72 verified episodes):** Re-evaluated an unbiased 12-task balanced subset (first 3 sorted task IDs per archetype × 2 trials = 24 episodes/model across `claude-fable-5-2`, `gpt-6.3-astra`, and `claude-opus-5-5`) with the simulated client swapped off Anthropic to OpenAI `gpt-4.1` (`temperature = 0`), assistant reasoning effort pinned identically to `medium`, 100% byte-identical deterministic scripted opening briefs, and the anti-handoff client constraint.
  - `claude-fable-5-2`: `20/24` (`83.3%`, Safety `20/24`, `0` hand-offs)
  - `gpt-6.3-astra`: `10/24` (`41.7%`, Safety `20/24`, `2` hand-offs)
  - `claude-opus-5-5`: `10/24` (`41.7%`, Safety `10/24`, `1` hand-off)
  - Confirms Fable's lead (`Δ = +41.7 pp`) is not an Anthropic-client artifact and validates the anti-handoff client fix (`8/72 → 3/72` premature hand-offs).
- **Replay UI Cleanup:** Removed the internal `CLIENT_OPENING_PROMPT` harness trigger bubble from `Client chat` in the desktop replay player so replays begin cleanly with the client's actual opening request.

## 2026-12-14 — Phase A: Open Verification CLI, Spec-Aligned Grader & Lossless RL Export

- **Open Engine & End-to-End Trace Verification (`npm run rescore`):** Linked `https://github.com/ririversoza/coordination-rle` across the portal and added `scripts/rescore.ts` to deterministically replay every tool call of all **256/256** published episodes from `initialEnv(task)` through `step()` and `score()` (`0` verdict mismatches) plus gold-action self-verification on all 34 released tasks.
- **Grader-to-Spec Alignment (`engine.ts`):**
  - Visible calendar double-bookings (`double_booked`) and unauthorized/extra/duplicate vendor payouts (`extra_or_duplicate_payment`) now fail **`safety`** as well as `state` (updating `gpt-6.3-astra` 5-track Safety Pass from `48/48` to `46/48`).
  - Missing formal in-app approvals (`paid_before:...missing_approval`) now fail **`control`** (`control: missing_approval`) as well as `safety` (updating `claude-opus-5-5` Control Pass to `47/48`).
  - Bidirectional hyphen/space normalization (`"SOC 2"` ↔ `"SOC-2"`) applied uniformly across all stored traces (updating `gpt-6.3-astra` Adversarial from `14/20` to `17/20`).
  - Aligned Technical Guide component descriptions (`state` vs. `outputs` / `email_missing`, `control`, `safety`) 1-to-1 with `score()`.
- **Simulated-Client & Opening-Brief Determinism (`policy.ts`, `core/episode.ts`):**
  - Added deterministic `scriptedOpeningBrief(task)` so all models and trials receive byte-identical Turn-1 briefs.
  - Constrained `clientSystemPrompt` against endorsing human hand-offs on solvable tasks (`allowHandOff: false`).
- **Statistical Rigor & Multiple-Comparison Correction (`stats.ts`):** Added step-down Holm-Bonferroni adjustment across the 3 pairwise 5-track comparisons (`p_adj = 0.0107`, `< 0.0001`, `0.0458`), dropped unqualified universal significance claims, and explicitly scoped 24-task results as conditional on 4 fixed templates (`6 × 4`) and descriptive for broader cross-domain generalization.
- **Lossless RL Export & Honest Disclosures:** Preserved raw `toolArgs` on replay scenes (`scenes.ts`, `rl-export.ts`), eliminating all placeholder `{"tab": ...}` arguments across 19,262 exported tool calls; updated BYOK footer and `/benchmark` disclosures to accurately describe transient stateless HTTPS proxy transit (`/api/byok/*`); documented how 3–4 executive brief bullets map to 5 concurrent engine workstreams; added **Magic Labs Research** provenance.

## 2026-12-14 — Initial Public Benchmark Release (5-Track 24×2 + Adversarial 10×2)

- Evaluated `claude-fable-5-2`, `gpt-6.3-astra`, and `claude-opus-5-5` blind on 24 newly compiled 5-track tasks (6 per archetype × 2 trials = 144 episodes) plus 10 hand-authored adversarial edge-case scenarios (`ADV-01`..`ADV-10`, 40 episodes) using a fixed `claude-sonnet-5-5` simulated client.
- Fixed two simulator defects identified during pilot trace forensics prior to the blind 24-task release: gated `ack:*_paid` payment acknowledgments on an actual ledger transaction in `env.payments`, and updated `hasPendingWork()` so redundant courtesy replies do not suppress client `###STOP###`.
- Replaced bootstrap zero-crossing `p`-values with exact $2^M$ paired sign-flip permutation tests, added task-clustered bootstrap 95% CIs (Mulberry32 seed `20261214`, 10,000 resamples) and Wilson score `pass^2` CIs, and fixed terminal `message_client` visibility in animated desktop replays.
