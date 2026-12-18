import type { RiskLevel, SleeveId } from '@/lib/types';

export interface Sleeve {
  id: SleeveId;
  /** US-listed ETF used for paper prices. Not a brokerage order. */
  ticker: string;
  name: string;
  /** Indicative annual yield stored in the app. Not a live dividend quote. */
  annualYield: number;
  dailyVol: number;
  dailyDrift: number;
  startPrice: number;
  color: string;
  blurb: string;
}

/**
 * Seven US-listed ETFs. Prices come from Yahoo daily closes when the phone can reach them.
 * The yields below are indicative figures stored in the app, not a live dividend quote.
 * The practice random-walk (used only if you have an older saved book) still uses startPrice.
 */
export const SLEEVES: Sleeve[] = [
  {
    id: 'MMKT',
    ticker: 'SPY',
    name: 'Broad Market',
    annualYield: 0.012,
    dailyVol: 0.014,
    dailyDrift: 0.00018,
    startPrice: 100,
    color: '#F0CB86',
    blurb: 'SPY. A wide US stock ETF.',
  },
  {
    id: 'MTEC',
    ticker: 'QQQ',
    name: 'Tech Sector',
    annualYield: 0.006,
    dailyVol: 0.03,
    dailyDrift: 0.00022,
    startPrice: 80,
    color: '#E2AC55',
    blurb: 'QQQ. Nasdaq-100 stocks.',
  },
  {
    id: 'MBND',
    ticker: 'BND',
    name: 'Bond Ladder',
    annualYield: 0.039,
    dailyVol: 0.0045,
    dailyDrift: 0.00006,
    startPrice: 50,
    color: '#C48A32',
    blurb: 'BND. US investment-grade bonds.',
  },
  {
    id: 'MDIV',
    ticker: 'SCHD',
    name: 'Dividend Income',
    annualYield: 0.035,
    dailyVol: 0.012,
    dailyDrift: 0.0001,
    startPrice: 40,
    color: '#D7A15A',
    blurb: 'SCHD. Dividend-paying US stocks.',
  },
  {
    id: 'MENR',
    ticker: 'XLE',
    name: 'Energy Sector',
    annualYield: 0.032,
    dailyVol: 0.028,
    dailyDrift: 0.00008,
    startPrice: 60,
    color: '#A97840',
    blurb: 'XLE. US energy stocks.',
  },
  {
    id: 'MHLT',
    ticker: 'XLV',
    name: 'Health Sector',
    annualYield: 0.015,
    dailyVol: 0.018,
    dailyDrift: 0.00014,
    startPrice: 70,
    color: '#F7E3C0',
    blurb: 'XLV. US health-care stocks.',
  },
  {
    id: 'MCSH',
    ticker: 'BIL',
    name: 'Cash Reserve',
    annualYield: 0.045,
    dailyVol: 0.0003,
    dailyDrift: 0.00005,
    startPrice: 1,
    color: '#8C6A45',
    blurb: 'BIL. Short-term US Treasury bills. This is the paper cash.',
  },
];

export const SLEEVE_BY_ID: Record<SleeveId, Sleeve> = SLEEVES.reduce(
  (map, sleeve) => {
    map[sleeve.id] = sleeve;
    return map;
  },
  {} as Record<SleeveId, Sleeve>,
);

/** Target weights for each risk level. Each row sums to 1. */
export const TARGETS: Record<RiskLevel, Record<SleeveId, number>> = {
  conservative: {
    MMKT: 0.2,
    MTEC: 0.05,
    MBND: 0.35,
    MDIV: 0.22,
    MENR: 0,
    MHLT: 0.05,
    MCSH: 0.13,
  },
  balanced: {
    MMKT: 0.3,
    MTEC: 0.15,
    MBND: 0.18,
    MDIV: 0.15,
    MENR: 0.07,
    MHLT: 0.08,
    MCSH: 0.07,
  },
  aggressive: {
    MMKT: 0.22,
    MTEC: 0.28,
    MBND: 0.05,
    MDIV: 0.1,
    MENR: 0.16,
    MHLT: 0.16,
    MCSH: 0.03,
  },
};

/** How far a sleeve must drift, as a fraction of the portfolio, before a trade. */
export const DRIFT_BAND: Record<'minimal' | 'moderate' | 'full', number> = {
  minimal: 0.03,
  moderate: 0.014,
  full: 0.009,
};

/** Largest slice of the portfolio one trade may move. */
export const STEP_SIZE: Record<'minimal' | 'moderate' | 'full', number> = {
  minimal: 0.018,
  moderate: 0.022,
  full: 0.028,
};
