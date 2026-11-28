import { memo } from 'react';
import { useTradingViewWidget } from '../lib/useTradingViewWidget';
import { Button } from './ui/Button';
import { useTheme } from '../lib/theme/ThemeContext';

const SCRIPT_SRC = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';

// The coins this dashboard actually cares about (Solana DLMM pools) plus gold, tying back to
// the Gold Signal page -- not a generic top-of-market list.
const SYMBOLS = [
  { proName: 'BINANCE:BTCUSDT', title: 'BTC' },
  { proName: 'BINANCE:ETHUSDT', title: 'ETH' },
  { proName: 'BINANCE:SOLUSDT', title: 'SOL' },
  { proName: 'OANDA:XAUUSD', title: 'Gold' },
];

// Minimum height while loading. The widget's "adaptive" mode renders one line on wide screens
// and two on narrow ones, so the container grows with the iframe instead of clipping it.
const TICKER_MIN_HEIGHT = 46;

export const TradingViewTickerTape = memo(function TradingViewTickerTape() {
  const { theme } = useTheme();
  const { containerRef, status, retry } = useTradingViewWidget(SCRIPT_SRC, {
    symbols: SYMBOLS,
    colorTheme: theme,
    locale: 'en',
    isTransparent: false,
    displayMode: 'adaptive',
  });

  return (
    <div className="relative" style={{ minHeight: `${TICKER_MIN_HEIGHT}px` }}>
      <div
        ref={containerRef}
        className="tradingview-widget-container overflow-hidden rounded-lg border border-line bg-card"
        style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
      />
      {status === 'loading' ? (
        <div className="absolute inset-0 skeleton rounded-lg" />
      ) : null}
      {status === 'error' ? (
        <div
          className="absolute inset-0 flex items-center justify-center gap-3 rounded-lg border px-4 text-sm border-line bg-card"
        >
          <p className="text-danger">Live ticker failed to load.</p>
          <Button size="sm" variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : null}
    </div>
  );
});
