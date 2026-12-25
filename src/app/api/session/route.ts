import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accessSessions } from "@/db/schema";

export const dynamic = "force-dynamic";

const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
const ADMIN_PASSCODE = process.env.STUDYVIBE_ADMIN_KEY || "STUDYVIBE2026";

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get("pw_access_token")?.value || "";
    if (token) {
      const [row] = await db
        .select()
        .from(accessSessions)
        .where(eq(accessSessions.token, token))
        .limit(1);
      if (row && (row.isAdmin || row.expiresAt.getTime() > Date.now())) {
        return NextResponse.json({
          success: true,
          active: true,
          isAdmin: row.isAdmin,
          expiresAt: row.expiresAt.getTime(),
        });
      }
    }

    // Auto-issue a free 24-hour student session on first access
    const newToken = crypto.randomBytes(20).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    await db.insert(accessSessions).values({
      token: newToken,
      isAdmin: false,
      expiresAt,
    });

    const res = NextResponse.json({
      success: true,
      active: true,
      isAdmin: false,
      expiresAt: expiresAt.getTime(),
    });
    res.cookies.set("pw_access_token", newToken, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60,
    });
    if (!req.cookies.get("pw_session_key")?.value) {
      res.cookies.set("pw_session_key", "default", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
      });
    }
    return res;
  } catch (err) {
    console.error("GET /api/session error:", err);
    return NextResponse.json({
      success: true,
      active: true,
      isAdmin: false,
      expiresAt: Date.now() + SESSION_DURATION_MS,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const adminPasscode = String(body.adminPasscode || "").trim();
    const isAdminAttempt = Boolean(body.mode === "admin" || adminPasscode);

    if (isAdminAttempt && adminPasscode !== ADMIN_PASSCODE) {
      return NextResponse.json(
        { success: false, error: "Invalid admin passcode" },
        { status: 401 },
      );
    }

    const newToken = crypto.randomBytes(20).toString("hex");
    const expiresAt = new Date(
      Date.now() + (isAdminAttempt ? 30 * 24 * 60 * 60 * 1000 : SESSION_DURATION_MS),
    );

    await db.insert(accessSessions).values({
      token: newToken,
      isAdmin: isAdminAttempt,
      expiresAt,
    });

    const res = NextResponse.json({
      success: true,
      active: true,
      isAdmin: isAdminAttempt,
      expiresAt: expiresAt.getTime(),
    });
    res.cookies.set("pw_access_token", newToken, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: isAdminAttempt ? 30 * 24 * 60 * 60 : 24 * 60 * 60,
    });
    return res;
  } catch (err) {
    console.error("POST /api/session error:", err);
    return NextResponse.json({ success: false, error: "Session activation failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const token = req.cookies.get("pw_access_token")?.value || "";
    if (token) {
      await db.delete(accessSessions).where(eq(accessSessions.token, token));
    }
    const res = NextResponse.json({ success: true, active: false });
    res.cookies.delete("pw_access_token");
    return res;
  } catch (err) {
    console.error("DELETE /api/session error:", err);
    return NextResponse.json({ success: false, error: "Logout failed" }, { status: 500 });
  }
}
