import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { buttonClasses } from '../components/ui/Button';
import { BRAND } from '../lib/brand';

const TOOLS = [
  {
    to: '/markets/xau',
    code: 'FX',
    title: 'Forex & Gold signals',
    body: 'Technical readout, a directional signal, FinBERT news sentiment and macro fundamentals for gold, the dollar index and seven FX pairs.',
    cta: 'Open signals',
  },
  {
    to: '/screener',
    code: 'SC',
    title: 'Market screener',
    body: 'Futures long/short positioning and funding, coins with a spike in search interest, and freshly created pools with an unusual price move.',
    cta: 'Open screener',
  },
  {
    to: '/news',
    code: 'NW',
    title: 'Crypto news',
    body: 'Headlines from four outlets with a rough sentiment tag. The same feed powers the news shown on each pool page.',
    cta: 'Open news',
  },
];

export function LabsPage() {
  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow={<Badge variant="warning">Experimental</Badge>}
        title="Labs"
        description={`Early research tools beyond Solana LPs. They're kept separate from ${BRAND.name}'s core LP workflow; signals may be incomplete and are not financial advice.`}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {TOOLS.map((tool) => (
          <Card key={tool.to} padding="lg" className="flex flex-col">
            <span className="tabular grid h-10 w-10 place-items-center rounded-md border border-line2 text-xs font-semibold text-muted" aria-hidden="true">
              {tool.code}
            </span>
            <h2 className="mt-5 text-base font-semibold text-fg">{tool.title}</h2>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{tool.body}</p>
            <Link to={tool.to} className={buttonClasses({ variant: 'outline', className: 'mt-5 self-start' })}>
              {tool.cta} →
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
