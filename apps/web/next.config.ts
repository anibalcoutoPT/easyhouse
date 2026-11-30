import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Os pacotes do monorepo são TypeScript sem build próprio
  transpilePackages: ["@easyhouse/shared", "@easyhouse/i18n"],
};

export default nextConfig;
