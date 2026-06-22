import type { NextConfig } from "next";

// Baseline security headers applied to every response. These are framework-
// agnostic hardening headers that don't risk breaking the app (unlike a strict
// CSP, which would need per-request nonces for Next's inline runtime scripts —
// deferred until we can wire nonce middleware).
const securityHeaders = [
  // Force HTTPS for two years, including subdomains. Vercel terminates TLS, so
  // every production request is already HTTPS; this prevents protocol downgrade.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Don't let browsers MIME-sniff responses into a different content type.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Disallow framing entirely — there's no embed use case, so block clickjacking.
  { key: "X-Frame-Options", value: "DENY" },
  // Send only the origin on cross-origin navigations; full URL same-origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // We don't use these device APIs; deny them so embedded content can't either.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
