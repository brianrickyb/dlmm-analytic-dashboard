import type { NewsSource } from '../types/news';
import { SearchInput } from './ui/Input';
import { SegmentedControl } from './ui/SegmentedControl';

type SourceOption = NewsSource | 'all';

const SOURCES: { value: SourceOption; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'coindesk', label: 'CoinDesk' },
  { value: 'cointelegraph', label: 'Cointelegraph' },
  { value: 'theblock', label: 'The Block' },
  { value: 'decrypt', label: 'Decrypt' },
];

interface NewsFiltersProps {
  currencies: string;
  onCurrenciesChange: (value: string) => void;
  source: NewsSource | undefined;
  onSourceChange: (source: NewsSource | undefined) => void;
}

export function NewsFilters({ currencies, onCurrenciesChange, source, onSourceChange }: NewsFiltersProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <SearchInput
        value={currencies}
        onValueChange={(v) => onCurrenciesChange(v.toUpperCase())}
        label="Filter news by coin"
        placeholder="Filter by coin, e.g. BTC,SOL"
        className="sm:w-72"
      />
      <SegmentedControl
        label="News source"
        options={SOURCES}
        value={source ?? 'all'}
        onChange={(v) => onSourceChange(v === 'all' ? undefined : v)}
      />
    </div>
  );
}
