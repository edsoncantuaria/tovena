import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Faixa rolável do celular: seta e esmaecimento indicam que há mais etapas fora da tela. */
export function StageScroller({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): ReactNode {
  const track = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => {
      const left = element.scrollLeft > 4;
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 4;
      setMore((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, []);

  return (
    <div className="etapas-faixa" data-mais-antes={more.left} data-mais-depois={more.right}>
      <div className="etapas-cel" ref={track} role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
