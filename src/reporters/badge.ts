import type { PassportReport } from '../types.js';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function badgeColor(score: number): string {
  if (score >= 85) return '#2ea44f';
  if (score >= 70) return '#dfb317';
  if (score >= 50) return '#fe7d37';
  return '#e05d44';
}

/**
 * Generates a standalone SVG shields-style badge for the repository CodePassport score.
 */
export function formatBadge(report: PassportReport): string {
  const label = 'CodePassport';
  const value = `${report.score.total}/100 ${report.score.grade}`;
  const leftWidth = 90;
  const rightWidth = Math.max(76, value.length * 7 + 16);
  const totalWidth = leftWidth + rightWidth;
  const color = badgeColor(report.score.total);
  const leftX = leftWidth / 2;
  const rightX = leftWidth + rightWidth / 2;

  const safeLabel = escapeXml(label);
  const safeValue = escapeXml(value);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${safeLabel}: ${safeValue}">
  <title>${safeLabel}: ${safeValue}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="20" fill="#555"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="20" fill="${color}"/>
    <rect width="${totalWidth}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">
    <text x="${leftX}" y="14">${safeLabel}</text>
    <text x="${rightX}" y="14">${safeValue}</text>
  </g>
</svg>`;
}
