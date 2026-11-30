import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // anciennes pages remplacées par Jarvis
  async redirects() {
    return [
      { source: "/assistant", destination: "/jarvis", permanent: false },
      { source: "/savoir/carte", destination: "/jarvis", permanent: false },
    ];
  },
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
