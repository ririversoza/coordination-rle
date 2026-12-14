// Deterministic statistical utilities for clustered multi-trial benchmark evaluation.
//
// Because multiple trials on the same task share identical world structure, traps, and
// difficulty, treating episodes as independent Bernoulli trials understates uncertainty.
// We therefore compute:
//   1. Non-parametric cluster bootstrap (10,000 resamples over independent tasks) for
//      episode pass rates.
//   2. Exact Wilson score 95% intervals for task-level binary `pass^k` rates (where each
//      task is genuinely one independent Bernoulli trial).
//   3. Paired task-cluster bootstrap (10,000 resamples over matched task pairs) for
//      head-to-head model differences (Δ pass rate, 95% CI, two-sided bootstrap p-value).

export interface ConfidenceInterval {
  low: number;
  high: number;
}

export interface PairedBootstrapResult {
  diff: number;
  ci95Low: number;
  ci95High: number;
  pTwoSided: number;
  matchedTasks: number;
  resamples: number;
}

/** Deterministic Mulberry32 PRNG so bootstrap intervals are 100% reproducible. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
  return sorted[idx]!;
}

/**
 * Exact Wilson score 95% confidence interval for independent binary outcomes
 * (used for task-level `pass^2`, where each task contributes one independent Bernoulli outcome).
 */
export function wilsonCi95(successes: number, total: number): ConfidenceInterval {
  if (total <= 0) return { low: 0, high: 0 };
  const p = successes / total;
  const z = 1.959963984540054;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / denom;
  return {
    low: Math.max(0, center - half),
    high: Math.min(1, center + half),
  };
}

/**
 * Task-clustered non-parametric bootstrap 95% CI for episode pass rates.
 * Each element of `taskTrials` is the array of binary trial outcomes (0 or 1) for one task.
 * Whole tasks are resampled with replacement to preserve within-task correlation across trials.
 */
export function clusterBootstrapCi95(
  taskTrials: readonly (readonly number[])[],
  resamples = 10_000,
  seed = 20261214,
): ConfidenceInterval {
  const k = taskTrials.length;
  if (k === 0) return { low: 0, high: 0 };

  // Compute per-task pass counts and trial counts once for fast inner loop.
  const taskPassed = taskTrials.map((t) => t.reduce((a, b) => a + b, 0));
  const taskTotal = taskTrials.map((t) => t.length);
  const rand = mulberry32(seed);
  const means = new Array<number>(resamples);

  for (let b = 0; b < resamples; b += 1) {
    let passedSum = 0;
    let totalSum = 0;
    for (let i = 0; i < k; i += 1) {
      const pick = Math.floor(rand() * k);
      passedSum += taskPassed[pick]!;
      totalSum += taskTotal[pick]!;
    }
    means[b] = totalSum > 0 ? passedSum / totalSum : 0;
  }

  means.sort((a, b) => a - b);
  return {
    low: quantile(means, 0.025),
    high: quantile(means, 0.975),
  };
}

/**
 * Paired task-cluster bootstrap for comparing Model A minus Model B on the exact same
 * matched tasks. Resamples matched task pairs together to account for task difficulty
 * covariance and repeated trials within each task.
 */
export function pairedTaskBootstrapDiff(
  taskTrialsA: readonly (readonly number[])[],
  taskTrialsB: readonly (readonly number[])[],
  resamples = 10_000,
  seed = 20261214,
): PairedBootstrapResult {
  const k = Math.min(taskTrialsA.length, taskTrialsB.length);
  if (k === 0) {
    return { diff: 0, ci95Low: 0, ci95High: 0, pTwoSided: 1, matchedTasks: 0, resamples };
  }

  const passedA = taskTrialsA.slice(0, k).map((t) => t.reduce((a, b) => a + b, 0));
  const totalA = taskTrialsA.slice(0, k).map((t) => t.length);
  const passedB = taskTrialsB.slice(0, k).map((t) => t.reduce((a, b) => a + b, 0));
  const totalB = taskTrialsB.slice(0, k).map((t) => t.length);

  const obsA = passedA.reduce((a, b) => a + b, 0) / Math.max(1, totalA.reduce((a, b) => a + b, 0));
  const obsB = passedB.reduce((a, b) => a + b, 0) / Math.max(1, totalB.reduce((a, b) => a + b, 0));
  const obsDiff = obsA - obsB;

  const rand = mulberry32(seed);
  const diffs = new Array<number>(resamples);
  let leZero = 0;
  let geZero = 0;

  for (let b = 0; b < resamples; b += 1) {
    let pA = 0;
    let nA = 0;
    let pB = 0;
    let nB = 0;
    for (let i = 0; i < k; i += 1) {
      const pick = Math.floor(rand() * k);
      pA += passedA[pick]!;
      nA += totalA[pick]!;
      pB += passedB[pick]!;
      nB += totalB[pick]!;
    }
    const d = (nA > 0 ? pA / nA : 0) - (nB > 0 ? pB / nB : 0);
    diffs[b] = d;
    if (d <= 0) leZero += 1;
    if (d >= 0) geZero += 1;
  }

  diffs.sort((a, b) => a - b);
  const pTwoSided = Math.min(1, (2 * Math.min(leZero, geZero)) / resamples);
  return {
    diff: obsDiff,
    ci95Low: quantile(diffs, 0.025),
    ci95High: quantile(diffs, 0.975),
    pTwoSided,
    matchedTasks: k,
    resamples,
  };
}
