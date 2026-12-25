import fs from "fs";
import path from "path";
import { eq, count } from "drizzle-orm";
import { db } from "@/db";
import { batches } from "@/db/schema";

export interface RawBatchItem {
  _id: string;
  name: string;
  byName?: string;
  startDate?: string;
  endDate?: string;
  language?: string;
  previewImage?: string;
  feeTotal?: number;
  type?: string;
  slug?: string;
}

const globalForCatalog = globalThis as typeof globalThis & {
  __pwBatchesCatalog?: RawBatchItem[];
  __pwCatalogSeeded?: boolean;
};

export function detectExamCategory(name: string, byName = ""): string {
  const hay = `${name} ${byName}`.toLowerCase();
  if (/\b(jee|iit|arjuna jee|lakshya jee|prayas)\b/.test(hay)) return "JEE";
  if (/\b(neet|yakeen|mbbs|medical|aiims)\b/.test(hay)) return "NEET";
  if (/\b(gate|ies|ese)\b/.test(hay)) return "GATE";
  if (/\b(upsc|ias|pcs|ssc|caiib|jaiib|banking|ibps|sbi|rbi)\b/.test(hay)) return "COMPETITIVE";
  if (/\b(11th|12th|class 11|class 12|parishram|uday|cbse|board)\b/.test(hay)) return "BOARD";
  if (/\b(9th|10th|class 9|class 10|udaan|neev|foundation|olympiad)\b/.test(hay)) return "FOUNDATION";
  return "JEE";
}

export function loadBatchesCatalog(): RawBatchItem[] {
  if (globalForCatalog.__pwBatchesCatalog) {
    return globalForCatalog.__pwBatchesCatalog;
  }

  const filePath = path.join(process.cwd(), "src", "data", "batches.json");
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    const list: RawBatchItem[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.batches)
        ? parsed.batches
        : [];
    globalForCatalog.__pwBatchesCatalog = list;
    return list;
  } catch (err) {
    console.error("Failed to read batches.json:", err);
    return [];
  }
}

export async function ensureFeaturedBatchesSeeded(): Promise<void> {
  if (globalForCatalog.__pwCatalogSeeded) return;

  try {
    const [{ value: existingCount }] = await db.select({ value: count() }).from(batches);
    if (existingCount > 0) {
      globalForCatalog.__pwCatalogSeeded = true;
      return;
    }

    const catalog = loadBatchesCatalog();
    const topItems = catalog.slice(0, 120);
    if (topItems.length === 0) return;

    const rows = topItems.map((b, idx) => ({
      id: b._id,
      name: b.name || "Untitled Batch",
      byName: b.byName || "",
      startDate: b.startDate || "",
      endDate: b.endDate || "",
      language: b.language || "Hinglish",
      previewImage: b.previewImage || "",
      feeTotal: Number(b.feeTotal || 0),
      type: b.type || "E_BATCH",
      slug: b.slug || b._id,
      examCategory: detectExamCategory(b.name || "", b.byName || ""),
      isFeatured: idx < 24,
    }));

    await db.insert(batches).values(rows).onConflictDoNothing();
    globalForCatalog.__pwCatalogSeeded = true;
  } catch (err) {
    console.error("Error seeding featured batches:", err);
  }
}

export async function getBatchesPaginated(opts: {
  page?: number;
  limit?: number;
  q?: string;
}) {
  await ensureFeaturedBatchesSeeded();

  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(100, Math.max(1, opts.limit || 48));
  const q = (opts.q || "").trim().toLowerCase();

  const catalog = loadBatchesCatalog();
  if (catalog.length > 0) {
    const filtered = q
      ? catalog.filter((b) => {
          const hay = `${b.name || ""} ${b.byName || ""} ${b.language || ""} ${b.slug || ""}`.toLowerCase();
          return hay.includes(q);
        })
      : catalog;

    const start = (page - 1) * limit;
    const slice = filtered.slice(start, start + limit).map((b) => ({
      _id: b._id,
      id: b._id,
      name: b.name,
      byName: b.byName || "",
      startDate: b.startDate || "",
      endDate: b.endDate || "",
      language: b.language || "Hinglish",
      previewImage: b.previewImage || "",
      feeTotal: Number(b.feeTotal || 0),
      type: b.type || "E_BATCH",
      slug: b.slug || b._id,
      examCategory: detectExamCategory(b.name || "", b.byName || ""),
    }));

    return {
      batches: slice,
      totalCount: filtered.length,
      catalogTotal: catalog.length,
      page,
      limit,
      hasMore: start + slice.length < filtered.length,
    };
  }

  const dbBatches = await db.select().from(batches).limit(limit).offset((page - 1) * limit);
  return {
    batches: dbBatches.map((b) => ({
      _id: b.id,
      id: b.id,
      name: b.name,
      byName: b.byName || "",
      startDate: b.startDate || "",
      endDate: b.endDate || "",
      language: b.language || "Hinglish",
      previewImage: b.previewImage || "",
      feeTotal: b.feeTotal,
      type: b.type || "E_BATCH",
      slug: b.slug || b.id,
      examCategory: b.examCategory || "GENERAL",
    })),
    totalCount: dbBatches.length,
    catalogTotal: dbBatches.length,
    page,
    limit,
    hasMore: false,
  };
}

export async function ensureBatchInDb(batchId: string) {
  await ensureFeaturedBatchesSeeded();
  const [existing] = await db.select().from(batches).where(eq(batches.id, batchId)).limit(1);
  if (existing) return existing;

  const catalog = loadBatchesCatalog();
  const found = catalog.find((b) => b._id === batchId || b.slug === batchId);
  if (!found) {
    const fallback = {
      id: batchId,
      name: "PW Study Vibe Batch",
      byName: "Complete Preparation Batch",
      startDate: "2026",
      endDate: "2027",
      language: "Hinglish",
      previewImage: "",
      feeTotal: 1999,
      type: "E_BATCH",
      slug: batchId,
      examCategory: "JEE",
      isFeatured: false,
    };
    await db.insert(batches).values(fallback).onConflictDoNothing();
    return fallback;
  }

  const row = {
    id: found._id,
    name: found.name || "Untitled Batch",
    byName: found.byName || "",
    startDate: found.startDate || "",
    endDate: found.endDate || "",
    language: found.language || "Hinglish",
    previewImage: found.previewImage || "",
    feeTotal: Number(found.feeTotal || 0),
    type: found.type || "E_BATCH",
    slug: found.slug || found._id,
    examCategory: detectExamCategory(found.name || "", found.byName || ""),
    isFeatured: false,
  };
  await db.insert(batches).values(row).onConflictDoNothing();
  return row;
}
