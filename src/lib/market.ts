import sampleFile from '@/lib/sample-closes.json';
import { SLEEVES } from '@/lib/sleeves';
import type { SleeveId } from '@/lib/types';

export type CloseSeries = Record<SleeveId, [string, number][]>;

export interface MarketBook {
  source: 'yahoo' | 'sample';
  asOf: string;
  series: CloseSeries;
}

const SAMPLE = sampleFile as unknown as { asOf: string; series: CloseSeries };

function utcDay(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sampleMarketBook(): MarketBook {
  return { source: 'sample', asOf: SAMPLE.asOf, series: SAMPLE.series };
}

async function fetchOne(ticker: string): Promise<[string, number][]> {
  const response = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=8mo`,
    { headers: { Accept: 'application/json' } },
  );
  if (!response.ok) {
    throw new Error(`Yahoo ${ticker} ${response.status}`);
  }
  const body = (await response.json()) as {
    chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] };
  };
  const result = body.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const byDate = new Map<string, number>();
  timestamps.forEach((timestamp, index) => {
    const close = closes[index];
    if (close == null || close <= 0) return;
    byDate.set(utcDay(timestamp), Math.round(close * 10000) / 10000);
  });
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Daily closes from Yahoo's chart endpoint. No API key.
 * If the phone cannot reach Yahoo, the saved sample closes are used instead.
 */
export async function fetchMarketBook(): Promise<MarketBook> {
  try {
    const rows = await Promise.all(
      SLEEVES.map(async (sleeve) => [sleeve.id, await fetchOne(sleeve.ticker)] as const),
    );
    const series = {} as CloseSeries;
    for (const [id, bars] of rows) {
      if (bars.length < 20) throw new Error(`short history for ${id}`);
      series[id] = bars.map(([date, close]) => [date, close]);
    }
    const dates = series.MMKT.map(([date]) => date);
    const asOf = dates[dates.length - 1];
    if (!asOf) throw new Error('no dates');
    return { source: 'yahoo', asOf, series };
  } catch {
    return sampleMarketBook();
  }
}

export function sampleBook(): MarketBook {
  return sampleMarketBook();
}
