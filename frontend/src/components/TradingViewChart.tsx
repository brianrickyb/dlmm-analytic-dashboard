import { memo } from 'react';
import { useTradingViewWidget } from '../lib/useTradingViewWidget';
import { Button } from './ui/Button';
import { useTheme } from '../lib/theme/ThemeContext';
import { cssToken } from '../lib/theme/cssToken';

const SCRIPT_SRC = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';

interface TradingViewChartProps {
  symbol: string;
  height?: number;
}

export const TradingViewChart = memo(function TradingViewChart({ symbol, height = 480 }: TradingViewChartProps) {
  const { theme } = useTheme();
  // The widget lives in a cross-origin iframe and can't read our CSS variables, so pass the
  // resolved token values. `theme` changes the config, which remounts it with the new colors.
  const { containerRef, status, retry } = useTradingViewWidget(SCRIPT_SRC, {
    autosize: true,
    symbol,
    interval: 'D',
    timezone: 'Etc/UTC',
    theme,
    style: '1',
    locale: 'en',
    backgroundColor: cssToken('--card'),
    gridColor: cssToken('--border'),
    hide_top_toolbar: false,
    hide_legend: false,
    allow_symbol_change: false,
    support_host: 'https://www.tradingview.com',
  });

  return (
    <div className="relative" style={{ height: `${height}px` }}>
      <div
        ref={containerRef}
        className="tradingview-widget-container h-full overflow-hidden rounded-lg border border-line bg-card"
        style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
      />
      {status === 'loading' ? (
        <div className="absolute inset-0 skeleton rounded-lg" />
      ) : null}
      {status === 'error' ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-center text-sm border-line bg-card"
        >
          <p className="text-danger">
            Live chart failed to load — it may be blocked by an ad blocker or privacy extension.
          </p>
          <Button size="sm" variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : null}
    </div>
  );
});
