import React, { useEffect, useState } from 'react';
import { AccountingPortal } from './components/accounting/AccountingPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { LoginPage } from './components/auth/LoginPage';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Footer } from './components/common/Footer';
import { Header } from './components/common/Header';
import { OrderRequestPage } from './components/orders/OrderRequestPage';
import { OrderTrackingPage } from './components/orders/OrderTrackingPage';
import { AboutPage } from './components/public/AboutPage';
import { ContactPage } from './components/public/ContactPage';
import { FaqAndTestimonialsPage } from './components/public/FaqAndTestimonialsPage';
import { FormationsPage } from './components/public/FormationsPage';
import { GuidesPage } from './components/public/GuidesPage';
import { HomePage } from './components/public/HomePage';
import { NewsPage } from './components/public/NewsPage';
import { PricingPage } from './components/public/PricingPage';
import { ProjectsPage } from './components/public/ProjectsPage';
import { ServicesPage } from './components/public/ServicesPage';
import { ShopPage } from './components/public/ShopPage';
import { AuthProvider } from './context/AuthContext';
import { PublicDataProvider } from './context/PublicDataContext';
import { QuoteCartProvider } from './context/QuoteCartContext';
import { ToastProvider } from './context/ToastContext';
import type { PageRoute } from './types';

function readRouteFromHash(): PageRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as PageRoute;
  const valid: PageRoute[] = [
    'home',
    'about',
    'shop',
    'services',
    'formations',
    'projects',
    'news',
    'pricing',
    'guides',
    'faq',
    'contact',
    'order',
    'tracking',
    'login',
    'admin',
    'accounting',
  ];
  return valid.includes(hash) ? hash : 'home';
}

function AppContent() {
  const [route, setRoute] = useState<PageRoute>(readRouteFromHash);
  const [presetCategory, setPresetCategory] = useState<string | undefined>();
  const [presetTitle, setPresetTitle] = useState<string | undefined>();
  const [trackRef, setTrackRef] = useState<string | undefined>();

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (nextRoute: PageRoute, cat?: string, title?: string) => {
    setPresetCategory(cat);
    setPresetTitle(title);
    setRoute(nextRoute);
    window.location.hash = nextRoute === 'home' ? '' : `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackRef = (refCode: string) => {
    setTrackRef(refCode);
    setRoute('tracking');
    window.location.hash = '#/tracking';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isPrivateWorkspace = route === 'accounting' || route === 'admin' || route === 'login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {!isPrivateWorkspace && <Header currentRoute={route} onNavigate={(r) => navigate(r)} />}

      <main className="flex-1">
        {route === 'home' && <HomePage onNavigate={navigate} />}
        {route === 'about' && <AboutPage onNavigate={(r) => navigate(r)} />}
        {route === 'shop' && <ShopPage onNavigate={navigate} />}
        {route === 'services' && <ServicesPage onNavigate={navigate} />}
        {route === 'formations' && <FormationsPage />}
        {route === 'projects' && <ProjectsPage onNavigate={(r) => navigate(r)} />}
        {route === 'news' && <NewsPage />}
        {route === 'pricing' && <PricingPage onNavigate={navigate} />}
        {route === 'guides' && <GuidesPage onNavigate={(r) => navigate(r)} />}
        {route === 'faq' && <FaqAndTestimonialsPage />}
        {route === 'contact' && <ContactPage />}
        {route === 'order' && (
          <OrderRequestPage
            presetCategory={presetCategory}
            presetTitle={presetTitle}
            onNavigate={(r) => navigate(r)}
            onTrackRef={handleTrackRef}
          />
        )}
        {route === 'tracking' && <OrderTrackingPage initialRef={trackRef} />}
        {route === 'login' && <LoginPage onNavigate={(r) => navigate(r)} />}
        {route === 'admin' && <AdminPortal onNavigate={(r) => navigate(r)} />}
        {route === 'accounting' && <AccountingPortal onNavigate={(r) => navigate(r)} />}
      </main>

      {!isPrivateWorkspace && <Footer onNavigate={(r) => navigate(r)} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <PublicDataProvider>
            <QuoteCartProvider>
              <AppContent />
            </QuoteCartProvider>
          </PublicDataProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
