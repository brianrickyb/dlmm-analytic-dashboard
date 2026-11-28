import { useTradingViewWidget } from '../lib/useTradingViewWidget';
import { PillButton } from './PillButton';
import { useTheme } from '../lib/theme/ThemeContext';

const SCRIPT_SRC = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';

// TradingView's widget config renders inside a cross-origin iframe, so it can't read this
// app's CSS custom properties -- these values mirror the --card / --border tokens in
// src/index.css for each theme. Keep them in sync when the palette changes.
const WIDGET_PALETTE = {
  dark: { background: '#101814', grid: 'rgba(27, 44, 33, 0.5)' },
  light: { background: '#ffffff', grid: 'rgba(221, 230, 224, 0.8)' },
} as const;

interface TradingViewChartProps {
  symbol: string;
  height?: number;
}

export function TradingViewChart({ symbol, height = 480 }: TradingViewChartProps) {
  const { theme } = useTheme();
  const palette = WIDGET_PALETTE[theme];
  // Changing theme changes the config JSON, which remounts the widget with the new colors.
  const { containerRef, status, retry } = useTradingViewWidget(SCRIPT_SRC, {
    autosize: true,
    symbol,
    interval: 'D',
    timezone: 'Etc/UTC',
    theme,
    style: '1',
    locale: 'en',
    backgroundColor: palette.background,
    gridColor: palette.grid,
    hide_top_toolbar: false,
    hide_legend: false,
    allow_symbol_change: false,
    support_host: 'https://www.tradingview.com',
  });

  return (
    <div className="relative" style={{ height: `${height}px` }}>
      <div
        ref={containerRef}
        className="tradingview-widget-container h-full overflow-hidden rounded-xl border"
        style={{ borderColor: 'var(--border)', background: 'var(--card)', visibility: status === 'ready' ? 'visible' : 'hidden' }}
      />
      {status === 'loading' ? (
        <div className="absolute inset-0 animate-pulse rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--card)' }} />
      ) : null}
      {status === 'error' ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center text-sm"
          style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
        >
          <p style={{ color: 'var(--red)' }}>
            Live chart failed to load — it may be blocked by an ad blocker or privacy extension.
          </p>
          <PillButton onClick={retry} className="text-xs">
            Retry
          </PillButton>
        </div>
      ) : null}
    </div>
  );
}
