// Logo de InspeCheck: lupa con un check dentro.
// variante "oscuro" para fondos grafito, "claro" para fondos blancos,
// "app" con su propio fondo grafito (ícono de app, favicon, login).
import React from "react";

type Variante = "oscuro" | "claro" | "app";

interface LogoProps {
  size?: number;
  variante?: Variante;
  className?: string;
}

// Mismos valores que los tokens de globals.css (brand, brand-600, graphite-950).
const COLORES: Record<Variante, { aro: string; check: string }> = {
  oscuro: { aro: "#8bc34a", check: "#ffffff" },
  claro: { aro: "#111417", check: "#5c8c27" },
  app: { aro: "#8bc34a", check: "#ffffff" },
};

export const Logo = ({ size = 32, variante = "oscuro", className }: LogoProps) => {
  const { aro, check } = COLORES[variante];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="InspeCheck"
    >
      {variante === "app" && <rect width="64" height="64" rx="14" fill="#111417" />}
      <g transform={variante === "app" ? "translate(9 9) scale(0.72)" : undefined}>
        <circle cx="27" cy="27" r="19" fill="none" stroke={aro} strokeWidth="7" />
        <path d="M41 41 57 57" stroke={aro} strokeWidth="9" strokeLinecap="round" />
        <path
          d="M18 27.5l6.5 6.5L37 21"
          fill="none"
          stroke={check}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};

// Nombre con la segunda mitad en el color de acento: Inspe + Check.
export const Wordmark = ({ className = "" }: { className?: string }) => (
  <span className={`font-extrabold tracking-tight ${className}`}>
    Inspe<span className="text-brand">Check</span>
  </span>
);
