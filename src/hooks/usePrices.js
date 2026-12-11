import { useEffect, useRef, useState } from 'react';
import { getPrices } from '../lib/api.js';

// Polls the indicative spot feed (default 5s) and keeps the latest snapshot.
export function usePrices(pollMs = 5000) {
  const [prices, setPrices] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getPrices();
        if (!active) return;
        setPrices(data);
        setError(null);
      } catch (e) {
        if (active) setError(e);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    timer.current = window.setInterval(load, prices?.pollMs || pollMs);
    return () => {
      active = false;
      if (timer.current) window.clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollMs, prices?.pollMs]);

  return { prices, loading, error };
}
