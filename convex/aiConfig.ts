// Model routing is a module seam (BRIEF locked decision 9). One place to
// change what each tier's AI work runs on. The free tier ships on Sonnet-class
// inference per the approved tier design; flipping a constant upgrades it.

export const MODELS = {
  // Recap + prep generation for the free tier.
  free: "claude-sonnet-5",
  // Cheap internal summarization (intake glance summaries).
  utility: "claude-sonnet-5",
} as const;

export const FREE_MONTHLY_AI_CREDITS = 10;

// UTC month bucket for credit metering, e.g. "2026-07".
export function monthKey(now = Date.now()): string {
  const d = new Date(now);
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${d.getUTCFullYear()}-${m}`;
}

// Hard input caps — anything a client or prospect can type is length-bounded
// before storage or prompt inclusion (security invariant 5).
export const INPUT_CAPS = {
  shortField: 200,
  longField: 4000,
  transcript: 120_000,
  feedback: 1000,
} as const;

export function capLength(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) : s;
}

export function capExhaustedMessage(used: number, cap: number): string {
  return `You've used all ${cap} AI credits for this month (${used}/${cap}). Credits reset on the 1st. Your session is not lost — you can add the transcript again next month, or keep notes manually meanwhile.`;
}
