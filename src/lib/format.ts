import type { AutomationFreedom, RiskLevel, Timeframe } from '@/lib/types';

/** Paper portfolio is US-listed ETFs, so amounts are US dollars. */
export function usd(amount: number, digits = 0): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export const cad = usd;

export function signedPct(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function weightPct(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`;
}

export function riskLabel(value: RiskLevel): string {
  if (value === 'conservative') return 'Conservative';
  if (value === 'balanced') return 'Balanced';
  return 'Aggressive';
}

export function freedomLabel(value: AutomationFreedom): string {
  if (value === 'minimal') return 'Minimal';
  if (value === 'moderate') return 'Moderate';
  return 'Full automation';
}

export function timeframeLabel(value: Timeframe): string {
  if (value === 'daily') return 'Daily';
  if (value === 'weekly') return 'Weekly';
  return 'Monthly';
}

export function sessionCount(count: number): string {
  return count === 1 ? '1 paper session' : `${count} paper sessions`;
}

export function limitLabel(limit: number | null): string {
  if (limit == null) return 'Unlimited';
  return limit === 1 ? '1 adjustment' : `${limit} adjustments`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatSessionDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
  });
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function previousWeekday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  while (isWeekend(copy)) {
    copy.setDate(copy.getDate() - 1);
  }
  return copy;
}

/** Weekday dates ending on `end` (or the Friday before, if `end` is a weekend). */
export function weekdaySeriesEnding(end: Date, count: number): string[] {
  const cursor = previousWeekday(end);
  const dates: string[] = [];
  while (dates.length < count) {
    if (!isWeekend(cursor)) {
      dates.push(toISODate(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  dates.reverse();
  return dates;
}

export function nextWeekday(iso: string): string {
  const date = parseISODate(iso);
  do {
    date.setDate(date.getDate() + 1);
  } while (isWeekend(date));
  return toISODate(date);
}

export function displayName(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 24);
  return clean.length > 0 ? clean : 'Jeffrey';
}
