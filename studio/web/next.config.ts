import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Google Cloud client libraries use gRPC and dynamic requires; keep them out of the server bundle.
  serverExternalPackages: ["@google-cloud/firestore", "@google-cloud/storage", "@google-cloud/run"],
};

export default nextConfig;
