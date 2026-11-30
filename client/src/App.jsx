import React, { useState, useEffect } from 'react';
import SvgDefs from './components/SvgDefs';
import LoadingScreen from './components/LoadingScreen';
import Header from './components/Header';
import Hero from './components/Hero';
import Services from './components/Services';
import Gallery from './components/Gallery';
import Reviews from './components/Reviews';
import Footer from './components/Footer';
import { Intro, WhyChoose, FinalCta } from './components/HomeSections';
import { setPageMeta, resetPageMeta } from './lib/seo';
import { STUDIO, WHATSAPP_NUMBER as STUDIO_WA } from './lib/studio';
import WhatsAppFab from './components/WhatsAppFab';
import { logoutAdmin, onUnauthorized, verifyAdminSession } from './lib/api';

// Dedicated Customer Pages
import ServicesPage from './pages/ServicesPage';
import WorkshopsPage from './pages/WorkshopsPage';
import ContactPage from './pages/ContactPage';
import BookingPage from './pages/BookingPage';
import NotFoundPage from './pages/NotFoundPage';

// Admin Views
import AdminLogin from './admin/AdminLogin';
import AdminDashboard from './admin/AdminDashboard';

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => {
    return window.location.pathname || '/';
  });

  const [isAdminRoute, setIsAdminRoute] = useState(() => {
    return window.location.pathname.startsWith('/admin') || window.location.hash === '#admin';
  });

  // The admin is only signed in once the server confirms the stored session token
  const [adminUser, setAdminUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Fast-boot: instantly initialize from localStorage to eliminate loading lag & default image flash
  const [siteSettings, setSiteSettings] = useState(() => {
    try {
      const cached = localStorage.getItem('nilavi_site_settings');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  // Only show preloader on first-ever visit when no cached settings exist
  const [isLoading, setIsLoading] = useState(() => {
    try {
      return !localStorage.getItem('nilavi_site_settings');
    } catch {
      return true;
    }
  });

  // Studio WhatsApp configuration
  const WHATSAPP_NUMBER = STUDIO_WA;

  // Load site settings (custom logo, hero image, service images)
  const fetchSettings = () => {
    return fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSiteSettings(data.data);
          try {
            localStorage.setItem('nilavi_site_settings', JSON.stringify(data.data));
          } catch {}
        }
        return data;
      })
      .catch(() => null);
  };

  // Instant Application Preloading without artificial delay
  useEffect(() => {
    let cancelled = false;

    // Safety timeout: never block UI for more than 1s under any network condition
    const safetyTimer = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, 1000);

    // Fetch fresh settings in background
    fetchSettings().finally(() => {
      if (!cancelled) {
        setIsLoading(false);
      }
    });

    // Prefetch all services in background so Services and Booking pages load instantaneously
    fetch('/api/services')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          try {
            localStorage.setItem('nilavi_services_data', JSON.stringify(res.data));
          } catch {}
        }
      })
      .catch(() => {});

    // Background verify admin session (non-blocking for customer view)
    verifyAdminSession().then(user => {
      if (!cancelled) {
        setAdminUser(user);
        setAuthChecked(true);
      }
      return user;
    }).catch(() => {
      if (!cancelled) setAuthChecked(true);
      return null;
    });

    onUnauthorized(() => setAdminUser(null));
    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      onUnauthorized(null);
    };
  }, []);

  // Listen to popstate for browser Back / Forward buttons & Hash changes
  useEffect(() => {
    const handleLocationChange = () => {
      const pathname = window.location.pathname || '/';
      const isAdm = pathname.startsWith('/admin') || window.location.hash === '#admin';
      setCurrentPath(pathname);
      setIsAdminRoute(isAdm);
      if (isAdm) {
        fetchSettings();
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Per-route SEO metadata (service pages set their own)
  useEffect(() => {
    if (isAdminRoute) return;
    if (currentPath === '/' || currentPath === '') {
      setPageMeta({
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'BeautySalon',
          name: STUDIO.legalName,
          telephone: STUDIO.phoneDisplay,
          image: siteSettings?.heroImageUrl || undefined,
          address: { '@type': 'PostalAddress', addressLocality: STUDIO.locality, addressRegion: STUDIO.region, addressCountry: STUDIO.country },
          areaServed: STUDIO.city,
          url: window.location.origin
        }
      });
    } else if (currentPath === '/contact') {
      setPageMeta({ title: 'Contact | Nilavee Beauty Studio, Periyanaickenpalayam, Coimbatore', description: 'Visit or contact Nilavee Aesthetics & Beauty Studio in Periyanaickenpalayam, Coimbatore. Call, WhatsApp or book online.' });
    } else if (currentPath === '/book-appointment' || currentPath === '/book') {
      setPageMeta({ title: 'Book an Appointment | Nilavee, Coimbatore', description: 'Request an appointment at Nilavee Aesthetics & Beauty Studio, Coimbatore. We will confirm your slot with you.' });
    } else if (!currentPath.startsWith('/services') && !currentPath.startsWith('/workshops')) {
      resetPageMeta();
    }
  }, [currentPath, isAdminRoute, siteSettings?.heroImageUrl]);

  // Custom client-side router navigation
  const navigateTo = (to) => {
    if (to.startsWith('/admin') || to === '#admin') {
      window.history.pushState(null, '', to);
      setCurrentPath('/admin');
      setIsAdminRoute(true);
      fetchSettings();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const [pathPart, hashPart] = to.split('#');
    // Route on the path only; any ?query (e.g. ?service=facial) stays in the URL for the page to read
    const targetPath = pathPart.split('?')[0] || '/';

    window.history.pushState(null, '', to);
    setCurrentPath(targetPath);
    setIsAdminRoute(false);

    if (hashPart) {
      setTimeout(() => {
        const el = document.getElementById(hashPart);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToSite = () => {
    navigateTo('/');
    fetchSettings();
  };

  const handleAdminLogout = () => {
    logoutAdmin();
    setAdminUser(null);
  };

  // Determine which page component to render
  const renderCustomerPage = () => {
    const path = currentPath;

    if (path === '/' || path === '') {
      return (
        <main id="top">
          <Hero heroImageUrl={siteSettings?.heroImageUrl} onNavigate={navigateTo} />
          <Intro imageUrl={siteSettings?.galleryImages?.[0]?.image} />
          <Services
            onNavigate={navigateTo}
            servicesImages={siteSettings?.servicesImages}
            serviceCategories={siteSettings?.serviceCategories}
          />
          <WhyChoose />
          <Gallery galleryImages={siteSettings?.galleryImages} />
          <Reviews />
          <FinalCta onNavigate={navigateTo} />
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
        />
      );
    }

    if (path === '/workshops' || path.startsWith('/workshops/')) {
      return (
        <WorkshopsPage onNavigate={navigateTo} currentPath={currentPath} whatsappNumber={WHATSAPP_NUMBER} />
      );
    }

    if (path === '/contact') {
      return (
        <ContactPage
          onNavigate={navigateTo}
          whatsappNumber={WHATSAPP_NUMBER}
        />
      );
    }

    if (path === '/book-appointment' || path === '/book') {
      return (
        <BookingPage
          onNavigate={navigateTo}
          whatsappNumber={WHATSAPP_NUMBER}
          serviceCategories={siteSettings?.serviceCategories}
          servicesImages={siteSettings?.servicesImages}
        />
      );
    }

    // 404 Fallback for unknown URLs
    return <NotFoundPage onNavigate={navigateTo} />;
  };

  return (
    <>
      <SvgDefs />

      {/* Luxury Preloader Screen */}
      <LoadingScreen
        isLoading={isLoading}
        logoSrc={siteSettings?.logoImageUrl || '/nilavi-gold-brand.png'}
      />

      {isAdminRoute ? (
        !authChecked ? null : adminUser ? (
          <AdminDashboard
            onLogout={handleAdminLogout}
            onBackToSite={handleBackToSite}
            whatsappNumber={WHATSAPP_NUMBER}
          />
        ) : (
          <AdminLogin
            onLoginSuccess={(user) => setAdminUser(user)}
            onBackToSite={handleBackToSite}
            logoText={siteSettings?.logoText || 'Nilavi'}
            logoImageUrl={siteSettings?.logoImageUrl || ''}
          />
        )
      ) : (
        <div className="site-wrapper">
          <Header
            logoText={siteSettings?.logoText || 'நிலவீ'}
            logoImageUrl={siteSettings?.logoImageUrl || ''}
            currentPath={currentPath}
            onNavigate={navigateTo}
          />

          {renderCustomerPage()}

          <Footer
            onNavigate={navigateTo}
            logoText={siteSettings?.logoText || 'நிலவீ'}
            logoImageUrl={siteSettings?.logoImageUrl || ''}
            serviceCategories={siteSettings?.serviceCategories}
          />

          <WhatsAppFab whatsappNumber={WHATSAPP_NUMBER} />
        </div>
      )}
    </>
  );
}
