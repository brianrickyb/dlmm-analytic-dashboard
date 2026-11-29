import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { useTheme } from '../lib/theme/ThemeContext';
import { useSettings, SLIPPAGE_LIMITS } from '../lib/settings';
import { useDemo } from '../lib/demo';
import { useAuth } from '../lib/auth/AuthContext';
import { WALLET_CLUSTER, clusterLabel } from '../lib/solana/cluster';
import { BRAND } from '../lib/brand';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Field, Input } from '../components/ui/Input';
import { Button, buttonClasses } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Address } from '../components/web3/Address';
import { WalletConnectButton } from '../components/WalletConnectButton';

const SLIPPAGE_PRESETS = [
  { value: '50', label: '0.5%' },
  { value: '100', label: '1%' },
  { value: '200', label: '2%' },
];

/** One settings row: title + explanation on the left, the control on the right. */
function Row({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        <p className="text-sm font-semibold text-fg">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { settings, update, resetAll } = useSettings();
  const demo = useDemo();
  const { publicKey } = useWallet();
  const { session, signOut } = useAuth();
  const [customSlippage, setCustomSlippage] = useState(() => (settings.slippageBps / 100).toString());
  const [cleared, setCleared] = useState(false);

  const preset = SLIPPAGE_PRESETS.find((p) => Number(p.value) === settings.slippageBps)?.value;

  function commitCustomSlippage(raw: string) {
    setCustomSlippage(raw);
    const pct = Number(raw);
    if (Number.isFinite(pct) && pct > 0) update({ slippageBps: Math.round(pct * 100) });
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description={`${BRAND.name} is wallet-first: there's no account to create. These preferences are stored in this browser only.`}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <div className="space-y-4">
          <Card padding="lg">
            <CardHeader title="Appearance" />
            <Row title="Theme" description="Dark is easier on the eyes for long sessions; light works better in bright rooms.">
              <SegmentedControl
                label="Theme"
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
              />
            </Row>
          </Card>

          <Card padding="lg">
            <CardHeader title="Transactions" subtitle={`Applies to transactions you sign in ${BRAND.name} (Solana ${clusterLabel(WALLET_CLUSTER)}).`} />
            <Row
              title="Max slippage"
              description="If the price moves more than this between preview and confirmation, the transaction fails instead of filling at a worse price."
            >
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                  label="Max slippage"
                  value={preset}
                  onChange={(v) => {
                    update({ slippageBps: Number(v) });
                    setCustomSlippage((Number(v) / 100).toString());
                  }}
                  options={SLIPPAGE_PRESETS}
                />
                <div className="w-28">
                  <Input
                    aria-label="Custom max slippage percent"
                    mono
                    inputMode="decimal"
                    suffix="%"
                    value={customSlippage}
                    onChange={(e) => commitCustomSlippage(e.target.value)}
                  />
                </div>
              </div>
              {settings.slippageBps > 300 ? (
                <p className="mt-2 text-xs text-warn sm:text-right">High slippage — you may get a noticeably worse price.</p>
              ) : null}
              <p className="mt-1 text-xs text-faint sm:text-right">
                Allowed {SLIPPAGE_LIMITS.min / 100}%–{SLIPPAGE_LIMITS.max / 100}%
              </p>
            </Row>
          </Card>

          <Card padding="lg">
            <CardHeader title="Range Planner" />
            <Row title="Default deposit for estimates" description="The starting amount used for the Range Planner's fee estimate on every pool.">
              <div className="w-40">
                <Field label="Deposit">
                  {({ id }) => (
                    <Input
                      id={id}
                      mono
                      inputMode="decimal"
                      suffix="USD"
                      defaultValue={settings.plannerDepositUsd}
                      onChange={(e) => {
                        const v = Number(e.target.value.replace(/,/g, ''));
                        if (Number.isFinite(v) && v >= 0) update({ plannerDepositUsd: v });
                      }}
                    />
                  )}
                </Field>
              </div>
            </Row>
          </Card>

          <Card padding="lg">
            <CardHeader title="Getting started" />
            <Row title="Welcome guide" description="The three-step introduction shown on your first visit.">
              <Button variant="outline" onClick={() => update({ onboardingDone: false })} disabled={!settings.onboardingDone}>
                {settings.onboardingDone ? 'Show it again' : 'Will show on Copilot'}
              </Button>
            </Row>
            <Row title="Demo data" description="Explore Copilot and Positions with a clearly-labelled sample portfolio.">
              <Button variant="outline" onClick={demo.enabled ? demo.disable : demo.enable}>
                {demo.enabled ? 'Turn off demo' : 'Turn on demo'}
              </Button>
            </Row>
          </Card>
        </div>

        <div className="space-y-4">
          <Card padding="lg">
            <CardHeader title="Wallet" subtitle="Your wallet is your identity here." />
            {publicKey ? <Address address={publicKey.toBase58()} label="Connected" className="mb-3" /> : <p className="mb-3 text-sm text-muted">No wallet connected.</p>}
            <WalletConnectButton />
          </Card>

          <Card padding="lg">
            <CardHeader title="Email" subtitle="Optional" actions={<Badge variant="neutral">For alerts</Badge>} />
            {session ? (
              <>
                <p className="text-sm text-fg">
                  Signed in as <span className="font-semibold">{session.user.email}</span>
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-muted">
                  You don&apos;t need an account to use {BRAND.name}. An email sign-in will only be used to deliver alerts once they launch.
                </p>
                <Link to="/login" className={buttonClasses({ variant: 'outline', size: 'sm', className: 'mt-3' })}>
                  Sign in with email
                </Link>
              </>
            )}
          </Card>

          <Card padding="lg">
            <CardHeader title="Data in this browser" />
            <p className="text-sm leading-relaxed text-muted">Settings, theme, demo mode and cached token logos are stored locally. Nothing here is sent to a server.</p>
            <Button
              variant="danger"
              size="sm"
              className="mt-3"
              onClick={() => {
                resetAll();
                demo.disable();
                setCleared(true);
              }}
            >
              Reset all preferences
            </Button>
            {cleared ? (
              <p role="status" className="mt-2 text-xs text-positive">
                Preferences reset to defaults.
              </p>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
