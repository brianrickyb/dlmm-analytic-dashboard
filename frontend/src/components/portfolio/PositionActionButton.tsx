import { useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import type { PositionView } from '../../lib/copilot';
import { useDemo } from '../../lib/demo';
import { formatTokenAmount } from '../../lib/format';
import { usePositionAction, type PositionAction } from '../../lib/usePositionAction';
import { explorerUrl } from '../../lib/solana/explorer';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SegmentedControl } from '../ui/SegmentedControl';
import { DevnetGuard } from '../web3/Network';
import { ComingSoonButton } from './ComingSoon';

export function PositionActionButton({ action, view, owner, isDemo }: { action: PositionAction; view: PositionView; owner?: string; isDemo: boolean }) {
  const demo = useDemo();
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const [percent, setPercent] = useState<'25' | '50' | '100'>('25');
  const [close, setClose] = useState(false);
  const allowed = !isDemo && !demo.enabled && Boolean(owner && wallet.connected && wallet.publicKey?.toBase58() === owner);
  const flow = usePositionAction(allowed, owner);
  const label = action === 'claim' ? 'Claim fees' : 'Withdraw';
  const unit = view.quoteSymbol ?? 'token Y (quote)';
  const { position } = view;

  if (isDemo || demo.enabled) return <ComingSoonButton reason="Demo positions are sample data. Connect a wallet with a devnet position to transact.">{label}</ComingSoonButton>;

  return <>
    <Button variant={action === 'claim' ? 'outline' : 'ghost'} disabled={!allowed || flow.busy} onClick={() => { flow.reset(); setPercent('25'); setClose(false); setOpen(true); }}>{label}</Button>
    <Modal open={open} onClose={() => { if (!flow.busy) setOpen(false); }} title={label} description={view.label}>
      <DevnetGuard title="Devnet only">
        <div className="space-y-4 p-3">
          {action === 'claim' ? <>
            <p className="text-sm text-fg">Estimated fees: <strong>{formatTokenAmount(position.unclaimedFees.valueInQuote)} {unit}</strong></p>
            <p className="text-xs text-muted">Fees are received as token X and token Y, not swapped into the quote token. The value shown uses the current pool price.</p>
          </> : <>
            <fieldset disabled={flow.busy || flow.settled} className="space-y-3">
              <legend className="mb-2 text-sm text-fg">Amount to withdraw</legend>
              <SegmentedControl label="Withdrawal percentage" value={percent} options={[{ value: '25', label: '25%' }, { value: '50', label: '50%' }, { value: '100', label: '100%' }]} onChange={(value) => { setPercent(value); if (value !== '100') setClose(false); }} />
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-muted">Token X</dt><dd aria-label="Token X preview" className="tabular text-fg">{formatTokenAmount(position.liquidity.xAmount * Number(percent) / 100)}</dd></div>
                <div><dt className="text-muted">Token Y</dt><dd aria-label="Token Y preview" className="tabular text-fg">{formatTokenAmount(position.liquidity.yAmount * Number(percent) / 100)}</dd></div>
              </dl>
              <label className="flex items-start gap-2 text-sm text-fg"><input type="checkbox" checked={close} disabled={percent !== '100'} onChange={(e) => setClose(e.target.checked)} className="mt-1 accent-accent" />Claim fees and close position</label>
              <p className="text-xs text-muted">Closing is available only at 100%. Otherwise, your position stays open.</p>
            </fieldset>
            <p className="text-xs text-muted">Estimated token amounts from your current position, excluding fees. Pool activity, rounding and token transfer fees can change what you receive. Closing also claims available fees and rewards.</p>
          </>}
          <p className="text-xs text-muted">Each transaction needs your approval and a devnet SOL network fee. If several are needed, they run in order and may partially complete.</p>
          {!allowed ? <p role="alert" className="text-sm text-danger">Wallet or portfolio changed. Close this dialog and refresh your positions.</p> : null}
          {flow.message ? <p role="status" className="text-sm text-fg">{flow.message}</p> : null}
          {flow.signatures.length ? <ul className="space-y-1 text-xs text-accent">{flow.signatures.map((signature, index) => <li key={`${signature}:${index}`}><a href={explorerUrl('tx', signature)} target="_blank" rel="noopener noreferrer">Transaction {index + 1} on Solscan ↗</a></li>)}</ul> : null}
          {!flow.settled ? <Button block loading={flow.busy} disabled={!allowed || !wallet.signTransaction} onClick={() => {
            if (owner) void flow.run(action, { poolAddress: position.poolAddress, positionAddress: position.positionAddress, userPublicKey: owner }, { bps: Number(percent) * 100, claimAndClose: percent === '100' && close });
          }}>{flow.busy ? flow.progress : `Confirm ${action === 'claim' ? 'claim' : 'withdrawal'}`}</Button> : <Button block variant="outline" onClick={() => setOpen(false)}>Close and review positions</Button>}
        </div>
      </DevnetGuard>
    </Modal>
  </>;
}
