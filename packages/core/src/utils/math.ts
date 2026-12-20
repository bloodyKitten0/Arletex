/**
 * Clamps a numeric value to the inclusive [min, max] interval.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Rounds a number to 3 decimal places for stable psychological telemetry.
 */
export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}
