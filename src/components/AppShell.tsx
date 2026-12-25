"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface AppShellProps {
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
  hideTelegramPopup?: boolean;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AppShell({
  breadcrumbs = [{ label: "Batches" }],
  children,
  hideTelegramPopup = false,
}: AppShellProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [countdownText, setCountdownText] = useState("24:00:00");
  const [showTgModal, setShowTgModal] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("pw_static_theme");
      if (saved === "light") {
        setTheme("light");
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        setTheme("dark");
        document.documentElement.removeAttribute("data-theme");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    let isAdmin = false;

    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (data?.expiresAt) expiresAt = Number(data.expiresAt);
        if (data?.isAdmin) isAdmin = true;
      })
      .catch(() => {});

    const tick = () => {
      if (isAdmin) {
        setCountdownText("ADMIN ∞");
        return;
      }
      setCountdownText(formatCountdown(expiresAt - Date.now()));
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (hideTelegramPopup) return;
    try {
      const dismissed = localStorage.getItem("pw_tg_popup_dismissed");
      if (!dismissed) {
        const t = setTimeout(() => setShowTgModal(true), 700);
        return () => clearTimeout(t);
      }
    } catch {
      // ignore
    }
  }, [hideTelegramPopup]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("pw_static_theme", next);
    } catch {
      // ignore
    }
    if (next === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/session", { method: "DELETE" });
    } catch {
      // ignore
    }
    router.push("/key");
  };

  const dismissTgModal = () => {
    setShowTgModal(false);
    try {
      localStorage.setItem("pw_tg_popup_dismissed", "1");
    } catch {
      // ignore
    }
  };

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <Link href="/" className="brand-link">
            <div className="brand-icon">PW</div>
            <div className="brand-info">
              <span className="brand-title">STUDY VIBE</span>
              <span className="brand-badge">PW</span>
            </div>
          </Link>

          <div className="header-actions">
            <a
              href="https://t.me/studyvibe_official"
              target="_blank"
              rel="noopener noreferrer"
              className="header-tg-btn"
              title="Join Study Vibe Official on Telegram"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
              </svg>
              <span className="header-tg-text">Telegram</span>
            </a>

            <Link
              href="/key"
              className="session-countdown"
              title="Access session remaining (Click to manage key)"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{countdownText}</span>
            </Link>

            <button
              onClick={toggleTheme}
              className="icon-btn"
              title="Toggle Theme"
              aria-label="Toggle Theme"
              type="button"
            >
              {theme === "dark" ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="5" />
                  <path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            <button
              onClick={handleLogout}
              className="icon-btn icon-btn-logout"
              title="Logout & Reset Session Key"
              aria-label="Logout"
              type="button"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <nav className="breadcrumbs-bar" aria-label="Breadcrumb">
        <div className="breadcrumbs-inner">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <span>/</span>}
                {isLast || !crumb.href ? (
                  <span className={`crumb ${isLast ? "active" : ""}`}>{crumb.label}</span>
                ) : (
                  <Link href={crumb.href} className="crumb">
                    {crumb.label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </nav>

      <main className="main-container">{children}</main>

      {showTgModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="tg-modal-card">
            <button
              type="button"
              onClick={dismissTgModal}
              className="modal-close-btn tg-close-btn"
              aria-label="Close Telegram pop-up"
            >
              ✕
            </button>
            <div className="tg-modal-icon-wrap">
              <div className="tg-modal-icon">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                </svg>
              </div>
            </div>
            <span className="tg-modal-badge">Official Community</span>
            <h2 className="tg-modal-title">Join Study Vibe Official</h2>
            <p className="tg-modal-desc">
              Get real-time PW batch updates, lecture streams, class notes PDFs, DPPs, and
              24-hour backup keys directly on our official Telegram channel.
            </p>
            <div className="tg-modal-actions">
              <a
                href="https://t.me/studyvibe_official"
                target="_blank"
                rel="noopener noreferrer"
                className="tg-primary-btn"
                onClick={dismissTgModal}
              >
                <span>Join Telegram Channel ↗</span>
              </a>
              <button type="button" onClick={dismissTgModal} className="tg-secondary-btn">
                Already Joined / Continue
              </button>
            </div>
          </div>
        </div>
      )}

      <a
        href="https://t.me/studyvibe_official"
        target="_blank"
        rel="noopener noreferrer"
        className="floating-tg-btn"
        title="Join Study Vibe Official on Telegram"
        aria-label="Join Study Vibe Official on Telegram"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
        </svg>
      </a>
    </>
  );
}
