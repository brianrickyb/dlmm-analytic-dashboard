import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useTheme } from '../lib/theme/ThemeContext';
import { WalletConnectButton } from './WalletConnectButton';
import { NetworkBadge } from './web3/Network';
import { cn } from './ui/cn';
import { Wordmark } from './BrandMark';
import { BRAND } from '../lib/brand';
import { Badge } from './ui/Badge';
import { useFocusTrap } from './ui/useFocusTrap';
import { DemoBanner } from './portfolio/DemoBanner';
import { MD_UP, useMediaQuery } from '../lib/useMediaQuery';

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

interface NavGroup {
  label: string;
  links: NavLinkDef[];
  /** Secondary, research-grade area — visibly marked so it never reads as the core product. */
  experimental?: boolean;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    links: [
      {
        to: '/',
        label: 'Copilot',
        match: [],
        icon: icon(
          <>
            <path d="M3 11.5 12 4l9 7.5" />
            <path d="M5.5 10v10h13V10M9 20v-6h6v6" />
          </>,
        ),
      },
      {
        to: '/pools',
        label: 'Pools',
        match: ['/pools'],
        icon: icon(
          <>
            <ellipse cx="12" cy="6" rx="8" ry="3" />
            <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
            <path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
          </>,
        ),
      },
      {
        to: '/positions',
        label: 'Positions',
        match: [],
        icon: icon(
          <>
            <path d="M4 5h16v14H4z" />
            <path d="M8 15V9m4 6V7m4 8v-4" />
          </>,
        ),
      },
      {
        to: '/alerts',
        label: 'Alerts',
        match: [],
        icon: icon(
          <>
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </>,
        ),
      },
    ],
  },
  {
    label: 'Labs',
    experimental: true,
    links: [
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
      { to: '/screener', label: 'Screener', match: [], icon: icon(<path d="M18 20V10M12 20V4M6 20v-6" />) },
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
        active ? 'bg-card2 font-semibold text-fg shadow-[inset_2px_0_0_var(--accent)]' : 'font-medium text-muted hover:bg-card2 hover:text-fg',
      )}
    >
      {linkIcon ? <span className={cn('shrink-0 transition-colors', active ? 'text-accent' : 'text-muted group-hover:text-fg')}>{linkIcon}</span> : null}
      <span className={cn('min-w-0 flex-1', truncate && 'truncate')}>{label}</span>
    </Link>
  );
}

/** Phone navigation: core destinations always one tap away; everything else behind "More". */
function BottomTabs({ onMore, moreExpanded }: { onMore: () => void; moreExpanded: boolean }) {
  const { pathname } = useLocation();
  const core = NAV_GROUPS[0].links;
  const moreActive = !core.some((l) => isNavActive(pathname, l));
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-20 grid h-[var(--tabbar-h)] grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {core.map((link) => {
        const active = isNavActive(pathname, link);
        return (
          <Link
            key={link.to}
            to={link.to}
            aria-current={active ? 'page' : undefined}
            className={cn('flex flex-col items-center justify-center gap-1 text-[11px] font-semibold', active ? 'text-accent' : 'text-muted')}
          >
            {link.icon}
            {link.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        aria-expanded={moreExpanded}
        aria-controls={DRAWER_ID}
        className={cn('flex flex-col items-center justify-center gap-1 text-[11px] font-semibold', moreActive ? 'text-accent' : 'text-muted')}
      >
        {icon(<path d="M5 12h.01M12 12h.01M19 12h.01" />)}
        More
      </button>
    </nav>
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
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col px-3 py-4">
      <Link to="/" onClick={onNavigate} className="mb-5 flex items-center gap-2.5 rounded-md px-1.5 py-1" aria-label={`${BRAND.name} home`}>
        <Wordmark />
      </Link>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 flex items-center gap-2 px-2.5">
              {group.experimental ? (
                <Link to="/labs" onClick={onNavigate} className="text-2xs font-bold uppercase tracking-[0.13em] text-faint hover:text-fg">
                  {group.label}
                </Link>
              ) : (
                <p className="text-2xs font-bold uppercase tracking-[0.13em] text-faint">{group.label}</p>
              )}
              {group.experimental ? <Badge variant="warning">Experimental</Badge> : null}
            </div>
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
            <SidebarLink
              to="/settings"
              label="Settings"
              active={pathname === '/settings' || pathname === '/account' || pathname === '/login' || pathname === '/signup'}
              onNavigate={onNavigate}
              icon={icon(
                  <>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
                  </>,
                )}
            />
          </div>
          <ThemeToggle />
        </div>
        <WalletConnectButton />
      </div>
    </div>
  );
}

const noop = () => {};

export function Layout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const drawerRef = useRef<HTMLElement>(null);
  const closeDrawer = () => setDrawerOpen(false);

  // Close the drawer on navigation.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Scroll to top on route change — otherwise a long page leaves the next one mid-scroll.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Only one navigation tree is mounted at a time (desktop sidebar or mobile drawer), so wallet,
  // auth and route changes don't re-render a hidden copy of the sidebar.
  const desktop = useMediaQuery(MD_UP);

  // Growing past the breakpoint while the drawer is open must not leave inert/scroll-lock behind.
  useEffect(() => {
    if (desktop) setDrawerOpen(false);
  }, [desktop]);

  useFocusTrap(drawerRef, drawerOpen, closeDrawer);

  return (
    <div className="min-h-screen md:pl-60">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {desktop ? (
        <aside className="fixed inset-y-0 left-0 z-20 w-60 border-r border-line bg-surface">
          <SidebarContent onNavigate={noop} />
        </aside>
      ) : (
        <>
          <header className="sticky top-0 z-20 flex h-[var(--header-h)] items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur" inert={drawerOpen}>
            <Link to="/" className="flex items-center gap-2.5" aria-label={`${BRAND.name} home`}>
              <Wordmark />
            </Link>
            <button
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

          <div className={cn('fixed inset-0 z-30', drawerOpen ? 'pointer-events-auto' : 'pointer-events-none')} inert={!drawerOpen}>
            <div
              className={cn('absolute inset-0 bg-overlay transition-opacity duration-200', drawerOpen ? 'opacity-100' : 'opacity-0')}
              onClick={closeDrawer}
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
              <SidebarContent onNavigate={closeDrawer} />
            </aside>
          </div>
          <BottomTabs onMore={() => setDrawerOpen(true)} moreExpanded={drawerOpen} />
        </>
      )}

      <DemoBanner />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-[var(--gutter)] pt-6 pb-[calc(var(--tabbar-h)+1.5rem)] focus:outline-none sm:pt-8 md:pb-8" inert={drawerOpen}>
        {children}
      </main>
    </div>
  );
}
