import { ObjectId } from "mongodb";
import { env } from "../config/env.js";
import { getDb } from "../config/mongo.js";

const COL = {
  users: "users",
  orders: "orders",
  proRequests: "pro_requests",
  aiUsage: "ai_usage",
  auditLogs: "audit_logs",
  progress: "systemv_progress",
  sandboxDrafts: "systemv_sandbox_drafts"
};

const VALID_APPS = ["systemv", "esim", "vplay", "all_access"];
const MAX_DRAFT_BYTES = 200 * 1024;

const todayUtc = () => new Date().toISOString().slice(0, 10);

function toDateOrNull(val) {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isFuture(val) {
  if (!val) return true;
  const d = toDateOrNull(val);
  return d ? d.getTime() > Date.now() : false;
}

export function normalizeTargetApp(targetApp, fallback = "systemv") {
  const v = String(targetApp || "").trim().toLowerCase();
  if (VALID_APPS.includes(v)) return v;
  if (v === "semester_pro") return "systemv";
  if (v === "bundle_pro") return "all_access";
  return fallback;
}

function defaultEntitlements(isAdmin = false) {
  return {
    allAccess: Boolean(isAdmin),
    allAccessExpiresAt: null,
    systemv: { pro: Boolean(isAdmin), expiresAt: null },
    esim: { pro: Boolean(isAdmin), expiresAt: null },
    vplay: { pro: Boolean(isAdmin), expiresAt: null }
  };
}

function normalizeEntitlements(ent, role) {
  const base = defaultEntitlements(role === "admin");
  if (!ent || typeof ent !== "object") return base;
  return {
    allAccess: Boolean(ent.allAccess),
    allAccessExpiresAt: toDateOrNull(ent.allAccessExpiresAt),
    systemv: {
      pro: Boolean(ent.systemv?.pro),
      expiresAt: toDateOrNull(ent.systemv?.expiresAt)
    },
    esim: {
      pro: Boolean(ent.esim?.pro),
      expiresAt: toDateOrNull(ent.esim?.expiresAt)
    },
    vplay: {
      pro: Boolean(ent.vplay?.pro),
      expiresAt: toDateOrNull(ent.vplay?.expiresAt)
    }
  };
}

export function hasActiveAppPro(user, app = "systemv") {
  if (!user) return false;
  if (user.role === "admin") return true;
  const ent = user.entitlements;
  if (ent && typeof ent === "object") {
    if (ent.allAccess && isFuture(ent.allAccessExpiresAt)) return true;
    const appEnt = ent[app];
    if (appEnt && appEnt.pro && isFuture(appEnt.expiresAt)) return true;
    return false;
  }
  return false;
}

export function isProActive(user) {
  return hasActiveAppPro(user, "systemv");
}

function getLatestProExpiry(user, app = "systemv") {
  const ent = user?.entitlements;
  if (!ent) return null;
  const candidates = [];
  if (ent.allAccess && ent.allAccessExpiresAt) {
    const d = toDateOrNull(ent.allAccessExpiresAt);
    if (d) candidates.push(d);
  }
  const appEnt = ent[app];
  if (appEnt?.pro && appEnt.expiresAt) {
    const d = toDateOrNull(appEnt.expiresAt);
    if (d) candidates.push(d);
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.getTime() - a.getTime());
  return candidates[0].toISOString();
}

export function buildCustomClaims(user) {
  const ent = normalizeEntitlements(user?.entitlements, user?.role);
  const allAccessActive = Boolean(ent.allAccess && isFuture(ent.allAccessExpiresAt));
  const systemvPro = allAccessActive || Boolean(ent.systemv.pro && isFuture(ent.systemv.expiresAt));
  const esimPro = allAccessActive || Boolean(ent.esim.pro && isFuture(ent.esim.expiresAt));
  const vplayPro = allAccessActive || Boolean(ent.vplay.pro && isFuture(ent.vplay.expiresAt));

  const expDates = [
    ent.allAccess ? ent.allAccessExpiresAt : null,
    ent.systemv.pro ? ent.systemv.expiresAt : null,
    ent.esim.pro ? ent.esim.expiresAt : null,
    ent.vplay.pro ? ent.vplay.expiresAt : null
  ]
    .map(toDateOrNull)
    .filter(Boolean)
    .sort((a, b) => b.getTime() - a.getTime());

  return {
    admin: user?.role === "admin",
    pro: {
      systemv: systemvPro,
      esim: esimPro,
      vplay: vplayPro,
      allAccess: allAccessActive
    },
    proExp: expDates.length ? Math.floor(expDates[0].getTime() / 1000) : null
  };
}

function serializeUser(doc) {
  if (!doc) return null;
  const ent = normalizeEntitlements(doc.entitlements, doc.role);
  const normalized = {
    _id: doc._id,
    uid: doc._id,
    email: doc.email || "",
    displayName: doc.displayName || "",
    username: doc.username || "",
    avatarId: doc.avatarId || "glitch_fox",
    role: doc.role || "user",
    entitlements: {
      allAccess: ent.allAccess,
      allAccessExpiresAt: ent.allAccessExpiresAt ? ent.allAccessExpiresAt.toISOString() : null,
      systemv: {
        pro: ent.systemv.pro,
        expiresAt: ent.systemv.expiresAt ? ent.systemv.expiresAt.toISOString() : null
      },
      esim: {
        pro: ent.esim.pro,
        expiresAt: ent.esim.expiresAt ? ent.esim.expiresAt.toISOString() : null
      },
      vplay: {
        pro: ent.vplay.pro,
        expiresAt: ent.vplay.expiresAt ? ent.vplay.expiresAt.toISOString() : null
      }
    },
    stats: {
      totalXp: Number(doc.stats?.totalXp ?? doc.xp ?? 0),
      streakDays: Number(doc.stats?.streakDays ?? doc.streakDays ?? 0),
      lastActiveAt: doc.stats?.lastActiveAt ? new Date(doc.stats.lastActiveAt).toISOString() : null
    },
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null
  };

  const svActive = hasActiveAppPro(normalized, "systemv");
  return {
    ...normalized,
    xp: normalized.stats.totalXp,
    streakDays: normalized.stats.streakDays,
    plan: svActive ? "pro" : "free",
    proExpiresAt: getLatestProExpiry(normalized, "systemv"),
    isProActive: svActive
  };
}

function serializeProRequest(doc) {
  if (!doc) return null;
  return {
    id: doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id),
    uid: doc.uid,
    email: doc.email,
    fullName: doc.fullName || "",
    collegeOrOrg: doc.collegeOrOrg || "",
    targetApp: doc.targetApp || "systemv",
    planRequested: doc.planRequested || "semester_pro",
    amountPaid: doc.amountPaid || "299 INR",
    paymentRef: doc.paymentRef || "",
    notes: doc.notes || "",
    status: doc.status || "pending",
    reviewedBy: doc.reviewedBy || null,
    reviewNote: doc.reviewNote || "",
    grantedDays: doc.grantedDays ?? null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    reviewedAt: doc.reviewedAt ? new Date(doc.reviewedAt).toISOString() : null
  };
}

function sanitizeFilename(raw) {
  const base = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);
  if (!base) return "";
  return base.endsWith(".sv") || base.endsWith(".svh") ? base : `${base}.sv`;
}

// ---- Users ----

export async function upsertUserFromAuth({ uid, email, displayName }) {
  const db = getDb();
  const usersCol = db.collection(COL.users);
  const normalizedEmail = (email || "").toLowerCase();
  const isAdminEmail = env.adminEmails.includes(normalizedEmail);
  const now = new Date();

  const existing = await usersCol.findOne({ _id: uid });
  if (!existing) {
    const defaultUsername = (normalizedEmail.split("@")[0] || "sv_dev")
      .replace(/[^a-zA-Z0-9_]/g, "_")
      .slice(0, 20);
    const newDoc = {
      _id: uid,
      email: normalizedEmail,
      displayName: displayName || defaultUsername,
      username: defaultUsername,
      avatarId: "glitch_fox",
      role: isAdminEmail ? "admin" : "user",
      entitlements: defaultEntitlements(isAdminEmail),
      stats: {
        totalXp: 0,
        streakDays: 0,
        lastActiveAt: now
      },
      createdAt: now,
      updatedAt: now
    };
    try {
      await usersCol.insertOne(newDoc);
      return serializeUser(newDoc);
    } catch (err) {
      if (err?.code === 11000) {
        const retry =
          (await usersCol.findOne({ _id: uid })) ||
          (await usersCol.findOne({ email: normalizedEmail }));
        if (retry) return serializeUser(retry);
      }
      throw err;
    }
  }

  const updateSet = { "stats.lastActiveAt": now, updatedAt: now };
  if (isAdminEmail && existing.role !== "admin") {
    updateSet.role = "admin";
    updateSet.entitlements = defaultEntitlements(true);
  }
  await usersCol.updateOne({ _id: existing._id }, { $set: updateSet });
  const updated = await usersCol.findOne({ _id: existing._id });
  return serializeUser(updated);
}

export async function getUserByUid(uid) {
  const db = getDb();
  const doc = await db.collection(COL.users).findOne({ _id: uid });
  return serializeUser(doc);
}

export async function updateUserProfile(uid, { username, displayName, avatarId }) {
  const db = getDb();
  const setObj = { updatedAt: new Date() };
  if (username !== undefined && username !== null) {
    const clean = String(username).trim().replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 24);
    if (clean) setObj.username = clean;
  }
  if (displayName !== undefined && displayName !== null) {
    const clean = String(displayName).trim().slice(0, 60);
    if (clean) setObj.displayName = clean;
  }
  if (avatarId !== undefined && avatarId !== null) {
    const clean = String(avatarId).trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    if (clean) setObj.avatarId = clean;
  }
  const res = await db
    .collection(COL.users)
    .findOneAndUpdate({ _id: uid }, { $set: setObj }, { returnDocument: "after" });
  return serializeUser(res);
}

// ---- Progress (systemv_progress) ----

export async function getUserProgress(uid) {
  const db = getDb();
  const docs = await db
    .collection(COL.progress)
    .find({ uid })
    .sort({ updatedAt: -1 })
    .toArray();
  return docs.map((d) => ({
    itemType: d.itemType,
    itemId: d.itemId,
    status: d.status,
    score: d.score ?? null,
    xpAwarded: Number(d.xpAwarded || 0),
    metadata: d.metadata || {},
    completedAt: d.completedAt ? new Date(d.completedAt).toISOString() : null,
    updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : null
  }));
}

export async function recordUserProgress(
  uid,
  { itemType, itemId, status = "completed", score = null, xpGain = 0, metadata = {} }
) {
  const db = getDb();
  const progressCol = db.collection(COL.progress);
  const usersCol = db.collection(COL.users);
  const cleanId = String(itemId).slice(0, 120);
  const safeXp = Math.min(Math.max(Number(xpGain || 0), 0), 500);
  const now = new Date();

  const existing = await progressCol.findOne({ uid, itemType, itemId: cleanId });
  const isFirstCompletion =
    status === "completed" && (!existing || existing.status !== "completed");

  await progressCol.updateOne(
    { uid, itemType, itemId: cleanId },
    {
      $set: {
        status,
        score: score !== null ? score : (existing?.score ?? null),
        metadata: metadata && typeof metadata === "object" ? metadata : {},
        updatedAt: now,
        ...(isFirstCompletion ? { completedAt: now, xpAwarded: safeXp } : {})
      },
      $setOnInsert: {
        uid,
        itemType,
        itemId: cleanId,
        createdAt: now,
        ...(isFirstCompletion ? {} : { xpAwarded: 0 })
      }
    },
    { upsert: true }
  );

  let totalXp = 0;
  if (isFirstCompletion && safeXp > 0) {
    const updatedUser = await usersCol.findOneAndUpdate(
      { _id: uid },
      {
        $inc: { "stats.totalXp": safeXp },
        $set: { "stats.lastActiveAt": now, updatedAt: now }
      },
      { returnDocument: "after" }
    );
    totalXp = Number(updatedUser?.stats?.totalXp || 0);
  } else {
    const curUser = await usersCol.findOne({ _id: uid }, { projection: { "stats.totalXp": 1 } });
    totalXp = Number(curUser?.stats?.totalXp || 0);
  }

  return { xp: totalXp, firstCompletion: isFirstCompletion, xpAwarded: isFirstCompletion ? safeXp : 0 };
}

// ---- Sandbox Drafts (systemv_sandbox_drafts) ----

export async function listSandboxDrafts(uid) {
  const db = getDb();
  const docs = await db
    .collection(COL.sandboxDrafts)
    .find({ uid })
    .sort({ updatedAt: -1 })
    .limit(50)
    .toArray();
  return docs.map((d) => ({
    filename: d.filename,
    code: d.code || "",
    updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : null
  }));
}

export async function saveSandboxDraft(uid, { filename, code }) {
  const cleanName = sanitizeFilename(filename);
  if (!cleanName) {
    const err = new Error("A valid .sv filename is required.");
    err.status = 400;
    throw err;
  }
  const codeStr = String(code ?? "");
  if (Buffer.byteLength(codeStr, "utf8") > MAX_DRAFT_BYTES) {
    const err = new Error("Sandbox draft exceeds maximum size (200 KB).");
    err.status = 413;
    throw err;
  }

  const db = getDb();
  const now = new Date();
  await db.collection(COL.sandboxDrafts).updateOne(
    { uid, filename: cleanName },
    {
      $set: { code: codeStr, updatedAt: now },
      $setOnInsert: { uid, filename: cleanName, createdAt: now }
    },
    { upsert: true }
  );
  return { filename: cleanName, size: Buffer.byteLength(codeStr, "utf8"), updatedAt: now.toISOString() };
}

// ---- Pro Upgrade Requests ----

export async function getLatestProRequest(uid) {
  const db = getDb();
  const doc = await db
    .collection(COL.proRequests)
    .find({ uid })
    .sort({ createdAt: -1 })
    .limit(1)
    .next();
  return serializeProRequest(doc);
}

export async function createProRequest(uid, email, payload) {
  const db = getDb();
  const col = db.collection(COL.proRequests);
  const targetApp = normalizeTargetApp(
    payload.targetApp || payload.planRequested,
    "systemv"
  );
  const paymentRef = String(payload.paymentRef || "").trim().slice(0, 120);

  const pending = await col.findOne({ uid, targetApp, status: "pending" });
  if (pending) {
    const err = new Error(
      `You already have a pending Pro upgrade request for ${targetApp} awaiting admin review.`
    );
    err.status = 409;
    err.requestId = pending._id.toHexString();
    throw err;
  }

  const now = new Date();
  const doc = {
    uid,
    email: String(email || "").toLowerCase(),
    fullName: String(payload.fullName || "").trim().slice(0, 100),
    collegeOrOrg: String(payload.collegeOrOrg || "").trim().slice(0, 120),
    targetApp,
    planRequested:
      payload.planRequested === "all_access" || payload.planRequested === "bundle_pro"
        ? "all_access"
        : "semester_pro",
    amountPaid: String(payload.amountPaid || "299 INR").trim().slice(0, 40),
    paymentRef,
    notes: String(payload.notes || "").trim().slice(0, 500),
    status: "pending",
    reviewedBy: null,
    reviewNote: "",
    grantedDays: null,
    createdAt: now,
    reviewedAt: null
  };

  try {
    const ins = await col.insertOne(doc);
    return serializeProRequest({ ...doc, _id: ins.insertedId });
  } catch (err) {
    if (err?.code === 11000) {
      const dupErr = new Error(
        "This payment reference / UTR / coupon has already been submitted."
      );
      dupErr.status = 409;
      throw dupErr;
    }
    throw err;
  }
}

export async function listProRequests(status = "all") {
  const db = getDb();
  const filter = ["pending", "approved", "rejected"].includes(status) ? { status } : {};
  const docs = await db
    .collection(COL.proRequests)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();

  docs.sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (b.status === "pending" && a.status !== "pending") return 1;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });

  return docs.map(serializeProRequest);
}

function buildEntitlementPatch(targetApp, grantPro, days) {
  const app = normalizeTargetApp(targetApp, "systemv");
  const safeDays = Math.max(1, Math.min(Number(days || env.proDefaultDays || 150), 3650));
  const expiresAt = grantPro ? new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000) : null;

  if (app === "all_access") {
    return {
      "entitlements.allAccess": Boolean(grantPro),
      "entitlements.allAccessExpiresAt": expiresAt
    };
  }
  return {
    [`entitlements.${app}.pro`]: Boolean(grantPro),
    [`entitlements.${app}.expiresAt`]: expiresAt
  };
}

export async function applyUserEntitlement(uid, { targetApp = "systemv", grantPro = true, days = 150 }) {
  const db = getDb();
  const entPatch = buildEntitlementPatch(targetApp, grantPro, days);
  const updated = await db.collection(COL.users).findOneAndUpdate(
    { _id: uid },
    { $set: { ...entPatch, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  return serializeUser(updated);
}

function toObjectIdIfValid(id) {
  if (typeof id === "string" && ObjectId.isValid(id)) return new ObjectId(id);
  return id;
}

export async function approveProRequest(id, { targetApp, days, reviewNote, actorEmail }) {
  const db = getDb();
  const reqCol = db.collection(COL.proRequests);
  const usersCol = db.collection(COL.users);
  const queryId = toObjectIdIfValid(String(id));

  const reqDoc = await reqCol.findOne({ _id: queryId });
  if (!reqDoc) {
    const err = new Error("Pro request not found.");
    err.status = 404;
    throw err;
  }

  const effectiveApp = normalizeTargetApp(targetApp || reqDoc.targetApp || reqDoc.planRequested, "systemv");
  const safeDays = Math.max(1, Math.min(Number(days || env.proDefaultDays || 150), 3650));
  const now = new Date();

  const updatedReqDoc = await reqCol.findOneAndUpdate(
    { _id: reqDoc._id },
    {
      $set: {
        status: "approved",
        targetApp: effectiveApp,
        reviewedBy: actorEmail,
        reviewNote,
        grantedDays: safeDays,
        reviewedAt: now
      }
    },
    { returnDocument: "after" }
  );

  const entPatch = buildEntitlementPatch(effectiveApp, true, safeDays);
  let updatedUserDoc = await usersCol.findOneAndUpdate(
    { _id: reqDoc.uid },
    { $set: { ...entPatch, updatedAt: now } },
    { returnDocument: "after" }
  );

  if (!updatedUserDoc) {
    const fallbackEnt = defaultEntitlements(false);
    if (effectiveApp === "all_access") {
      fallbackEnt.allAccess = true;
      fallbackEnt.allAccessExpiresAt = entPatch["entitlements.allAccessExpiresAt"];
    } else {
      fallbackEnt[effectiveApp] = {
        pro: true,
        expiresAt: entPatch[`entitlements.${effectiveApp}.expiresAt`]
      };
    }
    const newUser = {
      _id: reqDoc.uid,
      email: String(reqDoc.email || "").toLowerCase(),
      displayName: reqDoc.fullName || "",
      username: "",
      avatarId: "glitch_fox",
      role: "user",
      entitlements: fallbackEnt,
      stats: { totalXp: 0, streakDays: 0, lastActiveAt: now },
      createdAt: now,
      updatedAt: now
    };
    await usersCol.insertOne(newUser);
    updatedUserDoc = newUser;
  }

  return {
    request: serializeProRequest(updatedReqDoc),
    user: serializeUser(updatedUserDoc)
  };
}

export async function rejectProRequest(id, { reviewNote, actorEmail }) {
  const db = getDb();
  const queryId = toObjectIdIfValid(String(id));
  const updated = await db.collection(COL.proRequests).findOneAndUpdate(
    { _id: queryId },
    {
      $set: {
        status: "rejected",
        reviewedBy: actorEmail,
        reviewNote,
        reviewedAt: new Date()
      }
    },
    { returnDocument: "after" }
  );
  if (!updated) {
    const err = new Error("Pro request not found.");
    err.status = 404;
    throw err;
  }
  return serializeProRequest(updated);
}

// ---- Admin User Management ----

export async function listUsers(searchQuery = "") {
  const db = getDb();
  const q = String(searchQuery || "").trim();
  const filter = q
    ? {
        $or: [
          { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
          { username: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
          { displayName: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
        ]
      }
    : {};

  const docs = await db
    .collection(COL.users)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
  return docs.map(serializeUser);
}

export async function adminUpdateUser(uid, { targetApp, grantPro, plan, role, days }) {
  const db = getDb();
  const usersCol = db.collection(COL.users);
  const existing = await usersCol.findOne({ _id: uid });
  if (!existing) return null;

  const setObj = { updatedAt: new Date() };
  if (role === "admin" || role === "user") {
    setObj.role = role;
  }

  if (targetApp !== undefined || grantPro !== undefined || plan !== undefined) {
    const effectiveApp = normalizeTargetApp(targetApp, "systemv");
    const shouldGrant =
      typeof grantPro === "boolean"
        ? grantPro
        : plan === "pro"
          ? true
          : plan === "free"
            ? false
            : null;
    if (shouldGrant !== null) {
      Object.assign(setObj, buildEntitlementPatch(effectiveApp, shouldGrant, days));
    }
  }

  const updated = await usersCol.findOneAndUpdate(
    { _id: uid },
    { $set: setObj },
    { returnDocument: "after" }
  );
  return serializeUser(updated);
}

// ---- AI Daily Quota (ai_usage with 90-day TTL) ----

export async function getAiQuota(user, app = "systemv") {
  const db = getDb();
  const date = todayUtc();
  const doc = await db.collection(COL.aiUsage).findOne({ uid: user.uid, date, app });
  const limit = user.isPro ? env.gemini.dailyLimitPro : env.gemini.dailyLimitFree;
  const used = Number(doc?.requestCount || 0);
  return { date, app, used, limit, remaining: Math.max(0, limit - used) };
}

export async function incrementAiUsage(uid, date, tokensEst = 0, app = "systemv") {
  const db = getDb();
  const now = new Date();
  await db.collection(COL.aiUsage).updateOne(
    { uid, date, app },
    {
      $inc: { requestCount: 1, tokensEst: Number(tokensEst || 0) },
      $set: { updatedAt: now },
      $setOnInsert: { uid, date, app, createdAt: now }
    },
    { upsert: true }
  );
}

// ---- Audit Logs & Dashboard KPIs ----

export async function logAudit({ actorUid, actorEmail, action, targetType, targetId = "", details = {} }) {
  try {
    const db = getDb();
    await db.collection(COL.auditLogs).insertOne({
      actorUid,
      actorEmail,
      action,
      targetType,
      targetId: String(targetId),
      details,
      createdAt: new Date()
    });
  } catch (err) {
    console.warn("[MongoDB] Audit log warning:", err.message);
  }
}

export async function listAuditLogs(limit = 100) {
  const db = getDb();
  const docs = await db
    .collection(COL.auditLogs)
    .find({})
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 300))
    .toArray();
  return docs.map((d) => ({
    id: d._id instanceof ObjectId ? d._id.toHexString() : String(d._id),
    actorUid: d.actorUid,
    actorEmail: d.actorEmail,
    action: d.action,
    targetType: d.targetType,
    targetId: d.targetId,
    details: d.details || {},
    createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : null
  }));
}

export async function getDashboardKpis() {
  const db = getDb();
  const [totalUsers, pendingRequests, allUsers, aiAgg] = await Promise.all([
    db.collection(COL.users).countDocuments({}),
    db.collection(COL.proRequests).countDocuments({ status: "pending" }),
    db.collection(COL.users).find({}, { projection: { role: 1, entitlements: 1 } }).toArray(),
    db
      .collection(COL.aiUsage)
      .aggregate([
        { $match: { date: todayUtc(), app: "systemv" } },
        {
          $group: {
            _id: null,
            aiRequestsToday: { $sum: "$requestCount" },
            aiTokensToday: { $sum: "$tokensEst" }
          }
        }
      ])
      .toArray()
  ]);

  let activeProUsers = 0;
  for (const u of allUsers) {
    if (hasActiveAppPro(u, "systemv")) activeProUsers += 1;
  }

  return {
    totalUsers,
    activeProUsers,
    pendingRequests,
    aiRequestsToday: Number(aiAgg[0]?.aiRequestsToday || 0),
    aiTokensToday: Number(aiAgg[0]?.aiTokensToday || 0)
  };
}

// ---- Billing Orders (idempotent) ----

export async function upsertOrder({
  gatewayOrderId,
  gateway = "razorpay",
  uid = "",
  email = "",
  targetApp = "systemv",
  amount = 0,
  currency = "INR",
  status = "created",
  days = 150,
  rawMeta = {}
}) {
  const db = getDb();
  const now = new Date();
  const doc = await db.collection(COL.orders).findOneAndUpdate(
    { gatewayOrderId: String(gatewayOrderId) },
    {
      $set: {
        status,
        updatedAt: now,
        ...(rawMeta && Object.keys(rawMeta).length ? { rawMeta } : {})
      },
      $setOnInsert: {
        gatewayOrderId: String(gatewayOrderId),
        gateway,
        uid,
        email: String(email || "").toLowerCase(),
        targetApp: normalizeTargetApp(targetApp, "systemv"),
        amount: Number(amount || 0),
        currency,
        days: Number(days || env.proDefaultDays || 150),
        createdAt: now
      }
    },
    { upsert: true, returnDocument: "after" }
  );
  return doc;
}
