/** @type {import('next').NextConfig} */
const storageConnectSource = (() => {
  try {
    return process.env.S3_ENDPOINT ? new URL(process.env.S3_ENDPOINT).origin : "";
  } catch {
    return "";
  }
})();
const realtimeConnectSources = (() => {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_NEON_REALTIME_URL || "").origin;
    const webOrigin = origin.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
    const socketOrigin = origin.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
    return webOrigin + " " + socketOrigin;
  } catch {
    return "";
  }
})();

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    // Tighten img-src to your storage/CDN host once known.
    value:
      "default-src 'self'; connect-src 'self'" + (storageConnectSource ? " " + storageConnectSource : "") + (realtimeConnectSources ? " " + realtimeConnectSources : "") + "; img-src 'self' data: https: ; media-src 'self' https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'" +
      (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
      "; frame-ancestors 'none'; form-action 'self'; base-uri 'self'",
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
