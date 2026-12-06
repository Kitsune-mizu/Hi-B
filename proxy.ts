import { updateSession } from "@/lib/supabase/middleware";
import { buildCspHeader, generateCspNonce } from "@/lib/security/csp";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const nonce = generateCspNonce();
  const cspHeader = buildCspHeader(nonce, request.headers.get("host") ?? undefined);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = await updateSession(request, {
    requestHeaders,
  });

  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};