import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating dev badge so it doesn't cover the app's bottom nav during demos.
  devIndicators: false,
  // Let phones on the same Wi-Fi (and tunnels like ngrok / cloudflared) load dev assets and hot reload.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", "*.ngrok-free.app", "*.trycloudflare.com"],
};

export default nextConfig;
