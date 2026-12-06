import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Sites allowed to call this API from a browser. Add more (for example a preview domain)
// with ALLOWED_ORIGINS="https://a.example,https://b.example" in the environment.
const allowedOrigins = new Set([
  "https://www.homelia.studio",
  "https://homelia.studio",
  ...(process.env.ALLOWED_ORIGINS || "").split(",").map(origin => origin.trim()).filter(Boolean),
]);

const isLocalDev = (origin: string) =>
  process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

const corsHeaders = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type, Authorization, X-Requested-With",
  "Access-Control-Max-Age": "600",
};

// API responses are JSON only; these stop them being framed, sniffed or cached by shared proxies
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "Cache-Control": "no-store",
};

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = allowedOrigins.has(origin) || isLocalDev(origin);
  // Auth uses a Bearer header, not cookies, so credentials mode is not needed
  const originHeaders: Record<string, string> = allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : { Vary: "Origin" };

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: allowed ? 204 : 403, headers: { ...originHeaders, ...corsHeaders } });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries({ ...originHeaders, ...corsHeaders, ...securityHeaders })) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
