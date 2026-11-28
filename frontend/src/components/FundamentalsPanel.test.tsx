import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FundamentalsPanel } from './FundamentalsPanel';

describe('FundamentalsPanel', () => {
  it('explains a missing FRED key instead of offering a Retry that cannot succeed', () => {
    render(<FundamentalsPanel status="error" fundamentals={null} errorMessage="not configured" notConfigured onRetry={vi.fn()} />);
    expect(screen.getByText("Macro data isn't connected here")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps a retryable error for a real outage', () => {
    render(<FundamentalsPanel status="error" fundamentals={null} errorMessage="Fundamentals are unavailable right now." onRetry={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Fundamentals are unavailable right now.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('renders the four indicators with their as-of dates', () => {
    const obs = (value: number) => ({ date: '2026-11-01', value });
    render(
      <FundamentalsPanel
        status="ready"
        fundamentals={{ fedFundsRate: obs(4.33), realYield10y: obs(1.9), cpi: obs(320.1), dollarIndex: null }}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText('4.33%')).toBeInTheDocument();
    expect(screen.getByText('320.10')).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();
    expect(screen.getAllByText('As of Nov 1, 2026')).toHaveLength(3);
  });
});
