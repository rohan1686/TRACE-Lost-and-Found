import {
  itemCategories,
  proofTypes,
  supportedLocales,
} from "@/lib/constants";
import { localISODate } from "@/lib/format";
import type { MatchRecord, SupportedLocale } from "@/lib/types";

export type ReportValues = {
  itemName: string;
  category: string;
  color: string;
  brand: string;
  description: string;
  marks: string;
  location: string;
  occurredOn: string;
  reporterName: string;
  email: string;
  phone: string;
  language?: SupportedLocale;
  campusZoneId?: string;
};

export type ReportField = keyof ReportValues;

export type ClaimValues = {
  matchId: string;
  claimantName: string;
  email: string;
  proofType: string;
  proofDetail: string;
  affirmed: boolean;
};

export type ClaimField = keyof ClaimValues;

export type FieldErrors<Key extends string> = Partial<Record<Key, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function oneYearBefore(today: string) {
  const [year, month, day] = today.split("-");
  return `${Number(year) - 1}-${month}-${day}`;
}

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return (
    typeof value === "string" &&
    supportedLocales.includes(value as SupportedLocale)
  );
}

export function sanitizeText(value: unknown, maxLength = 600): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}

export function validateImageUpload(
  dataUrl: unknown,
): { valid: true } | { valid: false; error: string } {
  if (dataUrl === undefined || dataUrl === null || dataUrl === "") {
    return { valid: true };
  }
  if (typeof dataUrl !== "string") {
    return { valid: false, error: "Invalid image payload." };
  }
  const match = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl,
  );
  if (!match) {
    return {
      valid: false,
      error: "Only PNG, JPEG, or WebP images are supported.",
    };
  }
  // ~2 MB decoded limit
  if (match[2].length > 2_800_000) {
    return {
      valid: false,
      error: "Image exceeds the 2 MB size limit.",
    };
  }
  return { valid: true };
}

export function validateReport(
  values: ReportValues,
  today: string,
): FieldErrors<ReportField> {
  const errors: FieldErrors<ReportField> = {};
  const itemName = values.itemName.trim();
  const description = values.description.trim();
  const location = values.location.trim();
  const color = values.color.trim();
  const reporterName = values.reporterName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const marks = values.marks.trim();
  const brand = values.brand.trim();

  if (itemName.length < 2 || itemName.length > 80) {
    errors.itemName = "Enter the item name, up to 80 characters.";
  }

  if (!itemCategories.includes(values.category as (typeof itemCategories)[number])) {
    errors.category = "Choose a category.";
  }

  if (color.length < 2) {
    errors.color = "Enter a color or finish.";
  }

  if (brand.length > 60) {
    errors.brand = "Keep the brand under 60 characters.";
  }

  if (description.length < 20) {
    errors.description = "Describe the item in at least 20 characters.";
  } else if (description.length > 600) {
    errors.description = "Keep the description under 600 characters.";
  }

  if (marks.length > 240) {
    errors.marks = "Keep distinctive marks under 240 characters.";
  }

  if (location.length < 3) {
    errors.location = "Enter a building, room, or landmark.";
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.occurredOn)) {
    errors.occurredOn = "Enter the date.";
  } else if (values.occurredOn > today) {
    errors.occurredOn = "Use a date that is today or earlier.";
  } else if (values.occurredOn < oneYearBefore(today)) {
    errors.occurredOn = "Use a date within the past year.";
  }

  if (reporterName.length < 2) {
    errors.reporterName = "Enter the name of the person filing this.";
  }

  if (!emailPattern.test(email)) {
    errors.email = "Enter an email like name@university.edu.";
  }

  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      errors.phone = "Enter a phone number with 7 to 15 digits, or leave it blank.";
    }
  }

  if (values.language !== undefined && !isSupportedLocale(values.language)) {
    errors.language = "Unsupported reporting language.";
  }

  return errors;
}

export function validateClaim(
  values: ClaimValues,
  match: MatchRecord | undefined,
): FieldErrors<ClaimField> {
  const errors: FieldErrors<ClaimField> = {};
  const name = values.claimantName.trim();
  const email = values.email.trim();
  const detail = values.proofDetail.trim();

  if (!match) {
    errors.matchId = "Choose a match from the sample file.";
  } else if (match.status === "Declined") {
    errors.matchId = "This pair was declined. Choose a pair that is still open.";
  } else if (match.status === "Cleared") {
    errors.matchId = "Ownership for this pair is already cleared.";
  }

  if (name.length < 2) {
    errors.claimantName = "Enter the claimant name.";
  }

  if (!emailPattern.test(email)) {
    errors.email = "Enter an email like name@university.edu.";
  }

  if (!proofTypes.includes(values.proofType as (typeof proofTypes)[number])) {
    errors.proofType = "Choose the kind of proof.";
  }

  if (detail.length < 12) {
    errors.proofDetail = "Add at least 12 characters the desk can compare with the item.";
  } else if (detail.length > 500) {
    errors.proofDetail = "Keep the proof under 500 characters.";
  }

  if (!values.affirmed) {
    errors.affirmed = "Confirm that the desk will check this claim before anything is released.";
  }

  return errors;
}

export function todayISO() {
  return localISODate(new Date());
}
