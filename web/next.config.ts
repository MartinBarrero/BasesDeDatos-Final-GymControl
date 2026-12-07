import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Todos los datos vienen de PostgreSQL y deben verse actualizados en cada carga.
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
