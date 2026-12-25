"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";

interface BatchItem {
  _id: string;
  id: string;
  name: string;
  byName?: string;
  language?: string;
  previewImage?: string;
  feeTotal?: number;
  startDate?: string;
  endDate?: string;
  examCategory?: string;
}

const PAGE_SIZE = 48;

export default function HomePage() {
  const [tab, setTab] = useState<"all" | "enrolled">("all");
  const [search, setSearch] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [enrolledBatches, setEnrolledBatches] = useState<BatchItem[]>([]);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(search.trim()), 240);
    return () => clearTimeout(t);
  }, [search]);

  const loadEnrolled = useCallback(async () => {
    try {
      const res = await fetch("/api/enrollments");
      const data = await res.json();
      if (data?.success && Array.isArray(data.batches)) {
        setEnrolledBatches(data.batches);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadEnrolled();
  }, [loadEnrolled]);

  const fetchBatches = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(PAGE_SIZE),
        });
        if (debouncedQ) params.set("q", debouncedQ);
        const res = await fetch(`/api/batches?${params.toString()}`);
        const data = await res.json();
        if (data?.success) {
          setBatches((prev) => (append ? [...prev, ...data.batches] : data.batches));
          setTotalCount(Number(data.totalCount || 0));
          setCatalogTotal(Number(data.catalogTotal || data.totalCount || 0));
          setHasMore(Boolean(data.hasMore));
          setPage(targetPage);
        }
      } catch (err) {
        console.error("Failed to fetch batches:", err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedQ],
  );

  useEffect(() => {
    fetchBatches(1, false);
  }, [fetchBatches]);

  const enrolledIds = new Set(enrolledBatches.map((b) => b._id || b.id));

  const toggleEnroll = async (batch: BatchItem) => {
    const id = batch._id || batch.id;
    setEnrollingId(id);
    try {
      if (enrolledIds.has(id)) {
        await fetch(`/api/enrollments?batchId=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        setEnrolledBatches((prev) => prev.filter((item) => (item._id || item.id) !== id));
      } else {
        await fetch("/api/enrollments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            batchId: id,
            name: batch.name,
            previewImage: batch.previewImage || "",
            byName: batch.byName || "",
            language: batch.language || "Hinglish",
            feeTotal: batch.feeTotal || 0,
          }),
        });
        setEnrolledBatches((prev) => [batch, ...prev]);
      }
    } finally {
      setEnrollingId(null);
    }
  };

  const filteredEnrolled = debouncedQ
    ? enrolledBatches.filter((b) =>
        `${b.name} ${b.byName || ""} ${b.language || ""}`
          .toLowerCase()
          .includes(debouncedQ.toLowerCase()),
      )
    : enrolledBatches;

  const displayed = tab === "enrolled" ? filteredEnrolled : batches;

  return (
    <AppShell breadcrumbs={[{ label: "Batches" }]}>
      <div className="filter-section mb-6">
        <div className="batch-view-tabs">
          <button
            type="button"
            className={`batch-view-tab ${tab === "all" ? "active" : ""}`}
            onClick={() => setTab("all")}
          >
            <span>All Batches</span>
            <span className="batch-tab-count">
              {(catalogTotal || totalCount).toLocaleString("en-IN")}
            </span>
          </button>
          <button
            type="button"
            className={`batch-view-tab ${tab === "enrolled" ? "active" : ""}`}
            onClick={() => setTab("enrolled")}
          >
            <span>My Batches</span>
            <span className="batch-tab-count">{enrolledBatches.length}</span>
          </button>
        </div>

        <div className="search-input-wrapper">
          <svg
            className="search-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Search batch by name, class, exam (e.g. Arjuna, Lakshya, Yakeen, NEET, GATE)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="clear-btn"
              aria-label="Clear Search"
              onClick={() => setSearch("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="batch-stats">
          {tab === "enrolled"
            ? enrolledBatches.length === 0
              ? "No enrolled batches yet"
              : `Showing ${displayed.length} of ${enrolledBatches.length} enrolled batch${enrolledBatches.length === 1 ? "" : "es"}`
            : `Showing ${displayed.length} of ${totalCount.toLocaleString("en-IN")} matching batches (${catalogTotal.toLocaleString("en-IN")} total)`}
        </div>
      </div>

      {loading && tab === "all" ? (
        <div className="grid-cards">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="card">
              <div className="card-thumb skeleton" />
              <div className="card-content">
                <div className="skeleton" style={{ height: 18, width: "80%" }} />
                <div className="skeleton" style={{ height: 14, width: "55%" }} />
              </div>
            </div>
          ))}
        </div>
      ) : displayed.length === 0 ? (
        tab === "enrolled" && !debouncedQ ? (
          <div className="item-row flex-col justify-center text-center py-12 gap-3">
            <p className="text-[var(--text-muted)]">
              You haven&apos;t enrolled in any batch yet. Click <strong>Enroll Now</strong> on any
              batch to save it here.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setTab("all")}>
              Explore Batches
            </button>
          </div>
        ) : (
          <div className="item-row justify-center py-12 text-[var(--text-muted)]">
            No batches match your search &ldquo;{debouncedQ}&rdquo;.
          </div>
        )
      ) : (
        <>
          <div className="grid-cards">
            {displayed.map((b) => {
              const id = b._id || b.id;
              const isEnrolled = enrolledIds.has(id);
              const fee = Number(b.feeTotal || 0);
              return (
                <div key={id} className="card">
                  <Link href={`/batch/${encodeURIComponent(id)}`} className="card-thumb-link">
                    {b.previewImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={b.previewImage}
                        alt={b.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="card-thumb"
                      />
                    ) : (
                      <div className="card-thumb-placeholder">PW</div>
                    )}
                    {isEnrolled && <span className="card-enrolled-badge">✓ Enrolled</span>}
                  </Link>
                  <div className="card-content">
                    <Link href={`/batch/${encodeURIComponent(id)}`} className="card-title-link">
                      <h2 className="card-title">{b.name}</h2>
                    </Link>
                    {b.byName && <p className="text-xs text-[var(--text-muted)] line-clamp-1">{b.byName}</p>}
                    <div className="batch-price-row">
                      <span className="batch-free-tag">FREE</span>
                      {fee > 0 && (
                        <span className="batch-price-strike">₹{fee.toLocaleString("en-IN")}</span>
                      )}
                      {b.language && <span className="badge">{b.language}</span>}
                    </div>
                    <div className="card-actions-row">
                      <Link
                        href={`/batch/${encodeURIComponent(id)}`}
                        className="btn btn-primary flex-1"
                      >
                        Study
                      </Link>
                      <button
                        type="button"
                        disabled={enrollingId === id}
                        onClick={() => toggleEnroll(b)}
                        className={`btn flex-1 ${isEnrolled ? "btn-green" : "btn-secondary"}`}
                      >
                        {isEnrolled ? "✓ Enrolled" : "+ Enroll Now"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {tab === "all" && hasMore && (
            <div className="load-more-wrapper">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchBatches(page + 1, true)}
                className="btn-load-more"
              >
                {loadingMore
                  ? "Loading..."
                  : `Load More Batches (${(totalCount - batches.length).toLocaleString("en-IN")} more)`}
              </button>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
