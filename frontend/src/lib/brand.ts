/**
 * Product identity in one place — rename the product here (plus index.html's static <title>/meta,
 * which can't import this) rather than hunting strings across components.
 */
export const BRAND = {
  name: 'Binwise',
  tagline: 'Smarter ranges for Solana LPs.',
  description:
    'Binwise is a decision-first copilot for Meteora DLMM liquidity providers on Solana: pick a range, see fees vs. impermanent loss, and know when a position needs attention.',
} as const;
