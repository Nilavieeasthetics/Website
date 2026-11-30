import { useEffect, useMemo, useState } from 'react';

const CACHE_KEY = 'nilavi_services_data';

const readCache = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const norm = (v) => String(v || '').toLowerCase().trim();

export const formatPrice = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// Loads active services from the existing /api/services endpoint and attaches
// the category name and best available image. Nothing is invented: fields the
// admin has not configured stay empty.
export default function useServices(serviceCategories = [], servicesImages = {}) {
  const [raw, setRaw] = useState(readCache);
  const [loading, setLoading] = useState(() => readCache().length === 0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/services')
      .then((r) => r.json())
      .then((res) => {
        if (cancelled) return;
        if (res.success && Array.isArray(res.data)) {
          setRaw(res.data);
          setError(false);
          try { localStorage.setItem(CACHE_KEY, JSON.stringify(res.data)); } catch { /* storage unavailable */ }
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
