import { Link } from 'react-router-dom';
import { Badge } from './ui/Badge';

/** Shown on every Labs page so research tools never read as the core LP product. */
export function LabsNotice() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-line2 px-3 py-2 text-xs text-muted">
      <Badge variant="warning">Labs · Experimental</Badge>
      <span>Side research beyond Solana LPs. Signals may be incomplete — not financial advice.</span>
      <Link to="/labs" className="ml-auto font-semibold text-fg hover:text-accent">
        All Labs tools
      </Link>
    </div>
  );
}
