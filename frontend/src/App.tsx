import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { WalletContextProvider } from './lib/wallet/WalletContextProvider';
import { PositionsRefreshProvider } from './lib/positionsRefresh';
import { AuthProvider } from './lib/auth/AuthContext';
import { ThemeProvider } from './lib/theme/ThemeContext';
import { DemoProvider } from './lib/demo';
import { SettingsProvider } from './lib/settings';
import { ToastProvider } from './lib/toast/ToastContext';
import { Toaster } from './components/ui/Toaster';
import { Layout } from './components/Layout';
import { CopilotPage } from './pages/CopilotPage';
import { Skeleton, SkeletonTiles } from './components/ui/Skeleton';

// Route-level code splitting: wallet adapters + recharts are heavy, and bundling
// every page eagerly produced a >500kB minified chunk. The home page stays eager
// (first paint / LCP) — that's Copilot now; everything else loads on navigation.
const PoolListPage = lazy(() => import('./pages/PoolListPage').then((m) => ({ default: m.PoolListPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const LabsPage = lazy(() => import('./pages/LabsPage').then((m) => ({ default: m.LabsPage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage })));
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
      <SettingsProvider>
      <ToastProvider>
        <WalletContextProvider>
          <PositionsRefreshProvider>
            <AuthProvider>
              <DemoProvider>
                <Layout>
                  <Suspense fallback={<PageFallback />}>
                    <Routes>
                      <Route path="/" element={<CopilotPage />} />
                      <Route path="/pools" element={<PoolListPage />} />
                      <Route path="/alerts" element={<AlertsPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/labs" element={<LabsPage />} />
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
              </DemoProvider>
            </AuthProvider>
          </PositionsRefreshProvider>
        </WalletContextProvider>
        <Toaster />
      </ToastProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}

export default App;
