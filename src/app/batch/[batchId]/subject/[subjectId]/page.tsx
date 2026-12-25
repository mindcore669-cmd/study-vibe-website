"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { fetchJsonWithRetry } from "@/lib/fetch-with-retry";

interface TopicItem {
  _id: string;
  id: string;
  name: string;
  slug: string;
  videos?: number;
  notes?: number;
}

export default function SubjectTopicsPage() {
  const params = useParams<{ batchId: string; subjectId: string }>();
  const batchId = decodeURIComponent(params.batchId || "");
  const subjectId = decodeURIComponent(params.subjectId || "");

  const [subjectName, setSubjectName] = useState("Chapters");
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!batchId || !subjectId) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    fetchJsonWithRetry(
      `/api/batches/${encodeURIComponent(batchId)}/subjects/${encodeURIComponent(subjectId)}/topics`,
      3,
      1500,
    )
      .then((res) => {
        if (cancelled) return;
        if (res?.success) {
          setTopics(Array.isArray(res.data) ? (res.data as TopicItem[]) : []);
          const subj = res.subject as { name?: string } | undefined;
          if (subj?.name) setSubjectName(subj.name);
        } else {
          setError((res?.error as string) || "Failed to load chapters");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Network error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [batchId, subjectId, reloadKey]);

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        { label: "Subjects", href: `/batch/${encodeURIComponent(batchId)}` },
        { label: subjectName },
      ]}
    >
      {loading ? (
        <div className="list-stack">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="item-row">
              <div className="skeleton w-full" style={{ height: 42 }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="item-row justify-center py-10 text-red-400">{error}</div>
      ) : topics.length === 0 ? (
        <div className="item-row justify-center py-10 text-[var(--text-muted)]">
          No chapters found in this subject.
        </div>
      ) : (
        <>
          <div className="page-header">
            <h1 className="page-title">{subjectName} — Chapters</h1>
            <p className="page-subtitle">{topics.length} chapters available</p>
          </div>
          <div className="list-stack">
            {topics.map((t) => {
              const topicRef = t.slug || t._id || t.id;
              return (
                <Link
                  key={t.id}
                  href={`/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicRef)}`}
                  className="item-row no-underline text-inherit"
                >
                  <div className="item-left">
                    <div className="item-icon">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                      </svg>
                    </div>
                    <div className="item-details">
                      <div className="item-title">{t.name}</div>
                      <div className="item-meta">
                        {t.videos ? <span>{t.videos} Lectures</span> : null}
                        {t.notes ? <span>· {t.notes} Notes &amp; DPPs</span> : null}
                      </div>
                    </div>
                  </div>
                  <span className="btn btn-primary py-1.5 px-3 text-xs">Open</span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </AppShell>
  );
}
