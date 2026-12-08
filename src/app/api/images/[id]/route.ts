import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { getStore } from "@/lib/server/store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const store = getStore();
  const entry = store.images.get(id);

  if (!entry) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const user = getSessionUserFromRequest(request);
  if (entry.isSensitive) {
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required for sensitive item images." },
        { status: 401 },
      );
    }
    const isStaff = user.role === "admin" || user.role === "desk_staff";
    const isUploader = entry.uploaderEmail && user.email === entry.uploaderEmail;
    if (!isStaff && !isUploader) {
      return NextResponse.json(
        { error: "Forbidden: insufficient permissions for this image." },
        { status: 403 },
      );
    }
  }

  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    entry.dataUrl,
  );
  if (!match) {
    return NextResponse.json({ error: "Corrupt image record." }, { status: 500 });
  }

  const buffer = Buffer.from(match[2], "base64");
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": match[1],
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
