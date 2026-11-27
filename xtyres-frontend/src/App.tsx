import { useEffect, useState } from 'react';
import { TranslationProvider } from './lib/i18n';
import { StorefrontProvider } from './lib/storefront';
import { CartProvider } from './lib/cart';
import { ReviewsProvider } from './lib/reviews';
import { Header } from './components/Header';
import { PrivacyProvider, ConsentedAnalytics } from './components/PrivacyControls';
import { PrivacyPage } from './pages/PrivacyPage';
import { MarketingPreferencesPage } from './pages/MarketingPreferencesPage';
import { Footer } from './components/Footer';
import { SeoHead } from './components/SeoHead';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ContactPage } from './pages/ContactPage';
import { AboutPage } from './pages/AboutPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ThankYouPage } from './pages/ThankYouPage';
import { NavigatePayload, NavigationOptions } from './lib/navigation';
import {
  AppRoute,
  buildRouteUrl,
  buildRouteFromNavigation,
  parseCurrentRoute,
  updateBrowserUrl,
} from './lib/router';

function genericTitle(route: AppRoute) {
  switch (route.page) {
    case 'privacy':
      return 'Confidențialitate - XTyres';
    case 'cookies':
      return 'Cookie-uri - XTyres';
    case 'marketing-preferences':
      return 'Preferințe marketing - XTyres';
    case 'products':
      return 'Catalog produse - XTyres';
    case 'product-detail':
      return 'Produs - XTyres';
    case 'contact':
      return 'Contacte - XTyres';
    case 'about':
      return 'Despre noi - XTyres';
    case 'cart':
      return 'Coș - XTyres';
    case 'checkout':
      return 'Finalizare comandă - XTyres';
    case 'thank-you':
      return 'Mulțumim - XTyres';
    default:
      return 'XTyres';
  }
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    const initial = parseCurrentRoute();
    if (initial.page === 'thank-you') updateBrowserUrl(initial, true);
    return initial;
  });

  useEffect(() => {
    const syncRouteFromUrl = () => {
      setRoute(parseCurrentRoute());
    };

    window.addEventListener('popstate', syncRouteFromUrl);

    return () => window.removeEventListener('popstate', syncRouteFromUrl);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.page, route.productId, route.productSlug, route.categorySlug, route.query]);

  useEffect(() => {
    updateBrowserUrl(route, true);
  }, [route]);

  const handleNavigate = (
    page: string,
    payload?: NavigatePayload,
    options?: NavigationOptions,
  ) => {
    const nextRoute = buildRouteFromNavigation(page, payload);

    setRoute(nextRoute);
    updateBrowserUrl(nextRoute, options?.replace);
  };

  const renderPage = () => {
    switch (route.page) {
      case 'products':
        return (
          <ProductsPage
            key={buildRouteUrl(route)}
            onNavigate={handleNavigate}
            initialCategorySlug={route.categorySlug}
            initialQuery={route.query}
            initialFilters={route.filters}
            initialSort={route.sort}
            initialPage={route.pageNumber}
            initialBrandIds={route.brandIds}
            initialPriceMin={route.priceMin}
            initialPriceMax={route.priceMax}
          />
        );
      case 'product-detail':
        return (
          <ProductDetailPage
            productId={route.productId}
            productSlug={route.productSlug}
            onNavigate={handleNavigate}
          />
        );
      case 'privacy':
        return <PrivacyPage />;
      case 'cookies':
        return <PrivacyPage cookies />;
      case 'marketing-preferences':
        return <MarketingPreferencesPage />;
      case 'contact':
        return <ContactPage onNavigate={handleNavigate} />;
      case 'about':
        return <AboutPage onNavigate={handleNavigate} />;
      case 'cart':
        return <CartPage onNavigate={handleNavigate} />;
      case 'checkout':
        return <CheckoutPage onNavigate={handleNavigate} />;
      case 'thank-you':
        return (
          <ThankYouPage
            onNavigate={handleNavigate}
            type={route.submissionType}
            reference={route.reference}
          />
        );
      default:
        return <HomePage onNavigate={handleNavigate} />;
    }
  };

  return (
    <TranslationProvider>
      <StorefrontProvider>
        <PrivacyProvider>
        <CartProvider>
          <ReviewsProvider>
            <ConsentedAnalytics path={buildRouteUrl(route)} />
            <SeoHead title={genericTitle(route)} />
            <div className="min-h-screen flex flex-col w-full bg-slate-50 font-sans">
              <Header onNavigate={handleNavigate} />
              {renderPage()}
              <Footer />
            </div>
          </ReviewsProvider>
        </CartProvider>
        </PrivacyProvider>
      </StorefrontProvider>
    </TranslationProvider>
  );
}
