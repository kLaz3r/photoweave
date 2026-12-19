/** @type {import("next").NextConfig} */
const config = {
  experimental: {
    optimizePackageImports: ["motion", "react-icons", "react-dropzone"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default config;
