import { useEffect, useRef, useState, type RefObject } from 'react';

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Marca o elemento quando entra na tela; com movimento reduzido já nasce visível. */
export function useInView<T extends Element>(once = true): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => prefersReducedMotion());
  useEffect(() => {
    const el = ref.current;
    if (!el || (once && seen)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          setSeen(true);
          if (once) observer.disconnect();
        } else if (!once) setSeen(false);
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once, seen]);
  return [ref, seen];
}
