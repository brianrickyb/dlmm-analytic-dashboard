import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Menu } from './Menu';

function renderMenu(onCopy = vi.fn(), onDisconnect = vi.fn()) {
  render(
    <div>
      <Menu
        trigger="Wallet"
        triggerLabel="Wallet menu"
        items={[
          { key: 'copy', label: 'Copy address', onSelect: onCopy },
          { key: 'explorer', label: 'View on Solscan', href: 'https://solscan.io/account/x' },
          { key: 'disconnect', label: 'Disconnect', danger: true, onSelect: onDisconnect },
        ]}
      />
      <button type="button">outside</button>
    </div>,
  );
  return { trigger: screen.getByRole('button', { name: 'Wallet menu' }), onCopy, onDisconnect };
}

describe('Menu', () => {
  it('opens on click, exposes the menu pattern, and focuses the first item', () => {
    const { trigger } = renderMenu();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    expect(screen.getByRole('menuitem', { name: 'Copy address' })).toHaveFocus();
  });

  it('moves with arrow keys and wraps, Home/End jump', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: /View on Solscan/ })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'End' });
    expect(screen.getByRole('menuitem', { name: 'Disconnect' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Copy address' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(screen.getByRole('menuitem', { name: 'Disconnect' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(screen.getByRole('menuitem', { name: 'Copy address' })).toHaveFocus();
  });

  it('Escape closes and returns focus to the trigger', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('selecting an item runs it and closes the menu', () => {
    const { trigger, onDisconnect } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }));
    expect(onDisconnect).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('link items open in a new tab safely', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    const link = screen.getByRole('menuitem', { name: /View on Solscan/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('an outside click dismisses it', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
