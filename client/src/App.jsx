import React, { Suspense, lazy, useState, useEffect, useCallback, useMemo } from 'react';
import SvgDefs from './components/SvgDefs';
import Header from './components/Header';
import Hero from './components/Hero';
import Services from './components/Services';
import Gallery from './components/Gallery';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import WhatsAppFab from './components/WhatsAppFab';
import { Intro, WhyChoose, FinalCta } from './components/HomeSections';
import { setPageMeta, siteOrigin } from './lib/seo';
import { PAGES, businessLd, websiteLd, breadcrumbLd, ogImage } from './lib/seo-data';
import { resolveStudio } from './lib/studio';
import { logoutAdmin, onUnauthorized, verifyAdminSession, getAdminToken } from './lib/api';
import { readCachedSettings, fetchSettings as fetchCachedSettings, prefetchAllSiteData, invalidateSiteCache } from './lib/siteCache';

// Everything except the home page is split into its own file and preloaded
// immediately on startup so navigating between pages happens with zero delay.
const loaders = {
  services: () => import('./pages/ServicesPage'),
  workshops: () => import('./pages/WorkshopsPage'),
  contact: () => import('./pages/ContactPage'),
  booking: () => import('./pages/BookingPage'),
  registrationForm: () => import('./pages/RegistrationFormPage'),
  notFound: () => import('./pages/NotFoundPage'),
  adminLogin: () => import('./admin/AdminLogin'),
  adminDashboard: () => import('./admin/AdminDashboard')
};
const ServicesPage = lazy(loaders.services);
const WorkshopsPage = lazy(loaders.workshops);
const ContactPage = lazy(loaders.contact);
const BookingPage = lazy(loaders.booking);
const RegistrationFormPage = lazy(loaders.registrationForm);
const AdminLogin = lazy(loaders.adminLogin);
const AdminDashboard = lazy(loaders.adminDashboard);
const NotFoundPage = lazy(loaders.notFound);

const isAdminPath = (p) => p.startsWith('/admin') || window.location.hash === '#admin';

const Hold = () => <div style={{ minHeight: '70vh' }} aria-hidden="true" />;

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname || '/');
  const [isAdminRoute, setIsAdminRoute] = useState(() => isAdminPath(window.location.pathname));

  // The admin is signed in only once the server confirms the stored session token
  const [adminUser, setAdminUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(() => !getAdminToken());

  // Cached copy renders instantly; fresh copy replaces it in the background
  const [siteSettings, setSiteSettings] = useState(readCachedSettings);
  const studio = useMemo(() => resolveStudio(siteSettings), [siteSettings]);

  const fetchSettings = useCallback(() => {
    return fetchCachedSettings().then((data) => {
      if (data) setSiteSettings(data);
      return data ? { success: true, data } : null;
    });
  }, []);

  // Preload all public page chunks, API data, and images right on startup
  useEffect(() => {
    fetchSettings();
    if (isAdminPath(window.location.pathname)) return;
    prefetchAllSiteData();
    loaders.services();
    loaders.workshops();
    loaders.contact();
    loaders.booking();
    loaders.notFound();
  }, [fetchSettings]);

  // Only check the admin session when the admin area is opened
  useEffect(() => {
    if (!isAdminRoute || authChecked) return undefined;
    let cancelled = false;
    verifyAdminSession().then((user) => {
      if (cancelled) return;
      setAdminUser(user);
      setAuthChecked(true);
    });
    return () => { cancelled = true; };
  }, [isAdminRoute, authChecked]);

  useEffect(() => {
    onUnauthorized(() => setAdminUser(null));
    return () => onUnauthorized(null);
  }, []);

  // Browser back / forward and hash changes
  useEffect(() => {
    const handleLocationChange = () => {
      const pathname = window.location.pathname || '/';
      setCurrentPath(pathname);
      setIsAdminRoute(isAdminPath(pathname));
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Per-route SEO metadata (service and workshop pages set their own)
  useEffect(() => {
    if (isAdminRoute) {
      setPageMeta({ title: 'Studio Admin | Nilaviee', description: 'Private studio administration.', noindex: true });
      return;
    }
    const origin = siteOrigin();
    if (currentPath === '/' || currentPath === '') {
      setPageMeta({
        ...PAGES['/'],
        image: siteSettings?.heroImageUrl || undefined,
        path: '/',
        jsonLd: [businessLd(origin, { image: ogImage(siteSettings?.heroImageUrl, origin) || undefined, logo: ogImage(siteSettings?.logoImageUrl, origin) || undefined, studio }), websiteLd(origin)]
      });
    } else if (PAGES[currentPath] || (currentPath === '/book' && PAGES['/book-appointment'])) {
      const key = currentPath === '/book' ? '/book-appointment' : currentPath;
      setPageMeta({
        ...PAGES[key],
        path: key,
        jsonLd: breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: PAGES[key].title.split(' | ')[0], path: key }])
      });
    }
    // /services/:id, /workshops/:slug and unknown URLs set their own metadata
  }, [currentPath, isAdminRoute, siteSettings?.heroImageUrl, siteSettings?.logoImageUrl, studio]);
  // Client-side navigation
  const navigateTo = (to) => {
    if (to.startsWith('/admin') || to === '#admin') {
      window.history.pushState(null, '', to);
      setCurrentPath('/admin');
      setIsAdminRoute(true);
      window.scrollTo({ top: 0 });
      return;
    }

    const [pathPart, hashPart] = to.split('#');
    // Route on the path only; any ?query stays in the URL for the page to read
    const targetPath = pathPart.split('?')[0] || '/';

    window.history.pushState(null, '', to);
    setCurrentPath(targetPath);
    setIsAdminRoute(false);

    if (hashPart) {
      setTimeout(() => {
        const el = document.getElementById(hashPart);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        else window.scrollTo({ top: 0 });
      }, 50);
    } else {
      window.scrollTo({ top: 0 });
    }
  };

  const handleBackToSite = () => {
    invalidateSiteCache();
    navigateTo('/');
    fetchSettings();
    prefetchAllSiteData(true);
  };

  const handleAdminLogout = () => {
    logoutAdmin();
    setAdminUser(null);
  };

  const renderCustomerPage = () => {
    const path = currentPath;

    if (path === '/' || path === '') {
      return (
        <main id="top">
          <Hero heroImageUrl={siteSettings?.heroImageUrl} settings={siteSettings} studio={studio} onNavigate={navigateTo} />
          <Intro imageUrl={siteSettings?.galleryImages?.[0]?.image} studio={studio} />
          <Services
            onNavigate={navigateTo}
            servicesImages={siteSettings?.servicesImages}
            serviceCategories={siteSettings?.serviceCategories}
          />
          <WhyChoose />
          <Gallery galleryImages={siteSettings?.galleryImages} />
          <Testimonials />
          <FinalCta onNavigate={navigateTo} studio={studio} whatsappNumber={studio.whatsappNumber} />
        </main>
      );
    }

    if (path === '/services' || path.startsWith('/services/')) {
      return (
        <ServicesPage
          onNavigate={navigateTo}
          currentPath={currentPath}
          servicesImages={siteSettings?.servicesImages}
          serviceCategories={siteSettings?.serviceCategories}
          whatsappNumber={studio.whatsappNumber}
        />
      );
    }
    if (path === '/workshops' || path.startsWith('/workshops/')) {
      return <WorkshopsPage onNavigate={navigateTo} currentPath={currentPath} whatsappNumber={studio.whatsappNumber} />;
    }
    if (path === '/contact') {
      return <ContactPage onNavigate={navigateTo} studio={studio} whatsappNumber={studio.whatsappNumber} />;
    }
    if (path === '/book-appointment' || path === '/book') {
      return (
        <BookingPage
          onNavigate={navigateTo}
          whatsappNumber={studio.whatsappNumber}
          serviceCategories={siteSettings?.serviceCategories}
          servicesImages={siteSettings?.servicesImages}
        />
      );
    }
    if (path === '/registeration' || path === '/registration') {
      return <RegistrationFormPage />;
    }
    return <NotFoundPage onNavigate={navigateTo} />;
  };

  if (isAdminRoute) {
    return (
      <Suspense fallback={null}>
        {!authChecked ? null : adminUser ? (
          <AdminDashboard
            onLogout={handleAdminLogout}
            onBackToSite={handleBackToSite}
            whatsappNumber={studio.whatsappNumber}
          />
        ) : (
          <AdminLogin
            onLoginSuccess={(user) => setAdminUser(user)}
            onBackToSite={handleBackToSite}
            logoText={siteSettings?.logoText || 'Nilaviee'}
            logoImageUrl={siteSettings?.logoImageUrl || ''}
          />
        )}
      </Suspense>
    );
  }

  return (
    <>
      <SvgDefs />
      <div className="site-wrapper">
        <Header
          logoText={siteSettings?.logoText || 'நிலவீ'}
          logoSubtitle={siteSettings?.logoSubtitle !== undefined ? siteSettings.logoSubtitle : 'Aesthetics & Beauty Studio'}
          logoStyle={siteSettings?.logoStyle}
          logoImageUrl={siteSettings?.logoImageUrl || ''}
          studio={studio}
          currentPath={currentPath}
          onNavigate={navigateTo}
        />
        <Suspense fallback={<Hold />}>{renderCustomerPage()}</Suspense>
        <Footer
          onNavigate={navigateTo}
          logoText={siteSettings?.logoText || 'நிலவீ'}
          logoSubtitle={siteSettings?.logoSubtitle !== undefined ? siteSettings.logoSubtitle : 'Aesthetics & Beauty Studio'}
          logoStyle={siteSettings?.logoStyle}
          logoImageUrl={siteSettings?.logoImageUrl || ''}
          studio={studio}
          serviceCategories={siteSettings?.serviceCategories}
        />
        <WhatsAppFab whatsappNumber={studio.whatsappNumber} />
      </div>
    </>
  );
}
