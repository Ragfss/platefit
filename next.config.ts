import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating dev badge so it doesn't cover the app's bottom nav during demos.
  devIndicators: false,
};

export default nextConfig;
