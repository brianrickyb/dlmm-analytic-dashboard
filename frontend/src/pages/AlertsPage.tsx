import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { buttonClasses } from '../components/ui/Button';
import { Callout } from '../components/ui/StateViews';
import { ComingSoonButton } from '../components/portfolio/ComingSoon';

// The rules Binwise will support. Listed so the plan is visible — none of them deliver yet.
const RULES = [
  { title: 'Position leaves range', detail: 'An urgent notification the moment an open position stops earning fees.' },
  { title: 'Position comes back in range', detail: 'Know when a position starts earning again — no need to keep checking.' },
  { title: 'Range health drops below 50', detail: 'An early warning that price is drifting toward an edge.' },
  { title: 'Unclaimed fees pass a threshold', detail: "Don't let claimable fees sit for too long." },
  { title: 'Volatility spike on a pool you hold', detail: 'Triggered when 24h volatility rises well above its recent average.' },
];

const CHANNELS = [
  { name: 'Email', detail: 'A short message per alert' },
  { name: 'Telegram', detail: 'Paste a wallet address — no wallet connection needed' },
  { name: 'Browser push', detail: 'On this device' },
];

export function AlertsPage() {
  return (
    <div className="page-enter space-y-6">
      <PageHeader eyebrow="Monitoring" title="Alerts" description="Get the useful signal without watching charts all day." />

      <Callout title="Alerts aren't live yet.">
        This is what Binwise will notify you about. Until then, the{' '}
        <Link to="/" className="font-semibold text-fg underline-offset-2 hover:underline">
          Copilot inbox
        </Link>{' '}
        shows the same signals whenever you open the app.
      </Callout>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.7fr)]">
        <Card padding="lg">
          <CardHeader title="Alert rules" subtitle="Will apply to every open position" actions={<Badge variant="neutral">Planned</Badge>} />
          <ul className="divide-y divide-line border-t border-line">
            {RULES.map((rule) => (
              <li key={rule.title} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-fg">{rule.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{rule.detail}</p>
                </div>
                <span className="shrink-0 rounded bg-card3 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted">Soon</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card padding="lg" className="h-fit">
          <CardHeader title="Delivery" subtitle="Where Binwise will reach you" />
          <ul className="divide-y divide-line border-t border-line">
            {CHANNELS.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-fg">{c.name}</p>
                  <p className="text-xs text-muted">{c.detail}</p>
                </div>
                <ComingSoonButton size="sm" reason={`${c.name} delivery isn't built yet.`}>
                  Connect
                </ComingSoonButton>
              </li>
            ))}
          </ul>
          <Link to="/" className={buttonClasses({ variant: 'outline', block: true, className: 'mt-4' })}>
            Open Copilot inbox
          </Link>
        </Card>
      </div>
    </div>
  );
}
