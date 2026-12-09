export interface PercentileSummary {
  count: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

export function calculatePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(sortedValues.length - 1, idx));
  return Math.round(sortedValues[clamped]);
}

export function summarizeLatencies(samples: number[]): PercentileSummary {
  const valid = samples.filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (valid.length === 0) {
    return { count: 0, avgMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
  }
  const sum = valid.reduce((acc, n) => acc + n, 0);
  return {
    count: valid.length,
    avgMs: Math.round(sum / valid.length),
    p50Ms: calculatePercentile(valid, 50),
    p95Ms: calculatePercentile(valid, 95),
    p99Ms: calculatePercentile(valid, 99),
  };
}
