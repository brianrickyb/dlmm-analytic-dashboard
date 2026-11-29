import type { HealthTier } from '../../lib/copilot';
import { cn } from '../ui/cn';

const TIER_COLOR: Record<HealthTier, string> = { strong: 'var(--green)', watch: 'var(--amber)', action: 'var(--red)' };
// eslint-disable-next-line react-refresh/only-export-components
export const TIER_LABEL: Record<HealthTier, string> = { strong: 'Strong', watch: 'Watch', action: 'Needs action' };

/** 0–100 ring. Color reinforces the number and the text label — never the only signal. */
export function HealthRing({ score, tier, size = 52, className }: { score: number; tier: HealthTier; size?: number; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`Range health ${score} out of 100, ${TIER_LABEL[tier]}`}
      className={cn('relative grid shrink-0 place-items-center rounded-full', className)}
      style={{ width: size, height: size, background: `conic-gradient(${TIER_COLOR[tier]} ${score * 3.6}deg, var(--card3) 0)` }}
    >
      <span className="absolute inset-[5px] rounded-full bg-card" />
      <span className="relative text-center leading-none">
        <b className="tabular block text-[13px] text-fg">{score}</b>
        <span className="text-[10px] text-muted">/100</span>
      </span>
    </div>
  );
}
