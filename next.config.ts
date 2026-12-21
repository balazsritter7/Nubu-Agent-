import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "nodemailer", "pdfkit"],
  outputFileTracingIncludes: {
    "/api/intake/[id]/quote-pdf": ["./src/fonts/**/*", "./public/fonts/**/*"],
  },
};

export default nextConfig;
