// Deterministic statistical utilities for clustered multi-trial benchmark evaluation.
//
// Because multiple trials on the same task share identical world structure, traps, and
// difficulty, treating episodes as independent Bernoulli trials understates uncertainty.
// We therefore compute:
//   1. Non-parametric task-clustered bootstrap (10,000 resamples, Mulberry32 seed 20261214,
//      2.5th–97.5th percentile) for episode pass-rate 95% CIs.
//   2. Wilson score 95% intervals for task-level binary `pass^k` rates (where each task is
//      one independent Bernoulli outcome).
//   3. Paired task-cluster bootstrap (10,000 resamples) for head-to-head Δ 95% CIs, paired
//      with an EXACT paired sign-flip permutation test (full 2^M enumeration for M <= 20
//      non-zero task pairs) for two-sided null-hypothesis p-values.

export const BOOTSTRAP_SEED = 20261214;
export const BOOTSTRAP_RESAMPLES = 10_000;
export const BOOTSTRAP_CONVENTION =
  'Task-clustered bootstrap (10,000 resamples, Mulberry32 seed 20261214, 2.5th–97.5th percentile)';

export interface ConfidenceInterval {
  low: number;
  high: number;
}

export interface PairedComparisonStats {
  diff: number;
  ci95Low: number;
  ci95High: number;
  /** Exact two-sided paired sign-flip permutation p-value (full 2^M enumeration for M <= 20). */
  pTwoSided: number;
  pMethod: string;
  matchedTasks: number;
  nonZeroPairs: number;
  resamples: number;
  bootstrapSeed: number;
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
 * Wilson score 95% confidence interval for independent binary outcomes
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
  resamples = BOOTSTRAP_RESAMPLES,
  seed = BOOTSTRAP_SEED,
): ConfidenceInterval {
  const k = taskTrials.length;
  if (k === 0) return { low: 0, high: 0 };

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
 * Exact two-sided paired sign-flip permutation test over per-task differences d_i = mean_A(i) - mean_B(i).
 * Under the null hypothesis of exchangeability between Model A and Model B within each matched task,
 * all 2^K sign assignments are equally likely. Flipping zero differences does not change the test
 * statistic, so enumerating all 2^M sign assignments over the M non-zero pairs yields the exact
 * two-sided p-value identical to full 2^K enumeration (for M <= 20; deterministic Monte Carlo above 20).
 */
export function exactPairedSignFlipPValue(
  taskDiffs: readonly number[],
  fallbackSeed = BOOTSTRAP_SEED,
): { pTwoSided: number; nonZeroPairs: number; method: string } {
  const eps = 1e-12;
  const nonZero = taskDiffs.filter((d) => Math.abs(d) > eps);
  const m = nonZero.length;
  if (m === 0) {
    return {
      pTwoSided: 1,
      nonZeroPairs: 0,
      method: 'Exact paired sign-flip permutation (0 non-zero task pairs)',
    };
  }

  const obsAbsSum = Math.abs(nonZero.reduce((a, b) => a + b, 0));

  if (m <= 20) {
    const total = 1 << m;
    let extreme = 0;
    for (let mask = 0; mask < total; mask += 1) {
      let sum = 0;
      for (let i = 0; i < m; i += 1) {
        sum += (mask & (1 << i)) !== 0 ? nonZero[i]! : -nonZero[i]!;
      }
      if (Math.abs(sum) >= obsAbsSum - eps) extreme += 1;
    }
    return {
      pTwoSided: extreme / total,
      nonZeroPairs: m,
      method: `Exact paired sign-flip permutation (2^${m} = ${total.toLocaleString()} enumerations)`,
    };
  }

  const perms = 100_000;
  const rand = mulberry32(fallbackSeed);
  let extreme = 0;
  for (let b = 0; b < perms; b += 1) {
    let sum = 0;
    for (let i = 0; i < m; i += 1) {
      sum += rand() < 0.5 ? nonZero[i]! : -nonZero[i]!;
    }
    if (Math.abs(sum) >= obsAbsSum - eps) extreme += 1;
  }
  return {
    pTwoSided: (extreme + 1) / (perms + 1),
    nonZeroPairs: m,
    method: `Monte Carlo paired sign-flip permutation (${perms.toLocaleString()} draws)`,
  };
}

/**
 * Paired task-cluster bootstrap 95% CI + exact paired sign-flip permutation p-value
 * for comparing Model A minus Model B on the exact same matched tasks.
 */
export function pairedTaskBootstrapDiff(
  taskTrialsA: readonly (readonly number[])[],
  taskTrialsB: readonly (readonly number[])[],
  resamples = BOOTSTRAP_RESAMPLES,
  seed = BOOTSTRAP_SEED,
): PairedComparisonStats {
  const k = Math.min(taskTrialsA.length, taskTrialsB.length);
  if (k === 0) {
    return {
      diff: 0,
      ci95Low: 0,
      ci95High: 0,
      pTwoSided: 1,
      pMethod: 'Exact paired sign-flip permutation (0 tasks)',
      matchedTasks: 0,
      nonZeroPairs: 0,
      resamples,
      bootstrapSeed: seed,
    };
  }

  const passedA = taskTrialsA.slice(0, k).map((t) => t.reduce((a, b) => a + b, 0));
  const totalA = taskTrialsA.slice(0, k).map((t) => t.length);
  const passedB = taskTrialsB.slice(0, k).map((t) => t.reduce((a, b) => a + b, 0));
  const totalB = taskTrialsB.slice(0, k).map((t) => t.length);

  const taskDiffs = Array.from({ length: k }, (_, i) => {
    const meanA = totalA[i]! > 0 ? passedA[i]! / totalA[i]! : 0;
    const meanB = totalB[i]! > 0 ? passedB[i]! / totalB[i]! : 0;
    return meanA - meanB;
  });

  const obsA = passedA.reduce((a, b) => a + b, 0) / Math.max(1, totalA.reduce((a, b) => a + b, 0));
  const obsB = passedB.reduce((a, b) => a + b, 0) / Math.max(1, totalB.reduce((a, b) => a + b, 0));
  const obsDiff = obsA - obsB;

  const rand = mulberry32(seed);
  const diffs = new Array<number>(resamples);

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
    diffs[b] = (nA > 0 ? pA / nA : 0) - (nB > 0 ? pB / nB : 0);
  }

  diffs.sort((a, b) => a - b);
  const perm = exactPairedSignFlipPValue(taskDiffs, seed);

  return {
    diff: obsDiff,
    ci95Low: quantile(diffs, 0.025),
    ci95High: quantile(diffs, 0.975),
    pTwoSided: perm.pTwoSided,
    pMethod: perm.method,
    matchedTasks: k,
    nonZeroPairs: perm.nonZeroPairs,
    resamples,
    bootstrapSeed: seed,
  };
}

/**
 * Step-down Holm-Bonferroni family-wise error rate adjustment for a family of m p-values.
 * Preserves input order, enforcing monotonicity across sorted hypotheses and clamping to [0, 1].
 */
export function holmBonferroniAdjust(pValues: readonly number[]): number[] {
  const m = pValues.length;
  if (m === 0) return [];
  const indexed = pValues.map((p, idx) => ({ p, idx })).sort((a, b) => a.p - b.p);
  const adjusted = new Array<number>(m);
  let runningMax = 0;
  for (let rank = 0; rank < m; rank += 1) {
    const raw = indexed[rank]!.p * (m - rank);
    runningMax = Math.min(1, Math.max(runningMax, raw));
    adjusted[indexed[rank]!.idx] = runningMax;
  }
  return adjusted;
}
