import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { getStore } from "@/lib/server/store";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const store = getStore();
  const isStaff = user?.role === "admin" || user?.role === "desk_staff";

  return NextResponse.json({
    recoveryCases: store.recoveryCases,
    tokenMetadata: isStaff
      ? store.qrTokens.map((t) => ({
          tokenId: t.tokenId,
          recoveryId: t.recoveryId,
          matchId: t.matchId,
          issuedAt: t.issuedAt,
          expiresAt: t.expiresAt,
          usedAt: t.usedAt,
          usedByAdmin: t.usedByAdmin,
          status: t.status,
        }))
      : [],
  });
}
