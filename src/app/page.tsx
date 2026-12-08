import { ArrowRight, Eye, MapPin, QrCode, Search, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { deskNav } from "@/lib/constants";
import { campus, deskTotals } from "@/lib/sample-data";

export default function HomePage() {
  return (
    <div className="space-y-10 trace-rise">
      <section className="rounded-2xl border border-line bg-card p-8 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal/40 bg-teal/10 px-3 py-1 text-xs font-medium text-teal">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {campus.name} · {campus.desk}
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            TRACE: Explainable AI &amp; Verified Recovery for Campus Lost &amp; Found
          </h1>
          <p className="text-base text-muted leading-relaxed">
            Reunite lost items with clear compatibility explanations, side-by-side visual fingerprint comparisons, multilingual intake in English, Hindi, and Telugu, privacy-preserving campus mapping, and single-use zero-PII QR recovery passes.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-teal px-5 py-2.5 text-sm font-semibold text-ink hover:opacity-90"
            >
              Open Operations Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/report/lost"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-field px-4 py-2.5 text-sm font-medium text-foreground hover:bg-raised"
            >
              Report a lost item
            </Link>
            <Link
              href="/report/found"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-field px-4 py-2.5 text-sm font-medium text-foreground hover:bg-raised"
            >
              Log a found item
            </Link>
          </div>
        </div>

        <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-line/70">
          <div className="rounded-lg border border-line/70 bg-field p-3.5">
            <dt className="text-xs text-muted">Catalogued reports</dt>
            <dd className="mt-1 text-2xl font-semibold text-foreground">{deskTotals.total}</dd>
          </div>
          <div className="rounded-lg border border-line/70 bg-field p-3.5">
            <dt className="text-xs text-muted">Active AI matches</dt>
            <dd className="mt-1 text-2xl font-semibold text-teal">{deskTotals.potentialMatches}</dd>
          </div>
          <div className="rounded-lg border border-line/70 bg-field p-3.5">
            <dt className="text-xs text-muted">Verified returns</dt>
            <dd className="mt-1 text-2xl font-semibold text-foreground">{deskTotals.returned}</dd>
          </div>
          <div className="rounded-lg border border-line/70 bg-field p-3.5">
            <dt className="text-xs text-muted">Shift window</dt>
            <dd className="mt-1 text-lg font-semibold text-amber">{campus.shift}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="capabilities-heading" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <h2 id="capabilities-heading" className="sr-only">
          Core TRACE Capabilities
        </h2>
        <FeatureCard
          icon={<Search className="h-5 w-5 text-teal" aria-hidden="true" />}
          title="Smart Search & Duplicate Guard"
          description="Natural-language conversational filtering across English, Hindi, and Telugu, paired with automatic duplicate report detection that never auto-merges uncertain matches."
          href="/dashboard"
        />
        <FeatureCard
          icon={<Eye className="h-5 w-5 text-teal" aria-hidden="true" />}
          title="Explainable Visual Fingerprints"
          description="Transparent non-probabilistic compatibility breakdowns alongside side-by-side scratch, crack, sticker, and case trait audits."
          href="/matches"
        />
        <FeatureCard
          icon={<QrCode className="h-5 w-5 text-teal" aria-hidden="true" />}
          title="One-Time Zero-PII QR Recovery"
          description="After ownership verification, issue an opaque single-use QR pass with zero personal data inside, validated and expired immediately by authorized staff."
          href="/recovery"
        />
        <FeatureCard
          icon={<MapPin className="h-5 w-5 text-teal" aria-hidden="true" />}
          title="Campus Location Intelligence"
          description="Track lost, found, and recovery hotspots across campus zones while redacting exact rooms and lockers for sensitive items."
          href="/dashboard"
        />
        <FeatureCard
          icon={<ShieldCheck className="h-5 w-5 text-teal" aria-hidden="true" />}
          title="Admin Command Centre"
          description="Role-protected operations view for suspicious reports, disputed matches, pending verifications, and live vs benchmark precision analytics."
          href="/admin"
        />
        <div className="rounded-xl border border-line bg-card p-5 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">All Desk Workflows</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-muted">
              {deskNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-teal hover:underline font-medium">
                    {item.label}
                  </Link>{" "}
                  — {item.description}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-line bg-card p-5 hover:border-teal/50 transition-colors flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-field">
          {icon}
        </div>
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted leading-relaxed">{description}</p>
      </div>
      <span className="text-xs font-medium text-teal inline-flex items-center gap-1">
        Open workflow <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
