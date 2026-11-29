import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { useAuth } from '../lib/auth/AuthContext';
import { fetchAccount, UnauthorizedError } from '../lib/api/account';
import { useAsync } from '../lib/useAsync';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/StateViews';
import { StatRow } from '../components/ui/Stat';
import { Address } from '../components/web3/Address';
import { WalletConnectButton } from '../components/WalletConnectButton';
import { BRAND } from '../lib/brand';

export function AccountPage() {
  const { session, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { publicKey } = useWallet();
  const token = session?.access_token;

  const account = useAsync((signal) => (token ? fetchAccount(token, signal) : Promise.resolve(null)), [token], { fallbackError: 'Failed to load account.' });

  useEffect(() => {
    if (!loading && !session) navigate('/login');
  }, [loading, session, navigate]);

  // An expired/revoked token: clear the local session and send the user to sign in again.
  useEffect(() => {
    if (account.rawError instanceof UnauthorizedError) {
      void signOut().then(() => navigate('/login'));
    }
  }, [account.rawError, signOut, navigate]);

  async function handleLogout() {
    await signOut();
    navigate('/login');
  }

  if (loading || account.status === 'loading' || !session) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading account">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full max-w-xl rounded-lg" />
      </div>
    );
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader title="Account" description={`Your ${BRAND.name} sign-in. Wallets are connected separately and never linked to this account.`} />

      {account.status === 'error' ? (
        <ErrorState title="Couldn't load your account" message={account.error} onRetry={account.retry} />
      ) : (
        <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
          <Card padding="lg" className="space-y-4">
            <h2 className="text-sm font-semibold text-fg">Profile</h2>
            <StatRow label="Signed in as" value={account.data?.email ?? session.user.email} />
            <Button variant="danger" size="sm" onClick={handleLogout}>
              Sign out
            </Button>
          </Card>
          <Card padding="lg" className="space-y-4">
            <h2 className="text-sm font-semibold text-fg">Wallet</h2>
            {publicKey ? <Address address={publicKey.toBase58()} label="Connected" /> : <p className="text-sm text-muted">No wallet connected.</p>}
            <div className="max-w-60">
              <WalletConnectButton />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
