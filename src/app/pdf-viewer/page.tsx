"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";

function PdfViewerContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const rawUrl = sp.get("url") || "/api/pdf?title=Class_Notes";
  const title = sp.get("title") || "Class Notes PDF";

  const downloadUrl = rawUrl.includes("?") ? `${rawUrl}&download=1` : `${rawUrl}?download=1`;

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        { label: "PDF Viewer" },
        { label: title },
      ]}
      hideTelegramPopup
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => router.back()} className="btn btn-secondary">
            ← Back
          </button>
          <h1 className="text-base sm:text-lg font-bold truncate max-w-md">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <a href={rawUrl} target="_blank" rel="noopener noreferrer" className="btn btn-blue">
            Open in New Tab ↗
          </a>
          <a href={downloadUrl} download className="btn btn-green">
            Download PDF
          </a>
          <Link href="/" className="btn btn-secondary">
            Batches
          </Link>
        </div>
      </div>

      <div className="w-full h-[78vh] rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
        <iframe
          src={rawUrl}
          title={title}
          className="w-full h-full border-0 bg-white"
        />
      </div>
    </AppShell>
  );
}

export default function PdfViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-400">
          Loading PDF Viewer...
        </div>
      }
    >
      <PdfViewerContent />
    </Suspense>
  );
}
