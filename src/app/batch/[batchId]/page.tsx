"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { fetchJsonWithRetry, sleep } from "@/lib/fetch-with-retry";

interface SubjectItem {
  _id: string;
  id: string;
  subject: string;
  slug: string;
  imageUrl?: string;
  lectureCount?: number;
}

interface BatchDetails {
  id: string;
  name: string;
  byName?: string;
  language?: string;
  examCategory?: string;
  subjects: SubjectItem[];
}

export default function BatchSubjectsPage() {
  const params = useParams<{ batchId: string }>();
  const batchId = decodeURIComponent(params.batchId || "");
  const [details, setDetails] = useState<BatchDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!batchId) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");
      const url = `/api/batches/${encodeURIComponent(batchId)}/details`;

      // Retry a few times: on a sleeping free-tier server the first calls can
      // fail while it boots, and the first-ever open of a batch seeds its
      // subjects/chapters in the DB.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetchJsonWithRetry(url, 2, 1500);
          if (cancelled) return;

          if (res?.success && res?.data) {
            const data = res.data as BatchDetails;
            const subs = Array.isArray(data.subjects) ? data.subjects : [];
            if (subs.length > 0 || attempt === 2) {
              setDetails({ ...data, subjects: subs });
              setLoading(false);
              return;
            }
            // Empty subjects on an early attempt - the seed may still be
            // running. Wait briefly and try again.
            await sleep(1500);
            continue;
          }

          if (attempt < 2) {
            await sleep(1500);
            continue;
          }
          setError((res?.error as string) || "Failed to load batch subjects");
        } catch (err) {
          if (cancelled) return;
          if (attempt < 2) {
            await sleep(1500);
            continue;
          }
          setError(err instanceof Error ? err.message : "Network error");
        }
      }
      if (!cancelled) setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [batchId, reloadKey]);

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        { label: details?.name || "Batch Subjects" },
      ]}
    >
      {loading ? (
        <div className="space-y-4">
          <div className="skeleton" style={{ height: 28, width: 260 }} />
          <div className="grid-cards">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card" style={{ height: 110 }}>
                <div className="skeleton w-full h-full" />
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-[var(--text-muted)]">
            Loading subjects… if this is the first visit after a while, the free server may
            take up to a minute to wake up.
          </p>
        </div>
      ) : error || !details ? (
        <div className="item-row flex-col justify-center text-center py-10 gap-3">
          <div className="text-red-400">{error || "Batch not found"}</div>
          <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      ) : details.subjects.length === 0 ? (
        <div className="item-row flex-col justify-center text-center py-10 gap-3">
          <p className="text-[var(--text-muted)]">
            No subjects found for this batch yet. Please tap Retry — the server loads them on
            first open.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="page-header">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {details.examCategory && (
                <span className="badge badge-primary">{details.examCategory}</span>
              )}
              {details.language && <span className="badge">{details.language}</span>}
            </div>
            <h1 className="page-title">{details.name}</h1>
            <p className="page-subtitle">
              Select a subject to view chapters, lectures, PDF notes, DPPs, and quizzes
            </p>
          </div>

          <div className="grid-cards">
            {details.subjects.map((sub) => {
              const subRef = sub.slug || sub._id || sub.id;
              return (
                <Link
                  key={sub.id}
                  href={`/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subRef)}`}
                  className="card"
                >
                  <div className="card-content flex-row items-center gap-4">
                    {sub.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sub.imageUrl}
                        alt={sub.subject}
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <div className="item-icon w-14 h-14 font-extrabold text-lg">
                        {sub.subject.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="card-title mb-1">{sub.subject}</h2>
                      {sub.lectureCount ? (
                        <span className="badge">{sub.lectureCount} Lectures</span>
                      ) : null}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </AppShell>
  );
}
