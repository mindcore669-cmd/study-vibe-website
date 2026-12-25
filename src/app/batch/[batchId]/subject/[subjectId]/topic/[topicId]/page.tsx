"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import PdfOptionsModal, { PdfModalInfo } from "@/components/PdfOptionsModal";
import VideoPlayerModal, { VideoModalInfo } from "@/components/VideoPlayerModal";
import { fetchJsonWithRetry } from "@/lib/fetch-with-retry";

type ResourceTab = "videos" | "notes" | "DppNotes" | "DppVideos" | "exercises";

interface ContentItem {
  _id: string;
  id: string;
  topic: string;
  name: string;
  teacherName?: string;
  duration?: string;
  startTime?: string;
  url?: string;
  hlsUrl?: string;
  mpdUrl?: string;
  fallbackUrl?: string;
  pdfUrl?: string;
  pdfFilename?: string;
  quizId?: string;
  videoDetails?: {
    _id?: string;
    image?: string;
    duration?: string;
    videoUrl?: string;
    mpdUrl?: string;
  };
}

const TABS: { key: ResourceTab; label: string }[] = [
  { key: "videos", label: "Lectures" },
  { key: "notes", label: "Notes" },
  { key: "DppNotes", label: "DPP PDF" },
  { key: "DppVideos", label: "DPP Video" },
  { key: "exercises", label: "DPP Quiz" },
];

function formatDate(iso?: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

export default function TopicResourcesPage() {
  const params = useParams<{ batchId: string; subjectId: string; topicId: string }>();
  const batchId = decodeURIComponent(params.batchId || "");
  const subjectId = decodeURIComponent(params.subjectId || "");
  const topicId = decodeURIComponent(params.topicId || "");

  const [activeTab, setActiveTab] = useState<ResourceTab>("videos");
  const [items, setItems] = useState<ContentItem[]>([]);
  const [subjectName, setSubjectName] = useState("Subject");
  const [chapterName, setChapterName] = useState("Chapter Resources");
  const [loading, setLoading] = useState(true);
  const [activePdf, setActivePdf] = useState<PdfModalInfo | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoModalInfo | null>(null);

  const fetchTabItems = useCallback(
    async (tabKey: ResourceTab) => {
      if (!batchId || !subjectId || !topicId) return;
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          tag: topicId,
          contentType: tabKey,
          page: "1",
          limit: "30",
        });
        const data = await fetchJsonWithRetry(
          `/api/batches/${encodeURIComponent(batchId)}/subjects/${encodeURIComponent(subjectId)}/contents?${qs.toString()}`,
          3,
          1200,
        );
        if (data?.success) {
          setItems(Array.isArray(data.data) ? (data.data as ContentItem[]) : []);
          const subj = data.subject as { name?: string } | null;
          const topicMeta = data.topicMeta as { name?: string } | null;
          if (subj?.name) setSubjectName(subj.name);
          if (topicMeta?.name) setChapterName(topicMeta.name);
        } else {
          setItems([]);
        }
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    },
    [batchId, subjectId, topicId],
  );

  useEffect(() => {
    fetchTabItems(activeTab);
  }, [activeTab, fetchTabItems]);

  const triggerDirectDownload = async (title: string, url: string, filename?: string) => {
    try {
      const dlUrl = url.includes("?") ? `${url}&download=1` : `${url}?download=1`;
      const res = await fetch(dlUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename || `${title.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        { label: "Subjects", href: `/batch/${encodeURIComponent(batchId)}` },
        {
          label: subjectName,
          href: `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}`,
        },
        { label: chapterName },
      ]}
    >
      <div className="page-header">
        <h1 className="page-title">{chapterName}</h1>
        <p className="page-subtitle">
          Watch lectures (HLS &amp; MPEG-DASH), read class notes, solve DPPs &amp; attempt quizzes
        </p>
      </div>

      <div className="tabs-bar">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab-btn ${activeTab === t.key ? "active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="list-stack">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="item-row">
              <div className="skeleton w-full" style={{ height: 58 }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="item-row flex-col justify-center text-center py-12 gap-3">
          <p className="text-[var(--text-muted)]">
            No {TABS.find((t) => t.key === activeTab)?.label} available in this chapter yet.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fetchTabItems(activeTab)}
          >
            Retry
          </button>
        </div>
      ) : activeTab === "videos" || activeTab === "DppVideos" ? (
        <div className="list-stack">
          {items.map((item) => {
            const thumb = item.videoDetails?.image || "";
            const scheduleHref = `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicId)}/schedule/${encodeURIComponent(item.id)}`;
            const watchParams = new URLSearchParams({
              batchId,
              subjectId,
              topicId,
              lectureId: item.id,
              title: item.topic || item.name,
              duration: item.duration || "",
              hlsUrl: item.hlsUrl || "",
              mpdUrl: item.mpdUrl || "",
              fallbackUrl: item.fallbackUrl || "",
            });

            return (
              <div key={item.id} className="item-row">
                <div className="item-left">
                  <div className="item-video-thumb">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt={item.topic} referrerPolicy="no-referrer" />
                    ) : (
                      <div className="card-thumb-placeholder">▶</div>
                    )}
                  </div>
                  <div className="item-details">
                    <div className="item-title">{item.topic || item.name}</div>
                    <div className="item-meta">
                      {item.teacherName && <span>{item.teacherName}</span>}
                      {item.duration && <span>· {item.duration}</span>}
                      {item.startTime && <span>· {formatDate(item.startTime)}</span>}
                    </div>
                  </div>
                </div>
                <div className="item-actions-group">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      setActiveVideo({
                        lectureId: item.id,
                        batchId,
                        subjectId,
                        title: item.topic || item.name,
                        duration: item.duration,
                        hlsUrl: item.hlsUrl,
                        mpdUrl: item.mpdUrl,
                        fallbackUrl: item.fallbackUrl,
                      })
                    }
                  >
                    ▶ Play
                  </button>
                  <Link href={`/watch?${watchParams.toString()}`} className="btn btn-secondary">
                    Watch Page
                  </Link>
                  <Link href={scheduleHref} className="btn btn-secondary">
                    Notes &amp; more
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : activeTab === "notes" || activeTab === "DppNotes" ? (
        <div className="notes-grid">
          {items.map((item) => {
            const badge = activeTab === "DppNotes" ? "DPP PDF" : "Class Notes";
            const pdfUrl = item.pdfUrl || `/api/pdf?title=${encodeURIComponent(item.topic)}`;
            return (
              <div key={item.id} className="note-card">
                <div>
                  <span className="badge badge-primary mb-2">{badge}</span>
                  <h3 className="note-card-title">{item.topic || item.name}</h3>
                  <span className="note-card-date">
                    {formatDate(item.startTime) || "PDF Document"}
                  </span>
                </div>
                <div className="note-card-actions">
                  <button
                    type="button"
                    className="note-action-btn"
                    onClick={() =>
                      setActivePdf({
                        title: item.topic || item.name,
                        url: pdfUrl,
                        filename: item.pdfFilename,
                      })
                    }
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <span>See</span>
                  </button>
                  <button
                    type="button"
                    className="note-action-btn"
                    onClick={() =>
                      triggerDirectDownload(item.topic || item.name, pdfUrl, item.pdfFilename)
                    }
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Download</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="list-stack">
          {items.map((item) => {
            const qId = item.quizId || item.id;
            const quizHref = `/dpp-quiz/${encodeURIComponent(qId)}?batchId=${encodeURIComponent(batchId)}&subjectId=${encodeURIComponent(subjectId)}&topicId=${encodeURIComponent(topicId)}`;
            return (
              <div key={item.id} className="item-row">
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
                      <path d="M9 11l3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                  </div>
                  <div className="item-details">
                    <div className="item-title">{item.topic || item.name}</div>
                    <div className="item-meta">
                      <span>{item.duration || "Interactive DPP Quiz"}</span>
                      {item.startTime && <span>· {formatDate(item.startTime)}</span>}
                    </div>
                  </div>
                </div>
                <Link href={quizHref} className="btn btn-primary">
                  Start Quiz →
                </Link>
              </div>
            );
          })}
        </div>
      )}

      <PdfOptionsModal pdf={activePdf} onClose={() => setActivePdf(null)} />
      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </AppShell>
  );
}
