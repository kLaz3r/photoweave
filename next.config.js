/** @type {import("next").NextConfig} */
const config = {
  experimental: {
    optimizePackageImports: [
      "motion",
      "react-icons",
      "react-dropzone",
      "@radix-ui/react-accordion",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default config;
