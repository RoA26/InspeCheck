import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.nombre,
    short_name: BRAND.nombre,
    description: BRAND.descripcion,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#111417",
    theme_color: "#111417",
    icons: [
      {
        src: "/launchericon-48x48.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/launchericon-96x96.png",
        sizes: "96x96",
        type: "image/png",
      },
      {
        src: "/launchericon-144x144.png",
        sizes: "144x144",
        type: "image/png",
      },
      {
        src: "/launchericon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/launchericon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/mstile-150x150.png",
        sizes: "150x150",
        type: "image/png",
      },
      {
        src: "/mstile-310x150.png",
        sizes: "310x150",
        type: "image/png",
      },
    ],
  };
}