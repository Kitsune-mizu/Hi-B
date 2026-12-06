export function generateCspNonce(): string {
  return btoa(crypto.randomUUID());
}

export function buildCspHeader(nonce: string, host?: string): string {
  const isProd = process.env.NODE_ENV === "production";
  const isLocalhost =
    !!host &&
    (host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]"));

  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "https://va.vercel-scripts.com",
    ...(isProd ? [] : ["'unsafe-eval'"]),
  ];

  const imageSources = [
    "'self'",
    "data:",
    "blob:",
    "https://dxuwadqgnajqddmwmoaz.supabase.co",
    "https://image.made-in-china.com",
    "https://encrypted-tbn0.gstatic.com",
  ];

  const connectSources = [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://va.vercel-scripts.com",
    "https://vitals.vercel-insights.com",
    ...(isProd ? [] : ["http://127.0.0.1:54321", "ws://127.0.0.1:54321"]),
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imageSources.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProd && !isLocalhost ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}