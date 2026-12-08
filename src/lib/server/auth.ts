import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type { AuthUser, UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "trace_session";

const globalForAuth = globalThis as unknown as { __traceEphemeralSecret?: string };

function getSigningSecret(): string {
  const configured = process.env.TRACE_AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!globalForAuth.__traceEphemeralSecret) {
    globalForAuth.__traceEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForAuth.__traceEphemeralSecret;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(user: AuthUser): string {
  const payload = {
    ...user,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as AuthUser & { exp?: number };
    if (!parsed.id || !parsed.role || !parsed.email) return null;
    if (parsed.exp && Date.now() > parsed.exp) return null;
    if (!["student", "desk_staff", "admin"].includes(parsed.role)) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export function getSessionUserFromRequest(request: NextRequest): AuthUser | null {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function requireRole(
  user: AuthUser | null,
  allowedRoles: UserRole[],
): { ok: true; user: AuthUser } | { ok: false; status: 401 | 403; error: string } {
  if (!user) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      error: `Forbidden: requires role ${allowedRoles.join(" or ")}.`,
    };
  }
  return { ok: true, user };
}
