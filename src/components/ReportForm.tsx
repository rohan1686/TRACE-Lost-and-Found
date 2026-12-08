"use client";

import { AlertTriangle, CheckCircle2, Globe, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { itemCategories, supportedLocales } from "@/lib/constants";
import { CAMPUS_ZONES } from "@/lib/services/campus-locations";
import { dictionaries, localeLabels } from "@/lib/services/i18n";
import { saveSessionReport } from "@/lib/session-store";
import type {
  DuplicateCandidate,
  MatchRecord,
  Report,
  ReportKind,
  SupportedLocale,
} from "@/lib/types";
import { todayISO, validateReport, type FieldErrors, type ReportField } from "@/lib/validation";

export function ReportForm({ kind }: { kind: ReportKind }) {
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const dict = dictionaries[locale];

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<string>(itemCategories[0]);
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [description, setDescription] = useState("");
  const [marks, setMarks] = useState("");
  const [campusZoneId, setCampusZoneId] = useState<string>(CAMPUS_ZONES[0].id);
  const [location, setLocation] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => todayISO());
  const [reporterName, setReporterName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string>("");

  const [errors, setErrors] = useState<FieldErrors<ReportField>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<{
    report: Report;
    duplicates: DuplicateCandidate[];
    createdMatches: MatchRecord[];
  } | null>(null);

  function handleFileChange(file: File | undefined) {
    if (!file) {
      setImageDataUrl("");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setServerError("Image must be smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
        setServerError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function submitForm(confirmDespiteDuplicate = false) {
    setServerError(null);
    const values = {
      itemName,
      category,
      color,
      brand,
      description,
      marks,
      location,
      occurredOn,
      reporterName,
      email,
      phone,
      language: locale,
      campusZoneId,
    };

    const clientErrors = validateReport(values, todayISO());
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TRACE-Request": "1",
        },
        body: JSON.stringify({
          ...values,
          kind,
          imageDataUrl: imageDataUrl || undefined,
          confirmDespiteDuplicate,
        }),
      });
      const data = (await res.json()) as {
        status?: string;
        error?: string;
        fieldErrors?: FieldErrors<ReportField>;
        duplicates?: DuplicateCandidate[];
        report?: Report;
        createdMatches?: MatchRecord[];
      };

      if (res.status === 409) {
        setDuplicates(data.duplicates ?? []);
        setServerError(data.error ?? "Possible duplicate report detected.");
        return;
      }

      if (!res.ok || !data.report) {
        setErrors(data.fieldErrors ?? {});
        setServerError(data.error ?? "Unable to submit report.");
        return;
      }

      saveSessionReport({
        reference: data.report.id,
        kind,
        itemName: data.report.itemName,
        category: data.report.category,
        location: data.report.location,
        occurredOn: data.report.occurredOn,
        reporterName: data.report.reporter,
        filedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });

      setDuplicates(data.duplicates ?? []);
      setCreatedResult({
        report: data.report,
        duplicates: data.duplicates ?? [],
        createdMatches: data.createdMatches ?? [],
      });
      window.dispatchEvent(new Event("trace:refresh"));
    } catch {
      setServerError("Network error while filing report.");
    } finally {
      setSubmitting(false);
    }
  }

  if (createdResult) {
    return (
      <section aria-live="polite" className="rounded-xl border border-teal/40 bg-card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-teal shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Report {createdResult.report.id} filed
            </h2>
            <p className="text-sm text-muted mt-1">
              {createdResult.report.itemName} ({createdResult.report.category}) recorded with multilingual normalization and cached embedding.
            </p>
          </div>
        </div>

        {createdResult.duplicates.length > 0 && (
          <div className="rounded-lg border border-amber/40 bg-amber/10 p-4 text-xs text-foreground space-y-1">
            <div className="font-semibold text-amber">
              Uncertain potential duplicate(s) flagged — kept separate (not auto-merged)
            </div>
            {createdResult.duplicates.map((dup) => (
              <div key={dup.existingReportId}>
                • {dup.existingReportId} ({dup.existingItemName}) · Similarity {dup.similarityScore}/100 ({dup.reasons.join(", ")})
              </div>
            ))}
          </div>
        )}

        {createdResult.createdMatches.length > 0 && (
          <div className="rounded-lg border border-teal/30 bg-field p-4 space-y-2">
            <div className="text-sm font-semibold text-foreground">
              Candidate AI Matches Generated ({createdResult.createdMatches.length})
            </div>
            <ul className="space-y-1.5 text-xs text-muted">
              {createdResult.createdMatches.map((m) => (
                <li key={m.id}>
                  <span className="font-mono text-teal">{m.id}</span> · Overall index {m.alignment}/100 · {m.note}
                </li>
              ))}
            </ul>
            <Link
              href="/matches"
              className="inline-block mt-2 rounded-lg bg-teal px-3 py-1.5 text-xs font-semibold text-ink"
            >
              Inspect explainable matches &amp; visual fingerprint
            </Link>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setCreatedResult(null);
              setItemName("");
              setDescription("");
              setMarks("");
              setImageDataUrl("");
            }}
            className="rounded-lg border border-line bg-field px-4 py-2 text-sm text-foreground hover:bg-raised cursor-pointer"
          >
            File another report
          </button>
          <Link
            href="/dashboard"
            className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-ink"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitForm(false);
      }}
      noValidate
      className="rounded-xl border border-line bg-card p-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {kind === "lost" ? dict.reportLostTitle : dict.reportFoundTitle}
          </h1>
          <p className="text-xs text-muted mt-1">{dict.originalPreservedNote}</p>
        </div>

        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-teal" aria-hidden="true" />
          <label htmlFor="report-language" className="text-xs text-muted">
            {dict.languageLabel}
          </label>
          <select
            id="report-language"
            value={locale}
            onChange={(e) => setLocale(e.target.value as SupportedLocale)}
            className="rounded-lg border border-line bg-field px-2.5 py-1.5 text-xs text-foreground"
          >
            {supportedLocales.map((code) => (
              <option key={code} value={code}>
                {localeLabels[code]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {serverError && (
        <div role="alert" className="rounded-xl border border-rose/50 bg-rose/10 p-4 space-y-3">
          <div className="flex items-start gap-2 text-sm text-rose font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
          {duplicates.length > 0 && (
            <div className="space-y-2 text-xs text-foreground">
              {duplicates.map((dup) => (
                <div key={dup.existingReportId} className="rounded-lg border border-line bg-field p-3">
                  <div className="font-semibold">
                    Existing {dup.existingKind} report {dup.existingReportId}: {dup.existingItemName}
                  </div>
                  <div className="text-muted mt-0.5">
                    Similarity {dup.similarityScore}/100 (Visual {dup.visualSimilarity} · Description {dup.descriptionSimilarity} · Location {dup.locationMatch} · Time {dup.timeMatch})
                  </div>
                  <div className="text-muted mt-0.5">Signals: {dup.reasons.join(" · ")}</div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => void submitForm(true)}
                className="rounded-lg border border-amber/60 bg-amber/15 px-3 py-1.5 text-xs font-semibold text-amber hover:bg-amber/25 cursor-pointer"
              >
                Confirm this is a separate physical item and submit anyway
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label={dict.itemNameLabel} id="itemName" error={errors.itemName}>
          <input
            id="itemName"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            placeholder="e.g. 14-inch MacBook Pro"
          />
        </Field>

        <Field label={dict.categoryLabel} id="category" error={errors.category}>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          >
            {itemCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </Field>

        <Field label={dict.colorLabel} id="color" error={errors.color}>
          <input
            id="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            placeholder="e.g. Space black, Sage, Navy"
          />
        </Field>

        <Field label={dict.brandLabel} id="brand" error={errors.brand}>
          <input
            id="brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            placeholder="e.g. Apple, Hydro Flask, Unmarked"
          />
        </Field>
      </div>

      <Field label={dict.descriptionLabel} id="description" error={errors.description}>
        <textarea
          id="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          placeholder="Minimum 20 characters describing size, model, or context"
        />
      </Field>

      <Field label={dict.marksLabel} id="marks" error={errors.marks}>
        <input
          id="marks"
          value={marks}
          onChange={(e) => setMarks(e.target.value)}
          className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          placeholder="e.g. Chip on left palm rest, faded lab sticker, black paracord loop"
        />
      </Field>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field label={dict.campusZoneLabel} id="campusZoneId" error={errors.campusZoneId}>
          <select
            id="campusZoneId"
            value={campusZoneId}
            onChange={(e) => setCampusZoneId(e.target.value)}
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          >
            {CAMPUS_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name} ({z.buildingCode})
              </option>
            ))}
          </select>
        </Field>

        <Field label={dict.locationLabel} id="location" error={errors.location}>
          <input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            placeholder="e.g. Level 3 carrel 3B"
          />
        </Field>

        <Field label={dict.dateLabel} id="occurredOn" error={errors.occurredOn}>
          <input
            id="occurredOn"
            type="date"
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field label={dict.reporterNameLabel} id="reporterName" error={errors.reporterName}>
          <input
            id="reporterName"
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          />
        </Field>

        <Field label={dict.emailLabel} id="email" error={errors.email}>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            placeholder="name@university.edu"
          />
        </Field>

        <Field label={dict.phoneLabel} id="phone" error={errors.phone}>
          <input
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
          />
        </Field>
      </div>

      <div>
        <label htmlFor="item-photo" className="block text-xs font-medium text-foreground mb-1.5">
          {dict.photoLabel}
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-lg border border-line bg-field px-3.5 py-2 text-xs font-medium text-foreground hover:bg-raised cursor-pointer">
            <Upload className="h-4 w-4 text-teal" aria-hidden="true" />
            <span>Select PNG, JPEG, or WebP</span>
            <input
              id="item-photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
          {imageDataUrl && (
            <span className="text-xs text-teal">Photo staged (protected access on upload)</span>
          )}
        </div>
      </div>

      <div className="pt-2 flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-teal px-5 py-2.5 text-sm font-semibold text-ink hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {submitting ? "Checking duplicates & filing…" : kind === "lost" ? dict.submitLost : dict.submitFound}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  id,
  error,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-foreground mb-1.5">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
