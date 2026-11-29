import type { Position } from '../types/liquidity';
import { shortenAddress } from './solana/explorer';

/** A position plus the display context the raw on-chain record doesn't carry. */
export interface PositionView {
  position: Position;
  /** e.g. "SOL-USDC"; falls back to the shortened pool address when unknown. */
  label: string;
  /** Symbol the position's values are denominated in (the pool's quote token), when known. */
  quoteSymbol?: string;
}

export type HealthTier = 'strong' | 'watch' | 'action';

export interface RangeHealth {
  score: number;
  tier: HealthTier;
  inRange: boolean;
  /** 0..1 position of the current price inside the range (clamped); 0.5 = centered. */
  location: number;
}

/**
 * Range Health (0–100) from where the price sits relative to the range:
 *  - in range: 50 at an edge → 100 dead centre (linear in distance to the nearest edge);
 *  - out of range: 40 just outside → 0 once price is a full range-width away.
 * A transparent, explainable rule rather than an opaque model — the UI says what it measures.
 */
export function rangeHealth(p: Pick<Position, 'lowerPrice' | 'upperPrice' | 'currentPrice'>): RangeHealth {
  const width = p.upperPrice - p.lowerPrice;
  if (!(width > 0) || !Number.isFinite(p.currentPrice)) return { score: 0, tier: 'action', inRange: false, location: 0 };
  const t = (p.currentPrice - p.lowerPrice) / width;
  const inRange = t >= 0 && t <= 1;
  let score: number;
  if (inRange) {
    score = 50 + 100 * Math.min(t, 1 - t); // distance to nearest edge ∈ [0, 0.5]
  } else {
    const outside = t < 0 ? -t : t - 1; // in range-widths
    score = Math.max(0, 40 - 40 * outside);
  }
  score = Math.round(score);
  const tier: HealthTier = !inRange || score < 60 ? 'action' : score < 80 ? 'watch' : 'strong';
  return { score, tier, inRange, location: Math.min(1, Math.max(0, t)) };
}

/** Value-weighted average health; null with no positions. */
export function portfolioHealth(views: PositionView[]): number | null {
  if (views.length === 0) return null;
  const weights = views.map((v) => Math.max(v.position.liquidity.valueInQuote, 0));
  const total = weights.reduce((a, b) => a + b, 0);
  const scores = views.map((v) => rangeHealth(v.position).score);
  if (total <= 0) return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  return Math.round(scores.reduce((acc, s, i) => acc + s * weights[i], 0) / total);
}

export type InboxTone = 'urgent' | 'attention' | 'healthy';
export type InboxAction = 'rebalance' | 'claim' | 'view';

export interface InboxItem {
  id: string;
  tone: InboxTone;
  view: PositionView;
  title: string;
  detail: string;
  action: InboxAction;
}

const TONE_ORDER: Record<InboxTone, number> = { urgent: 0, attention: 1, healthy: 2 };
// Unclaimed fees worth a nudge: ≥ 1% of the position's value.
const FEE_NUDGE_RATIO = 0.01;

/** Turn positions into a prioritized to-do list: what needs action, and why, in plain language. */
export function buildInbox(views: PositionView[]): InboxItem[] {
  const items: InboxItem[] = [];
  for (const v of views) {
    const h = rangeHealth(v.position);
    const { position } = v;
    const key = position.positionAddress;
    if (!h.inRange) {
      const side = position.currentPrice > position.upperPrice ? 'above' : 'below';
      items.push({
        id: `${key}:range`,
        tone: 'urgent',
        view: v,
        title: `${v.label} is out of range — it isn't earning fees.`,
        detail: `Price is ${side} your range. It earns again only if price returns or you move the range.`,
        action: 'rebalance',
      });
    } else if (h.tier !== 'strong') {
      const edge = h.location < 0.5 ? 'lower' : 'upper';
      items.push({
        id: `${key}:edge`,
        tone: 'attention',
        view: v,
        title: `${v.label} is close to the ${edge} edge of its range.`,
        detail: `Range health ${h.score}/100. A modest move could take it out of range.`,
        action: 'view',
      });
    }
    const value = position.liquidity.valueInQuote;
    const fees = position.unclaimedFees.valueInQuote;
    if (value > 0 && fees / value >= FEE_NUDGE_RATIO) {
      items.push({
        id: `${key}:fees`,
        tone: 'attention',
        view: v,
        title: `Unclaimed fees are building up on ${v.label}.`,
        detail: `About ${((fees / value) * 100).toFixed(1)}% of the position's value is sitting in claimable fees.`,
        action: 'claim',
      });
    }
    if (h.tier === 'strong') {
      items.push({
        id: `${key}:ok`,
        tone: 'healthy',
        view: v,
        title: `${v.label} is healthy and earning fees.`,
        detail: `Range health ${h.score}/100 — price is comfortably inside your range.`,
        action: 'view',
      });
    }
  }
  return items.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
}

/** Wallet positions have no pair name on-chain; label them by pool address. */
export function viewFromWallet(position: Position): PositionView {
  return { position, label: `Pool ${shortenAddress(position.poolAddress)}` };
}
