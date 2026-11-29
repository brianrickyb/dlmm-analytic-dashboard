import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Onboarding } from './Onboarding';
import { SettingsProvider } from '../lib/settings';
import { DemoProvider } from '../lib/demo';

const modal = vi.hoisted(() => ({ open: vi.fn(), close: vi.fn() }));
vi.mock('../lib/wallet/WalletModalContext', () => ({ useWalletModal: () => modal }));

function renderGuide() {
  return render(
    <MemoryRouter>
      <SettingsProvider>
        <DemoProvider>
          <Onboarding />
        </DemoProvider>
      </SettingsProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  modal.open.mockClear();
});

describe('Onboarding', () => {
  it('walks through three steps, then offers three ways to start', () => {
    renderGuide();
    expect(screen.getByRole('dialog', { name: /Welcome to Binwise/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog', { name: 'Your range is everything' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('button', { name: 'Connect my wallet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explore with demo data' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Just browse pools' })).toBeInTheDocument();
  });

  it('remembers a skip so it never shows again', () => {
    const first = renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    first.unmount();
    renderGuide();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('"Connect my wallet" closes the guide and opens the wallet picker', () => {
    renderGuide();
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Connect my wallet' }));
    expect(modal.open).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
