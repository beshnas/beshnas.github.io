import { and, desc, eq, isNull, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { businesses, InsertBusiness, InsertUser, users, votes } from "../drizzle/schema";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sqlText = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sqlText === "string" && /^\s*(select|show)\b/i.test(sqlText);
}

function createDb(uri: string) {
  const pool = mysql.createPool({ uri, connectionLimit: 10, maxIdle: 5, idleTimeout: IDLE_TIMEOUT_MS });
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }
  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

function isDuplicateEntryError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const candidate = current as { code?: unknown; errno?: unknown; cause?: unknown };
    if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
    current = candidate.cause;
  }
  return false;
}

function safeDbErrorCode(error: unknown): string {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const candidate = current as { code?: unknown; errno?: unknown; cause?: unknown };
    if (typeof candidate.code === "string" && /^[A-Z0-9_]{1,40}$/.test(candidate.code)) return candidate.code;
    if (typeof candidate.errno === "number" && Number.isInteger(candidate.errno)) return `ERRNO_${candidate.errno}`;
    current = candidate.cause;
  }
  return "UNKNOWN";
}

function buildUserWrite(user: InsertUser): { values: InsertUser; updateSet: Record<string, unknown> } {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod", "teamRole"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      const value = user[field] ?? null;
      values[field] = value;
      updateSet[field] = value;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  return { values, updateSet };
}

export async function upsertUser(user: InsertUser): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const { values, updateSet } = buildUserWrite(user);
  try {
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error(`[Database] Failed to upsert user (${safeDbErrorCode(error)})`);
    throw error;
  }
}

export async function createUserIfAbsent(user: InsertUser): Promise<{ inserted: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  try {
    await db.insert(users).values(buildUserWrite(user).values);
    return { inserted: true };
  } catch (error) {
    if (isDuplicateEntryError(error)) return { inserted: false };
    console.error(`[Database] Failed to create user (${safeDbErrorCode(error)})`);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function updateUserTeamRole(
  openId: string,
  expectedRole: string | null,
  teamRole: string | null,
  lastSignedIn: Date,
): Promise<{ updated: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const result = await db.update(users).set({ teamRole, lastSignedIn }).where(and(
    eq(users.openId, openId),
    expectedRole === null ? isNull(users.teamRole) : eq(users.teamRole, expectedRole),
  ));
  const header = Array.isArray(result) ? result[0] : result;
  return { updated: Number((header as { affectedRows?: number }).affectedRows ?? 0) === 1 };
}

export function getCurrentPeriodKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date).reduce<Record<string, string>>((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  let day = Number(parts.day);
  let month = Number(parts.month);
  let year = Number(parts.year);
  const weekday = weekdayMap[parts.weekday] ?? 0;
  const hour = Number(parts.hour === "24" ? "0" : parts.hour);
  const beforeReset = weekday === 4 && hour < 12;
  const daysSinceThursday = (weekday + 7 - 4) % 7 + (beforeReset ? 7 : 0);
  const anchor = new Date(Date.UTC(year, month - 1, day - daysSinceThursday));
  year = anchor.getUTCFullYear();
  month = anchor.getUTCMonth() + 1;
  day = anchor.getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

type RankedRow = {
  id: number;
  slug: string;
  name: string;
  category: string;
  phone: string;
  address: string;
  description: string | null;
  latitude: number;
  longitude: number;
  imageUrl: string;
  imageKey: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  positiveVotes: number;
  negativeVotes: number;
};

const businessFields = {
  id: businesses.id,
  slug: businesses.slug,
  name: businesses.name,
  category: businesses.category,
  phone: businesses.phone,
  address: businesses.address,
  description: businesses.description,
  latitude: businesses.latitude,
  longitude: businesses.longitude,
  imageUrl: businesses.imageUrl,
  imageKey: businesses.imageKey,
  status: businesses.status,
  rejectionReason: businesses.rejectionReason,
  submittedAt: businesses.submittedAt,
  reviewedAt: businesses.reviewedAt,
  approvedAt: businesses.approvedAt,
  createdAt: businesses.createdAt,
  updatedAt: businesses.updatedAt,
};

function countExpression(value: "positive" | "negative") {
  return sql<number>`COALESCE(SUM(CASE WHEN ${votes.value} = ${value} THEN 1 ELSE 0 END), 0)`;
}

function normalizeRanked(row: Record<string, unknown>): RankedRow {
  return {
    ...(row as Omit<RankedRow, "positiveVotes" | "negativeVotes">),
    positiveVotes: Number(row.positiveVotes ?? 0),
    negativeVotes: Number(row.negativeVotes ?? 0),
  };
}

async function rankedBusinesses(options: { search?: string; category?: string; order: "positive" | "negative" | "recent"; limit: number }) {
  const db = await getDb();
  if (!db) return [] as RankedRow[];
  const periodKey = getCurrentPeriodKey();
  const conditions = [eq(businesses.status, "approved" as const)];
  if (options.category && options.category !== "همه") conditions.push(eq(businesses.category, options.category));
  if (options.search) {
    const term = `%${options.search}%`;
    conditions.push(or(like(businesses.name, term), like(businesses.category, term), like(businesses.address, term))!);
  }
  const positive = countExpression("positive");
  const negative = countExpression("negative");
  const ordering = options.order === "positive" ? desc(positive) : options.order === "negative" ? desc(negative) : desc(businesses.createdAt);
  const rows = await db.select({ ...businessFields, positiveVotes: positive, negativeVotes: negative })
    .from(businesses)
    .leftJoin(votes, and(eq(votes.businessId, businesses.id), eq(votes.periodKey, periodKey)))
    .where(and(...conditions))
    .groupBy(businesses.id)
    .orderBy(ordering, desc(businesses.createdAt))
    .limit(options.limit);
  return rows.map(row => normalizeRanked(row as unknown as Record<string, unknown>));
}

export async function getFeaturedBusinesses() {
  const [positive, negative] = await Promise.all([
    rankedBusinesses({ order: "positive", limit: 6 }),
    rankedBusinesses({ order: "negative", limit: 6 }),
  ]);
  return { periodKey: getCurrentPeriodKey(), positive, negative };
}

export async function listApprovedBusinesses(search?: string, category?: string) {
  return rankedBusinesses({ search, category, order: "recent", limit: 60 });
}

export async function getBusinessBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const row = await db.select(businessFields).from(businesses)
    .where(and(eq(businesses.slug, slug), eq(businesses.status, "approved")))
    .limit(1);
  if (!row[0]) return undefined;
  const periodKey = getCurrentPeriodKey();
  const counts = await db.select({ positiveVotes: countExpression("positive"), negativeVotes: countExpression("negative") })
    .from(votes)
    .where(and(eq(votes.businessId, row[0].id), eq(votes.periodKey, periodKey)));
  return { ...row[0], positiveVotes: Number(counts[0]?.positiveVotes ?? 0), negativeVotes: Number(counts[0]?.negativeVotes ?? 0), periodKey };
}

export async function insertBusiness(values: InsertBusiness) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(businesses).values(values);
  const created = await db.select(businessFields).from(businesses).where(eq(businesses.slug, values.slug)).limit(1);
  return created[0];
}

export async function listPendingBusinesses() {
  const db = await getDb();
  if (!db) return [];
  return db.select(businessFields).from(businesses).where(eq(businesses.status, "pending")).orderBy(desc(businesses.submittedAt)).limit(100);
}

export async function reviewBusiness(id: number, status: "approved" | "rejected", rejectionReason?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(businesses).set({
    status,
    rejectionReason: status === "rejected" ? rejectionReason ?? null : null,
    reviewedAt: new Date(),
    approvedAt: status === "approved" ? new Date() : null,
  }).where(eq(businesses.id, id));
  return db.select(businessFields).from(businesses).where(eq(businesses.id, id)).limit(1);
}

export async function insertVote(businessId: number, voterHash: string, value: "positive" | "negative") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const business = await db.select({ id: businesses.id }).from(businesses).where(and(eq(businesses.id, businessId), eq(businesses.status, "approved"))).limit(1);
  if (!business[0]) throw new Error("BUSINESS_NOT_FOUND");
  try {
    await db.insert(votes).values({ businessId, voterHash, value, periodKey: getCurrentPeriodKey() });
  } catch (error) {
    if (isDuplicateEntryError(error)) throw new Error("ALREADY_VOTED");
    throw error;
  }
  return { periodKey: getCurrentPeriodKey() };
}
