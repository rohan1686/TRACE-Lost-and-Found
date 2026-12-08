import type { NextRequest } from "next/server";

export type CsrfResult =
  | { ok: true }
  | { ok: false; status: 403; error: string };

const STATE_CHANGING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);
const REQUIRED_HEADER = "x-trace-request";

/**
 * Validates CSRF protection for state-changing API endpoints.
 *
 * Requirements:
 * 1. All state-changing requests must include the `X-TRACE-Request` custom header.
 *    Browsers will not send this header in cross-origin requests without a CORS
 *    preflight, which blocks simple cross-site form POSTs.
 * 2. If an `Origin` header is present, it must match the application's configured
 *    origin (from NEXT_PUBLIC_APP_URL) or the request's own origin.
 *
 * Read-only endpoints (GET) are exempt.
 */
export function validateCSRF(
  request: NextRequest,
  expectedOrigin?: string,
): CsrfResult {
  const method = request.method;
  if (!STATE_CHANGING_METHODS.has(method)) {
    return { ok: true };
  }

  // Require the custom request header for all state-changing requests.
  const customHeader = request.headers.get(REQUIRED_HEADER);
  if (!customHeader) {
    return {
      ok: false,
      status: 403,
      error: "Missing required X-TRACE-Request header.",
    };
  }

  // Validate Origin when present (cross-origin requests always include Origin).
  const origin = request.headers.get("origin");
  if (origin) {
    const allowed =
      expectedOrigin ??
      process.env.NEXT_PUBLIC_APP_URL ??
      request.nextUrl.origin;
    if (origin !== allowed) {
      return {
        ok: false,
        status: 403,
        error: "Cross-origin requests are not allowed.",
      };
    }
  }

  return { ok: true };
}