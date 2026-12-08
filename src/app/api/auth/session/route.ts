import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionUserFromRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { sanitizeText } from "@/lib/validation";
import type { AuthUser, UserRole } from "@/lib/types";

const ALLOWED_ROLES = new Set<UserRole>(["student", "desk_staff", "admin"]);

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
  });
}

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`auth:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many authentication attempts." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const role = body.role;
  const name = sanitizeText(body.name, 80);
  const email = sanitizeText(body.email, 120);

  if (typeof role !== "string" || !ALLOWED_ROLES.has(role as UserRole)) {
    return NextResponse.json({ error: "Invalid role specified." }, { status: 400 });
  }
  if (name.length < 2) {
    return NextResponse.json({ error: "Display name is required." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Valid university email is required." }, { status: 400 });
  }

  // Fail closed for elevated roles unless TRACE_ADMIN_ACCESS_CODE is verified
  // (or explicit non-production demo mode TRACE_ENABLE_DEMO_ROLES=true is enabled).
  if (role === "admin" || role === "desk_staff") {
    const configuredAdminCode = process.env.TRACE_ADMIN_ACCESS_CODE?.trim();
    const demoAllowed =
      process.env.NODE_ENV !== "production" &&
      process.env.TRACE_ENABLE_DEMO_ROLES === "true";

    if (!configuredAdminCode) {
      if (!demoAllowed) {
        return NextResponse.json(
          { error: "Elevated role sign-in disabled: TRACE_ADMIN_ACCESS_CODE is not configured." },
          { status: 403 },
        );
      }
    } else {
      const provided = typeof body.accessCode === "string" ? body.accessCode : "";
      const a = Buffer.from(provided, "utf8");
      const b = Buffer.from(configuredAdminCode, "utf8");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { error: "Invalid staff authorization code." },
          { status: 403 },
        );
      }
    }
  }

  const user: AuthUser = {
    id: `USR-${role.toUpperCase()}-${Buffer.from(email.toLowerCase()).toString("hex").slice(0, 8)}`,
    name,
    email: email.toLowerCase(),
    role: role as UserRole,
  };

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  const token = createSessionToken(user);
  const response = NextResponse.json({ authenticated: true, user });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: isHttps,
    maxAge: 60 * 60 * 12,
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const response = NextResponse.json({ authenticated: false, user: null });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
