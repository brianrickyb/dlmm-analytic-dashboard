import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Input';
import { EmptyState } from '../components/ui/StateViews';

const MIN_PASSWORD = 6;

export function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return;
    setSubmitting(true);
    setError(null);
    const { error, needsConfirmation } = await signUp(email, password);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    if (needsConfirmation) {
      setConfirmationSent(true);
      return;
    }
    navigate('/account');
  }

  if (confirmationSent) {
    return (
      <div className="page-enter mx-auto max-w-md py-12">
        <h1 className="sr-only">Check your email</h1>
        <EmptyState
          icon={
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          }
          title="Check your email"
          description={
            <>
              We sent a confirmation link to <span className="font-semibold text-fg">{email}</span>. Confirm it, then sign in.
            </>
          }
          action={
            <Link to="/login" className="text-sm font-semibold text-accent hover:underline">
              Go to sign in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle="Optional — you can browse pools and connect a wallet without one."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email">
          {({ id }) => <Input id={id} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />}
        </Field>
        <Field label="Password" hint={`At least ${MIN_PASSWORD} characters.`} error={passwordTooShort ? `Use at least ${MIN_PASSWORD} characters.` : undefined}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              type="password"
              required
              minLength={MIN_PASSWORD}
              autoComplete="new-password"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {error ? (
          <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" size="lg" block loading={submitting} disabled={passwordTooShort}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}
