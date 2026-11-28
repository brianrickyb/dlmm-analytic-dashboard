import type { ReactNode } from 'react';
import { Card } from './ui/Card';

/** Centered card shell shared by the login and sign-up pages. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="page-enter mx-auto flex max-w-sm flex-col gap-4 py-6 sm:py-12">
      <Card padding="lg">
        <h1 className="text-xl font-bold tracking-tight text-fg">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-sm text-muted">{subtitle}</p> : null}
        <div className="mt-5">{children}</div>
      </Card>
      {footer ? <p className="text-center text-sm text-muted">{footer}</p> : null}
    </div>
  );
}
