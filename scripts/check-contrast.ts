import fs from 'node:fs';
import path from 'node:path';

export interface ContrastCheckResult {
  mode: 'light' | 'dark';
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  pass: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseBlockTokens(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = css.match(selectorRegex);
  if (!match) return {};
  const body = match[1];
  const tokens: Record<string, string> = {};
  for (const line of body.matchAll(/(--color-[a-z-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
    tokens[line[1]] = line[2].toUpperCase();
  }
  return tokens;
}

export function checkThemeContrast(cssText?: string): ContrastCheckResult[] {
  const css =
    cssText ?? fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  const light = parseBlockTokens(css, /:root\s*\{([\s\S]*?)\}/);
  const dark = parseBlockTokens(css, /\.dark\s*\{([\s\S]*?)\}/);

  const pairs: Array<{
    mode: 'light' | 'dark';
    label: string;
    fg: string;
    bg: string;
    minRatio?: number;
  }> = [
    // Light mode
    { mode: 'light', label: 'body text on bg', fg: light['--color-text'], bg: light['--color-bg'] },
    { mode: 'light', label: 'body text on surface', fg: light['--color-text'], bg: light['--color-surface'] },
    { mode: 'light', label: 'muted text on bg', fg: light['--color-text-muted'], bg: light['--color-bg'] },
    { mode: 'light', label: 'muted text / footer on surface', fg: light['--color-text-muted'], bg: light['--color-surface'] },
    { mode: 'light', label: 'muted text on surface-muted', fg: light['--color-text-muted'], bg: light['--color-surface-muted'] },
    { mode: 'light', label: 'primary-dark link on bg', fg: light['--color-primary-dark'], bg: light['--color-bg'] },
    { mode: 'light', label: 'primary-dark link on surface', fg: light['--color-primary-dark'], bg: light['--color-surface'] },
    { mode: 'light', label: 'white text on primary-dark button', fg: '#FFFFFF', bg: light['--color-primary-dark'] },
    { mode: 'light', label: 'dark text on accent CTA', fg: light['--color-text'], bg: light['--color-accent'] },

    // Dark mode
    { mode: 'dark', label: 'body text on bg', fg: dark['--color-text'], bg: dark['--color-bg'] },
    { mode: 'dark', label: 'body text on surface', fg: dark['--color-text'], bg: dark['--color-surface'] },
    { mode: 'dark', label: 'muted text on bg', fg: dark['--color-text-muted'], bg: dark['--color-bg'] },
    { mode: 'dark', label: 'muted text / footer on surface', fg: dark['--color-text-muted'], bg: dark['--color-surface'] },
    { mode: 'dark', label: 'muted text on surface-muted', fg: dark['--color-text-muted'], bg: dark['--color-surface-muted'] },
    { mode: 'dark', label: 'primary link on bg', fg: dark['--color-primary'], bg: dark['--color-bg'] },
    { mode: 'dark', label: 'primary link on surface', fg: dark['--color-primary'], bg: dark['--color-surface'] },
    { mode: 'dark', label: 'white text on primary-dark button', fg: '#FFFFFF', bg: dark['--color-primary-dark'] },
    { mode: 'dark', label: 'dark text on accent CTA', fg: '#1B2A2A', bg: dark['--color-accent'] },
  ];

  return pairs.map((p) => {
    const ratio = Number(contrastRatio(p.fg, p.bg).toFixed(2));
    return {
      mode: p.mode,
      label: p.label,
      fg: p.fg,
      bg: p.bg,
      ratio,
      pass: ratio >= (p.minRatio ?? 4.5),
    };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = checkThemeContrast();
  let failed = 0;
  for (const r of results) {
    const badge = r.pass ? 'PASS' : 'FAIL';
    if (!r.pass) failed += 1;
    console.log(`[${badge}] (${r.mode}) ${r.label}: ${r.fg} on ${r.bg} -> ${r.ratio}:1`);
  }
  if (failed > 0) {
    console.error(`\n${failed} contrast check(s) fell below 4.5:1.`);
    process.exit(1);
  }
  console.log(`\nAll ${results.length} contrast checks meet WCAG AA >= 4.5:1.`);
}
