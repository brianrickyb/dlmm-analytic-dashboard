import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../lib/settings';
import { useDemo } from '../lib/demo';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { BRAND } from '../lib/brand';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { HealthRing } from './portfolio/HealthRing';
import { PriceRangeBar } from './portfolio/PriceRangeBar';
import { cn } from './ui/cn';

const STEPS = [
  {
    title: `Welcome to ${BRAND.name}`,
    body: 'Providing liquidity on Meteora DLMM earns fees only while the price stays inside the range you pick. Binwise helps you pick that range and tells you when a position needs attention.',
  },
  {
    title: 'Your range is everything',
    body: 'Inside the range, your liquidity trades and earns fees. Once price moves outside it, the position stops earning until price comes back — or you move the range.',
  },
  {
    title: 'Range Health, at a glance',
    body: 'Each position gets a 0–100 score: 100 when price is centred, 50 at an edge, under 40 once it has left the range. Copilot sorts what needs attention first.',
  },
] as const;

/** First-visit, three-step introduction. Dismissing it at any point counts as done. */
export function Onboarding() {
  const { settings, update } = useSettings();
  const demo = useDemo();
  const walletModal = useWalletModal();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  if (settings.onboardingDone) return null;

  const finish = () => update({ onboardingDone: true });
  const last = step === STEPS.length; // the "get started" screen after the three explanations

  return (
    <Modal
      open
      onClose={finish}
      title={last ? 'How would you like to start?' : STEPS[step].title}
      description={last ? 'You can change your mind any time.' : `Step ${step + 1} of ${STEPS.length}`}
      className="max-w-md"
    >
      {!last ? (
        <>
          <p className="text-sm leading-relaxed text-muted">{STEPS[step].body}</p>
          <div className="mt-5 rounded-lg border border-line bg-card2 p-4" aria-hidden="true">
            {step === 0 ? (
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="text-muted">Pick a range</span>
                <span className="text-faint">→</span>
                <span className="text-muted">Earn fees</span>
                <span className="text-faint">→</span>
                <span className="text-muted">Get alerted</span>
              </div>
            ) : step === 1 ? (
              <div className="space-y-6">
                <PriceRangeBar lower={90} upper={110} current={101} />
                <PriceRangeBar lower={90} upper={110} current={118} />
              </div>
            ) : (
              <div className="flex items-center justify-around">
                <HealthRing score={96} tier="strong" />
                <HealthRing score={62} tier="watch" />
                <HealthRing score={22} tier="action" />
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <Button
            variant="primary"
            block
            onClick={() => {
              finish();
              walletModal.open();
            }}
          >
            Connect my wallet
          </Button>
          <Button
            variant="outline"
            block
            onClick={() => {
              finish();
              demo.enable();
            }}
          >
            Explore with demo data
          </Button>
          <Button
            variant="ghost"
            block
            onClick={() => {
              finish();
              navigate('/pools');
            }}
          >
            Just browse pools
          </Button>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between">
        <div className="flex gap-1.5" aria-hidden="true">
          {[...STEPS, null].map((_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-all', i === step ? 'w-5 bg-accent' : 'w-1.5 bg-line2')} />
          ))}
        </div>
        <div className="flex gap-2">
          {step > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={finish}>
              Skip
            </Button>
          )}
          {!last ? (
            <Button size="sm" variant="primary" onClick={() => setStep((s) => s + 1)}>
              Next
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
