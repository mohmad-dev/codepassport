import type { PassportReport } from '../types.js';

/**
 * Serializes a PassportReport as formatted JSON.
 */
export function formatJson(report: PassportReport): string {
  return JSON.stringify(report, null, 2);
}
