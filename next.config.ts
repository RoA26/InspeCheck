import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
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
