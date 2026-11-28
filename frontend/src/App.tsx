import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { WalletContextProvider } from './lib/wallet/WalletContextProvider';
import { PositionsRefreshProvider } from './lib/positionsRefresh';
import { AuthProvider } from './lib/auth/AuthContext';
import { ThemeProvider } from './lib/theme/ThemeContext';
import { ToastProvider } from './lib/toast/ToastContext';
import { Toaster } from './components/ui/Toaster';
import { Layout } from './components/Layout';
import { PoolListPage } from './pages/PoolListPage';
import { Skeleton, SkeletonTiles } from './components/ui/Skeleton';

// Route-level code splitting: wallet adapters + recharts are heavy, and bundling
// every page eagerly produced a >500kB minified chunk. The home page stays eager
// (first paint / LCP); everything else loads on navigation.
const PoolDetailPage = lazy(() => import('./pages/PoolDetailPage').then((m) => ({ default: m.PoolDetailPage })));
const NewsPage = lazy(() => import('./pages/NewsPage').then((m) => ({ default: m.NewsPage })));
const ScreenerPage = lazy(() => import('./pages/ScreenerPage').then((m) => ({ default: m.ScreenerPage })));
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const SignupPage = lazy(() => import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const MyPositionsPage = lazy(() => import('./pages/MyPositionsPage').then((m) => ({ default: m.MyPositionsPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const MarketSignalPage = lazy(() => import('./pages/MarketSignalPage').then((m) => ({ default: m.MarketSignalPage })));

// Shaped like a typical page (header, stat strip, panel) so lazy routes don't flash a blank screen.
function PageFallback() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <SkeletonTiles count={3} />
      <Skeleton className="h-72 w-full rounded-lg" />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <WalletContextProvider>
          <PositionsRefreshProvider>
            <AuthProvider>
              <Layout>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<PoolListPage />} />
                    <Route path="/pools/:poolId" element={<PoolDetailPage />} />
                    <Route path="/news" element={<NewsPage />} />
                    <Route path="/screener" element={<ScreenerPage />} />
                    <Route path="/faq" element={<FaqPage />} />
                    <Route path="/signup" element={<SignupPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/account" element={<AccountPage />} />
                    <Route path="/positions" element={<MyPositionsPage />} />
                    <Route path="/markets" element={<MarketSignalPage />} />
                    <Route path="/markets/:symbol" element={<MarketSignalPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </Layout>
            </AuthProvider>
          </PositionsRefreshProvider>
        </WalletContextProvider>
        <Toaster />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
