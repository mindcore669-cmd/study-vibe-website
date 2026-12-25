"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";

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

  useEffect(() => {
    if (!batchId) return;
    setLoading(true);
    fetch(`/api/batches/${encodeURIComponent(batchId)}/details`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.data) {
          setDetails(res.data);
        } else {
          setError(res?.error || "Failed to load batch subjects");
        }
      })
      .catch((err) => setError(err.message || "Network error"))
      .finally(() => setLoading(false));
  }, [batchId]);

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
        </div>
      ) : error || !details ? (
        <div className="item-row justify-center py-10 text-red-400">
          {error || "Batch not found"}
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
