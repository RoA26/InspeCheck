import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  // pdfkit lee sus tablas de fuentes del disco: se carga desde node_modules
  // en vez de empaquetarse (y el modo standalone copia esos archivos).
  serverExternalPackages: ["pdfkit"],
  // Las rutas de cañones pasaron a equipos. 308 conserva método y cuerpo
  // (POST/PUT/DELETE de la API) y la query (?canonId= se sigue aceptando).
  async redirects() {
    return [
      { source: "/canones", destination: "/equipos", permanent: true },
      { source: "/canones/:path*", destination: "/equipos/:path*", permanent: true },
      { source: "/api/canones", destination: "/api/equipos", permanent: true },
      { source: "/api/canones/:path*", destination: "/api/equipos/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
