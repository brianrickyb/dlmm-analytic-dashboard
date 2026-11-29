import { useDemo } from '../../lib/demo';
import { Button } from '../ui/Button';
import { InfoIcon } from '../ui/icons';

/** Always-visible reminder that the portfolio on screen is sample data, with a one-click exit. */
export function DemoBanner() {
  const demo = useDemo();
  if (!demo.enabled) return null;
  return (
    <div role="status" className="sticky top-[var(--header-h)] z-10 flex flex-wrap items-center gap-3 border-b border-info/30 bg-info-subtle px-[var(--gutter)] py-2.5 text-sm">
      <InfoIcon className="shrink-0 text-info" />
      <p className="min-w-0 flex-1 text-fg">
        <span className="font-semibold">Demo data — not your wallet.</span>{' '}
        <span className="text-muted">Copilot and Positions are showing a sample portfolio so you can explore.</span>
      </p>
      <Button size="sm" variant="outline" onClick={demo.disable}>
        Exit demo
      </Button>
    </div>
  );
}
