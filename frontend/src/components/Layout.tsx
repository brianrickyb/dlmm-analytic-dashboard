import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth/AuthContext';
import { useTheme } from '../lib/theme/ThemeContext';
import { WalletConnectButton } from './WalletConnectButton';
import { NetworkBadge } from './web3/Network';
import { cn } from './ui/cn';

const icon = (path: ReactNode) => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
);

interface NavLinkDef {
  to: string;
  label: string;
  icon: ReactNode;
  /** Path prefixes that also count as "this section" (e.g. /pools/:id → Pools). */
  match: string[];
}

const NAV_GROUPS: { label: string; links: NavLinkDef[] }[] = [
  {
    label: 'Liquidity',
    links: [
      {
        to: '/',
        label: 'Pools',
        match: ['/pools'],
        icon: icon(
          <>
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </>,
        ),
      },
      {
        to: '/positions',
        label: 'My Positions',
        match: [],
        icon: icon(<path d="M3 17l6-6 4 4 8-8M14 7h7v7" />),
      },
    ],
  },
  {
    label: 'Markets',
    links: [
      { to: '/screener', label: 'Screener', match: [], icon: icon(<path d="M18 20V10M12 20V4M6 20v-6" />) },
      {
        to: '/markets/xau',
        label: 'Forex & Gold',
        match: ['/markets'],
        icon: icon(
          <>
            <circle cx="12" cy="12" r="9" />
            <ellipse cx="12" cy="12" rx="4" ry="9" />
            <path d="M3 12h18" />
          </>,
        ),
      },
      {
        to: '/news',
        label: 'News',
        match: [],
        icon: icon(<path d="M4 22h16a2 2 0 002-2V4a2 2 0 00-2-2H8a2 2 0 00-2 2v16a2 2 0 01-2 2zm0 0a2 2 0 01-2-2v-9c0-1.1.9-2 2-2h2M18 14h-8M15 18h-5M10 6h8v4h-8V6z" />),
      },
    ],
  },
  {
    label: 'Learn',
    links: [
      {
        to: '/faq',
        label: 'FAQ & Glossary',
        match: [],
        icon: icon(
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01" />
          </>,
        ),
      },
    ],
  },
];

const DRAWER_ID = 'mobile-nav-drawer';
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

// eslint-disable-next-line react-refresh/only-export-components
export function isNavActive(pathname: string, link: Pick<NavLinkDef, 'to' | 'match'>): boolean {
  if (pathname === link.to) return true;
  return link.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function SidebarLink({
  to,
  label,
  icon: linkIcon,
  active,
  onNavigate,
  truncate = false,
}: {
  to: string;
  label: ReactNode;
  icon?: ReactNode;
  active: boolean;
  onNavigate: () => void;
  truncate?: boolean;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      title={truncate && typeof label === 'string' ? label : undefined}
      className={cn(
        'group relative flex min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
        active ? 'bg-accent-subtle font-semibold text-accent' : 'text-muted hover:bg-card2 hover:text-fg',
      )}
    >
      {active ? <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-accent" aria-hidden="true" /> : null}
      {linkIcon ? <span className={cn('shrink-0 transition-colors', active ? 'text-accent' : 'text-muted group-hover:text-fg')}>{linkIcon}</span> : null}
      <span className={cn('min-w-0 flex-1', truncate && 'truncate')}>{label}</span>
    </Link>
  );
}

function Wordmark() {
  return (
    <>
      <span
        className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md shadow-[0_0_0_1px_var(--green-glow),0_6px_18px_-6px_var(--green-glow)]"
        style={{ background: 'linear-gradient(135deg, var(--green) 0%, var(--green-gradient-end) 100%)' }}
        aria-hidden="true"
      >
        {/* Stylised "M" monogram. */}
        <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="var(--green-fg)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 18V7l8 8 8-8v11" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-tight tracking-tight text-fg">Meridian</span>
        <span className="block text-2xs leading-tight text-muted">LP copilot · Solana</span>
      </span>
    </>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-muted transition-colors hover:border-line2 hover:bg-card2 hover:text-fg"
    >
      {theme === 'dark' ? (
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
        </svg>
      )}
    </button>
  );
}

function SidebarContent({ onNavigate }: { onNavigate: () => void }) {
  const { session } = useAuth();
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col px-3 py-4">
      <Link to="/" onClick={onNavigate} className="mb-5 flex items-center gap-2.5 rounded-md px-1.5 py-1" aria-label="Meridian home">
        <Wordmark />
      </Link>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-2.5 text-2xs font-semibold uppercase tracking-[0.12em] text-muted/80">{group.label}</p>
            <ul className="flex flex-col gap-0.5">
              {group.links.map((link) => (
                <li key={link.to}>
                  <SidebarLink to={link.to} label={link.label} icon={link.icon} active={isNavActive(pathname, link)} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
        <NetworkBadge />
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            {session ? (
              <SidebarLink
                to="/account"
                label={session.user.email}
                active={pathname === '/account'}
                onNavigate={onNavigate}
                truncate
                icon={icon(<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z" />)}
              />
            ) : (
              <SidebarLink
                to="/login"
                label="Sign in"
                active={pathname === '/login' || pathname === '/signup'}
                onNavigate={onNavigate}
                icon={icon(<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />)}
              />
            )}
          </div>
          <ThemeToggle />
        </div>
        <WalletConnectButton />
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  // Close the drawer on navigation.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Scroll to top on route change — otherwise a long page leaves the next one mid-scroll.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // If the viewport grows past the sidebar breakpoint while the drawer is
  // open, close it — otherwise `inert`/scroll-lock state could persist onto
  // the desktop layout, where there's no drawer left to close it from.
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 768) setDrawerOpen(false);
    }
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // While open: lock body scroll, move focus into the drawer, trap Tab
  // inside it, and return focus to the trigger button on close.
  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const hamburger = hamburgerRef.current;

    const drawer = drawerRef.current;
    const focusable = drawer ? Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)) : [];
    focusable[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        return;
      }
      if (e.key !== 'Tab' || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      hamburger?.focus();
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-screen md:pl-60">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 border-r border-line bg-surface md:block">
        <SidebarContent onNavigate={() => {}} />
      </aside>

      <header
        className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur md:hidden"
        inert={drawerOpen}
      >
        <Link to="/" className="flex items-center gap-2.5" aria-label="Meridian home">
          <Wordmark />
        </Link>
        <button
          ref={hamburgerRef}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls={DRAWER_ID}
          className="flex h-9 w-9 items-center justify-center rounded-md text-fg hover:bg-card2"
        >
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </header>

      <div className={cn('fixed inset-0 z-30 md:hidden', drawerOpen ? 'pointer-events-auto' : 'pointer-events-none')} inert={!drawerOpen}>
        <div
          className={cn('absolute inset-0 bg-overlay transition-opacity duration-200', drawerOpen ? 'opacity-100' : 'opacity-0')}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
        <aside
          id={DRAWER_ID}
          ref={drawerRef}
          aria-label="Navigation"
          className={cn(
            'absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-surface transition-transform duration-200 ease-out',
            // Shadow only while open — a closed, off-screen drawer would otherwise bleed a shadow onto the page edge.
            drawerOpen ? 'translate-x-0 shadow-pop' : '-translate-x-full',
          )}
        >
          <SidebarContent onNavigate={() => setDrawerOpen(false)} />
        </aside>
      </div>

      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-8" inert={drawerOpen}>
        {children}
      </main>
    </div>
  );
}
