import { useEffect } from 'react';

// Reveals elements tagged with `data-reveal` as they scroll into view by adding
// the `is-visible` class (see the [data-reveal] rules in styles.css). Each
// element is unobserved once it has appeared, so the reveal runs at most once.
// Honours prefers-reduced-motion by showing everything immediately.
export function useScrollReveal(deps = []) {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return undefined;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      // Fire as soon as an element's top edge crosses into the lower 88% of the
      // viewport — robust regardless of how tall the element is.
      { threshold: 0, rootMargin: '0px 0px -12% 0px' },
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
