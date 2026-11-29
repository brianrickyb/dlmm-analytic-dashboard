import { useMemo, useState } from 'react';
import { glossary, type GlossaryCategory } from '../content/glossary';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { SearchInput } from '../components/ui/Input';
import { Disclosure } from '../components/ui/Disclosure';
import { EmptyState } from '../components/ui/StateViews';
import { BRAND } from '../lib/brand';

const CATEGORY_ORDER: { key: GlossaryCategory; label: string }[] = [
  { key: 'web3-basics', label: 'Web3 & crypto basics' },
  { key: 'dlmm', label: 'DLMM & liquidity pools' },
  { key: 'trading', label: 'Screener & trading' },
  { key: 'news', label: 'Reading crypto news' },
];

export function FaqPage() {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();

  const matches = useMemo(
    () =>
      query
        ? glossary.filter((e) => e.term.toLowerCase().includes(query) || e.shortDefinition.toLowerCase().includes(query) || e.longDefinition.toLowerCase().includes(query))
        : glossary,
    [query],
  );

  return (
    <div className="page-enter space-y-8">
      <PageHeader
        title="FAQ & glossary"
        description={`Plain-language definitions for the ${glossary.length} terms used across ${BRAND.name}. The same definitions appear when you hover an underlined term anywhere in the app.`}
      />

      <Card padding="lg" className="border-accent/20">
        <h2 className="text-base font-semibold text-fg">About {BRAND.name}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
          A portfolio project analyzing Meteora DLMM pools on Solana, crypto news, futures positioning, and gold &amp; forex markets. Nothing here —
          including the trending watchlist, long/short positioning tables, technical readouts, or the ML direction signal — is financial advice or a
          recommendation to buy or sell anything. The News, Screener, Pools, and Markets pages use live public APIs and may be delayed, incomplete,
          or wrong. Always verify independently before making decisions.
        </p>
      </Card>

      <SearchInput value={search} onValueChange={setSearch} label="Search the glossary" placeholder="Search terms — e.g. impermanent loss, bin step" className="max-w-md" />

      {matches.length === 0 ? (
        <EmptyState compact title={`No terms match “${search.trim()}”`} description="Try a broader word like “pool”, “fee” or “wallet”." />
      ) : (
        CATEGORY_ORDER.map((cat) => {
          const entries = matches.filter((entry) => entry.category === cat.key);
          if (entries.length === 0) return null;
          return (
            <section key={cat.key} className="space-y-2.5">
              <h2 className="flex items-baseline gap-2 text-lg font-semibold tracking-tight text-fg">
                {cat.label}
                <span className="tabular text-xs font-normal text-muted">{entries.length}</span>
              </h2>
              <div className="space-y-1.5">
                {entries.map((entry) => (
                  <Disclosure
                    key={entry.key}
                    defaultOpen={Boolean(query)}
                    summary={
                      <span className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                        <span>{entry.term}</span>
                        <span className="text-xs font-normal text-muted">{entry.shortDefinition}</span>
                      </span>
                    }
                  >
                    <p>{entry.longDefinition}</p>
                  </Disclosure>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
