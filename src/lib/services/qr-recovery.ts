import crypto from "node:crypto";
import QRCode from "qrcode";
import type { AuthUser, RecoveryCase, RecoveryTokenRecord } from "@/lib/types";

export type QrPayload = {
  v: 1;
  r: string; // recoveryId only — NEVER put PII (name, email, phone, studentId)
  t: string; // opaque one-time token
};

export function hashRecoveryToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function issueRecoveryQrToken(
  recoveryId: string,
  matchId: string,
  ttlMinutes = 120,
  now = new Date(),
): Promise<{
  record: RecoveryTokenRecord;
  qrPayloadString: string;
  qrSvg: string;
}> {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenId = `QRT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();

  const record: RecoveryTokenRecord = {
    tokenId,
    tokenHash: hashRecoveryToken(rawToken),
    recoveryId,
    matchId,
    issuedAt,
    expiresAt,
    status: "active",
  };

  // Deliberately contains NO personal information
  const payload: QrPayload = {
    v: 1,
    r: recoveryId,
    t: rawToken,
  };
  const qrPayloadString = JSON.stringify(payload);
  const qrSvg = await QRCode.toString(qrPayloadString, {
    type: "svg",
    margin: 2,
    width: 220,
    color: {
      dark: "#07111c",
      light: "#e7eef6",
    },
  });

  return { record, qrPayloadString, qrSvg };
}

export function parseQrPayloadInput(rawInput: string): {
  recoveryId?: string;
  rawToken: string;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<QrPayload>;
      if (typeof parsed.t === "string" && parsed.t.length >= 16) {
        return {
          recoveryId: typeof parsed.r === "string" ? parsed.r : undefined,
          rawToken: parsed.t,
        };
      }
    } catch {
      return null;
    }
  }

  return { rawToken: trimmed };
}

export type QrValidationResult =
  | {
      ok: true;
      tokenRecord: RecoveryTokenRecord;
      recoveryCase: RecoveryCase;
      handoverAt: string;
    }
  | {
      ok: false;
      status: 400 | 403 | 404 | 409 | 410;
      error: string;
    };

export function validateAndConsumeQrToken(
  rawInput: string,
  adminUser: AuthUser | null,
  tokenRecords: RecoveryTokenRecord[],
  recoveryCases: RecoveryCase[],
  now = new Date(),
): QrValidationResult {
  if (!adminUser || (adminUser.role !== "admin" && adminUser.role !== "desk_staff")) {
    return {
      ok: false,
      status: 403,
      error: "Only authorised desk staff or administrators can validate recovery QR tokens.",
    };
  }

  const parsed = parseQrPayloadInput(rawInput);
  if (!parsed) {
    return { ok: false, status: 400, error: "Invalid QR token format." };
  }

  const presentedHashBuf = Buffer.from(hashRecoveryToken(parsed.rawToken), "hex");
  const matchedRecord = tokenRecords.find((rec) => {
    if (parsed.recoveryId && rec.recoveryId !== parsed.recoveryId) return false;
    const storedBuf = Buffer.from(rec.tokenHash, "hex");
    if (storedBuf.length !== presentedHashBuf.length) return false;
    return crypto.timingSafeEqual(storedBuf, presentedHashBuf);
  });

  if (!matchedRecord) {
    return { ok: false, status: 404, error: "Recovery token not recognized." };
  }

  if (matchedRecord.status === "used") {
    return {
      ok: false,
      status: 409,
      error: `Token ${matchedRecord.tokenId} has already been used and expired.`,
    };
  }

  if (matchedRecord.status === "expired" || now.toISOString() > matchedRecord.expiresAt) {
    matchedRecord.status = "expired";
    return {
      ok: false,
      status: 410,
      error: `Token ${matchedRecord.tokenId} has expired.`,
    };
  }

  const recoveryCase = recoveryCases.find((rc) => rc.id === matchedRecord.recoveryId);
  if (!recoveryCase) {
    return { ok: false, status: 404, error: "Linked recovery case not found." };
  }

  const handoverAt = now.toISOString();
  matchedRecord.status = "used";
  matchedRecord.usedAt = handoverAt;
  matchedRecord.usedByAdmin = adminUser.name;

  recoveryCase.current = "Returned";
  recoveryCase.handoverCompletedAt = handoverAt;
  recoveryCase.handoverVerifiedBy = adminUser.name;
  recoveryCase.stages = recoveryCase.stages.map((st, idx) => {
    if (idx < recoveryCase.stages.length - 1) {
      return {
        ...st,
        state: "done",
        at: st.at || handoverAt.slice(0, 16).replace("T", " · "),
      };
    }
    return {
      ...st,
      state: "done",
      detail: `QR handover validated by ${adminUser.name} (${matchedRecord.tokenId}).`,
      at: handoverAt.slice(0, 16).replace("T", " · "),
    };
  });

  return {
    ok: true,
    tokenRecord: matchedRecord,
    recoveryCase,
    handoverAt,
  };
}
