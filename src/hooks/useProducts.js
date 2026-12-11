import { useEffect, useState } from 'react';
import { getProducts } from '../lib/api.js';

export function useProducts(metal) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getProducts(metal)
      .then((d) => {
        if (active) setProducts(d.products || []);
      })
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [metal]);

  return { products, loading, error };
}
