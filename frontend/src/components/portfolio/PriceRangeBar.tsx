import { formatPrice } from '../../lib/format';
import { cn } from '../ui/cn';

/**
 * Horizontal range bar in price terms: the shaded zone is the position's range, the marker is the
 * current price. The track is padded so an out-of-range price still lands on screen.
 */
export function PriceRangeBar({ lower, upper, current, unit }: { lower: number; upper: number; current: number; unit?: string }) {
  const width = Math.max(upper - lower, Number.EPSILON);
  const outside = current < lower ? lower - current : current > upper ? current - upper : 0;
  const pad = Math.max(width * 0.35, outside * 1.25);
  const min = Math.min(lower, current) - pad;
  const max = Math.max(upper, current) + pad;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const ok = outside === 0;
  const suffix = unit ? ` ${unit}` : '';

  return (
    <div>
      <div
        className="relative mt-5 h-2 rounded-full bg-card3"
        role="img"
        aria-label={`Range ${formatPrice(lower)} to ${formatPrice(upper)}${suffix}; current price ${formatPrice(current)} is ${ok ? 'inside' : 'outside'} the range`}
      >
        <span className="absolute inset-y-0 rounded-full bg-positive/45" style={{ left: `${pct(lower)}%`, width: `${pct(upper) - pct(lower)}%` }} />
        <span
          className={cn('absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card', ok ? 'bg-fg' : 'bg-danger')}
          style={{ left: `${pct(current)}%` }}
        >
          <b
            className={cn(
              'tabular absolute bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium',
              ok ? 'bg-fg text-bg' : 'bg-danger text-white',
            )}
          >
            {formatPrice(current)}
          </b>
        </span>
      </div>
      <div className="tabular mt-2 flex justify-between text-xs text-faint">
        <span>{formatPrice(lower)}</span>
        <span>{ok ? 'In range' : current > upper ? 'Price above range' : 'Price below range'}</span>
        <span>
          {formatPrice(upper)}
          {suffix}
        </span>
      </div>
    </div>
  );
}
