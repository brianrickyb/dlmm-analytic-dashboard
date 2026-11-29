import { Link, useLocation } from 'react-router-dom';
import { EmptyState } from '../components/ui/StateViews';
import { buttonClasses } from '../components/ui/Button';

export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className="page-enter py-10">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={<span className="font-mono text-sm font-bold">404</span>}
        title="This page doesn't exist"
        description={
          <>
            Nothing lives at <code className="tabular rounded bg-card2 px-1.5 py-0.5 text-xs text-fg">{pathname}</code>. It may have moved, or the link is
            mistyped.
          </>
        }
        action={
          <>
            <Link to="/pools" className={buttonClasses({ variant: 'primary' })}>
              Browse pools
            </Link>
            <Link to="/faq" className={buttonClasses({ variant: 'outline' })}>
              Read the FAQ
            </Link>
          </>
        }
      />
    </div>
  );
}
