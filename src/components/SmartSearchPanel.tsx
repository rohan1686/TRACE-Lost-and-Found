"use client";

import { Search, Sparkles } from "lucide-react";
import { useState } from "react";
import type { Report, SmartSearchFilters } from "@/lib/types";

type SearchHit = {
  report: Report;
  publicLocation: string;
  relevanceScore: number;
  matchedFields: string[];
};

const EXAMPLE_QUERIES = [
  "black Apple laptop near Library West with chip on palm rest",
  "tortoiseshell glasses lost in lecture hall C12",
  "sage Hydro Flask with dent under logo",
  "नीली चाबियाँ recreation center",
];

export function SmartSearchPanel() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<SmartSearchFilters | null>(null);
  const [results, setResults] = useState<SearchHit[] | null>(null);

  async function runSearch(inputQuery: string) {
    const trimmed = inputQuery.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = (await res.json()) as {
        filters?: SmartSearchFilters;
        results?: SearchHit[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
      } else {
        setFilters(data.filters ?? null);
        setResults(data.results ?? []);
      }
    } catch {
      setError("Network error while running smart search.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="smart-search-heading" className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 id="smart-search-heading" className="text-base font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal" aria-hidden="true" />
            Smart Natural-Language Search
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Describe what you lost conversationally in English, Hindi, or Telugu. Parsed locally &amp; cached first; Gemini invoked only for ambiguous queries.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <label htmlFor="smart-search-input" className="sr-only">
          Describe your lost or found item
        </label>
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            id="smart-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. black MacBook Pro near Library West with chip on palm rest"
            className="w-full rounded-lg border border-line bg-field pl-9 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted/70"
          />
        </div>
        <button
          type="submit"
          disabled={busy || query.trim().length === 0}
          className="rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-ink hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {busy ? "Searching…" : "Smart search"}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Example smart queries">
        {EXAMPLE_QUERIES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setQuery(example);
              void runSearch(example);
            }}
            className="rounded-full border border-line bg-field px-2.5 py-1 text-[11px] text-muted hover:text-foreground hover:border-teal/50 cursor-pointer"
          >
            {example}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-rose">
          {error}
        </p>
      )}

      {filters && (
        <div className="mt-4 rounded-lg border border-line/80 bg-field p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted">
              Structured filters: <strong className="text-foreground">{filters.interpretedSummary}</strong>
            </span>
            <span className="rounded-full border border-teal/40 bg-teal/10 px-2 py-0.5 font-mono text-[11px] text-teal">
              parser: {filters.parserMode} · {filters.confidence} confidence
            </span>
          </div>
        </div>
      )}

      {results && (
        <div className="mt-4 space-y-2" aria-live="polite">
          <div className="text-xs text-muted">
            Retrieved {results.length} matching report(s)
          </div>
          {results.length === 0 ? (
            <p className="text-sm text-muted py-2">
              No reports matched those structured filters. Try broadening the location or color.
            </p>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.slice(0, 6).map((hit) => (
                <li
                  key={hit.report.id}
                  className="rounded-lg border border-line bg-field p-3.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-teal">{hit.report.id}</span>
                    <span className="rounded-full border border-line px-2 py-0.5 text-[11px] uppercase text-muted">
                      {hit.report.kind} · {hit.report.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-foreground">{hit.report.itemName}</div>
                  <div className="text-xs text-muted">
                    {hit.report.category} · {hit.report.color} · {hit.publicLocation}
                  </div>
                  <div className="text-xs text-foreground/90">{hit.report.marks}</div>
                  {hit.matchedFields.length > 0 && (
                    <div className="text-[11px] text-teal mt-1">
                      Matched: {hit.matchedFields.join(" · ")}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
