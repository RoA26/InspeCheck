"use client";
// Caja para tablas que no caben en el teléfono: se desplazan de lado dentro de
// la caja (la página no se ensancha) y un degradado en el borde avisa que hay
// más columnas a la derecha.
import { useEffect, useRef, useState, type ReactNode } from "react";

export default function TablaDesplazable({ children, className = "" }: { children: ReactNode; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const [masDerecha, setMasDerecha] = useState(false);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setMasDerecha(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    if (el.firstElementChild) observador.observe(el.firstElementChild);
    el.addEventListener("scroll", medir, { passive: true });
    return () => {
      observador.disconnect();
      el.removeEventListener("scroll", medir);
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      <div ref={caja} className="overflow-x-auto overscroll-x-contain">
        {children}
      </div>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent transition-opacity print:hidden ${
          masDerecha ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
