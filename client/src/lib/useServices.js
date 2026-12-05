import { useEffect, useMemo, useState } from 'react';
import { readCachedServices, fetchServices } from './siteCache';

const norm = (v) => String(v || '').toLowerCase().trim();

export const formatPrice = (n) => (Number(n) === 0 ? 'Free' : `₹${Number(n || 0).toLocaleString('en-IN')}`);

// Loads active services from the shared siteCache (/api/services) and attaches
// the category name and best available image. Nothing is invented: fields the
// admin has not configured stay empty.
export default function useServices(serviceCategories = [], servicesImages = {}) {
  const [raw, setRaw] = useState(readCachedServices);
  const [loading, setLoading] = useState(() => readCachedServices().length === 0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchServices()
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data)) {
          setRaw(data);
          setError(false);
        } else {
          setError(true);
        }
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const services = useMemo(() => {
    const cats = Array.isArray(serviceCategories) ? serviceCategories : [];
    return raw
      .filter((s) => s.active !== false)
      .map((s) => {
        const key = norm(s.category);
        const cat = cats.find((c) => norm(c.id) === key || norm(c.name) === key);
        return {
          ...s,
          categoryId: cat?.id || s.category,
          categoryName: cat?.name || s.category || 'Treatment',
          imageUrl: s.image || cat?.image || servicesImages?.[s.category] || servicesImages?.[key] || ''
        };
      });
  }, [raw, serviceCategories, servicesImages]);

  return { services, loading, error };
}
