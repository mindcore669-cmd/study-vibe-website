"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export interface PdfModalInfo {
  title: string;
  url: string;
  filename?: string;
}

interface PdfOptionsModalProps {
  pdf: PdfModalInfo | null;
  onClose: () => void;
}

function makeFilename(title: string): string {
  const clean = title
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");
  return `${clean || "Class_Notes"}.pdf`;
}

export default function PdfOptionsModal({ pdf, onClose }: PdfOptionsModalProps) {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);

  if (!pdf) return null;

  const filename = pdf.filename || makeFilename(pdf.title);

  const handleSee = () => {
    const target = `/pdf-viewer?url=${encodeURIComponent(pdf.url)}&title=${encodeURIComponent(pdf.title)}`;
    onClose();
    router.push(target);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const downloadUrl = pdf.url.includes("?")
        ? `${pdf.url}&download=1`
        : `${pdf.url}?download=1`;
      const res = await fetch(downloadUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch {
      window.open(pdf.url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pdf-modal-card">
        <div className="modal-header">
          <div className="pdf-tag-row">
            <span className="pdf-badge">PDF</span>
            <span className="pdf-top-title">Class Notes</span>
          </div>
          <button
            onClick={onClose}
            className="modal-close-btn"
            aria-label="Close Dialog"
            type="button"
          >
            ✕
          </button>
        </div>
        <div className="pdf-modal-body">
          <div className="pdf-golden-icon">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
          </div>
          <h2 className="pdf-main-title">{pdf.title}</h2>
          <div className="pdf-filename-pill">{filename}</div>

          <div className="pdf-actions-grid">
            <button onClick={handleSee} className="btn btn-blue" type="button">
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
              onClick={handleDownload}
              disabled={downloading}
              className="btn btn-green"
              type="button"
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
              <span>{downloading ? "Downloading..." : "Download"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
