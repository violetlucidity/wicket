import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http',  hostname: '**' },
    ],
  },
  // pdf2json uses Node.js fs — exclude from edge runtime
  serverExternalPackages: ['pdf2json', 'epub-gen-memory', 'nodemailer'],
};

export default nextConfig;
