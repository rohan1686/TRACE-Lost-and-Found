"use client";

import { Lock, MapPin } from "lucide-react";
import { useState } from "react";
import { cx } from "@/lib/cx";
import type { CampusZoneSummary } from "@/lib/types";

export function CampusMapPanel({
  zones,
  googleMapsConfigured,
}: {
  zones: CampusZoneSummary[];
  googleMapsConfigured: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>(zones[0]?.id ?? "library-west");
  const selected = zones.find((z) => z.id === selectedId) ?? zones[0];

  return (
    <section aria-labelledby="campus-map-heading" className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 id="campus-map-heading" className="text-base font-semibold text-foreground flex items-center gap-2">
            <MapPin className="h-4 w-4 text-teal" aria-hidden="true" />
            Campus Location Intelligence
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Zone-level lost, found, and recovery hotspots. Precise room/locker pins for sensitive items (IDs, keys, electronics) are hidden publicly.
          </p>
        </div>
        <span className="rounded-full border border-line bg-field px-2.5 py-1 text-[11px] text-muted">
          {googleMapsConfigured
            ? "Google Maps API configured"
            : "Interactive Campus Grid (set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for Maps tile view)"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 relative rounded-xl border border-line bg-field overflow-hidden min-h-[280px] p-4">
          {/* Campus schematic grid */}
          <svg
            viewBox="0 0 100 100"
            className="w-full h-64 rounded-lg bg-[#081523]"
            role="img"
            aria-label="Harborline University campus lost and found zone map"
          >
            <defs>
              <pattern id="campusGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#183047" strokeWidth="0.4" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#campusGrid)" />
            {/* Campus walkways */}
            <path
              d="M 18 68 L 48 48 L 74 24 M 48 48 L 54 72 L 84 84 M 24 30 L 48 48 L 68 46 L 80 66"
              fill="none"
              stroke="#24425c"
              strokeWidth="1.2"
              strokeDasharray="2 1.5"
            />
          </svg>

          {zones.map((zone) => {
            const active = zone.id === selected?.id;
            const ringColor =
              zone.hotspotLevel === "high"
                ? "border-rose bg-rose/20 text-rose"
                : zone.hotspotLevel === "moderate"
                  ? "border-amber bg-amber/20 text-amber"
                  : "border-teal bg-teal/20 text-teal";
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedId(zone.id)}
                style={{ left: `${zone.xPct}%`, top: `${zone.yPct}%` }}
                aria-pressed={active}
                aria-label={`${zone.name}: ${zone.lostCount} lost, ${zone.foundCount} found, ${zone.recoveredCount} recovered`}
                className={cx(
                  "-translate-x-1/2 -translate-y-1/2 absolute rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-transform cursor-pointer backdrop-blur-sm",
                  ringColor,
                  active && "ring-2 ring-foreground scale-110 z-10",
                )}
              >
                {zone.buildingCode} · {zone.lostCount + zone.foundCount}
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="rounded-xl border border-line bg-field p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-teal">{selected.buildingCode}</span>
                <span className="rounded-full border border-line px-2 py-0.5 text-[11px] capitalize text-muted">
                  {selected.hotspotLevel} activity
                </span>
              </div>
              <h3 className="text-base font-semibold text-foreground mt-1">{selected.name}</h3>
              <p className="text-xs text-muted mt-0.5 font-mono">
                Zone center: {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
              </p>

              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-line/70 bg-card p-2">
                  <dt className="text-[11px] text-muted">Lost</dt>
                  <dd className="text-lg font-semibold text-foreground">{selected.lostCount}</dd>
                </div>
                <div className="rounded-lg border border-line/70 bg-card p-2">
                  <dt className="text-[11px] text-muted">Found</dt>
                  <dd className="text-lg font-semibold text-foreground">{selected.foundCount}</dd>
                </div>
                <div className="rounded-lg border border-line/70 bg-card p-2">
                  <dt className="text-[11px] text-muted">Recovered</dt>
                  <dd className="text-lg font-semibold text-teal">{selected.recoveredCount}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-line/70 bg-card/70 p-3 text-xs text-muted flex items-start gap-2">
              <Lock className="h-4 w-4 text-amber shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {selected.sensitiveRedactedCount} sensitive item report(s) in this zone have exact room/locker details redacted from public map pins.
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
