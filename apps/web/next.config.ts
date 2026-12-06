import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Os pacotes do monorepo são TypeScript sem build próprio
  transpilePackages: ["@easyhouse/shared", "@easyhouse/i18n"],
  experimental: {
    // Registo com até 2 documentos de 10 MB (DOC_MAX_BYTES) + campos do formulário
    serverActions: { bodySizeLimit: "21mb" },
  },
};

export default nextConfig;
