import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { proRequestLimiter } from "../middleware/rateLimit.js";
import {
  getUserByUid,
  updateUserProfile,
  getUserProgress,
  recordUserProgress,
  listSandboxDrafts,
  saveSandboxDraft,
  getLatestProRequest,
  createProRequest,
  hasActiveAppPro
} from "../services/userStore.js";

const router = express.Router();
const ALLOWED_PROGRESS_TYPES = ["lesson", "mcq", "rtl_quest", "dv_quest", "quiz", "quest"];

// GET /api/v1/users/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const [user, progress, latestProRequest] = await Promise.all([
      getUserByUid(req.user.uid),
      getUserProgress(req.user.uid),
      getLatestProRequest(req.user.uid)
    ]);

    const u = user || req.user;
    const isPro = hasActiveAppPro(u, "systemv");
    res.json({
      user: {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName || "",
        username: u.username || "",
        avatarId: u.avatarId || "glitch_fox",
        role: u.role || "user",
        entitlements: u.entitlements,
        stats: u.stats,
        plan: isPro ? "pro" : "free",
        proExpiresAt: u.proExpiresAt || null,
        xp: u.stats?.totalXp ?? u.xp ?? 0,
        streakDays: u.stats?.streakDays ?? u.streakDays ?? 0,
        isAdmin: req.user.isAdmin,
        isPro: req.user.isPro
      },
      progress,
      latestProRequest
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load user profile from MongoDB.", detail: err.message });
  }
});

// PATCH /api/v1/users/me
router.patch("/me", requireAuth, async (req, res) => {
  try {
    const { username, displayName, avatarId } = req.body || {};
    const updated = await updateUserProfile(req.user.uid, { username, displayName, avatarId });
    res.json({ ok: true, user: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to update profile in MongoDB.", detail: err.message });
  }
});

// POST /api/v1/users/progress
router.post("/progress", requireAuth, async (req, res) => {
  const { itemType, itemId, status = "completed", score = null, xpGain = 0, metadata = {} } =
    req.body || {};
  if (!ALLOWED_PROGRESS_TYPES.includes(itemType) || !itemId) {
    return res.status(400).json({
      error: `itemType must be one of ${ALLOWED_PROGRESS_TYPES.join("|")} and itemId is required.`
    });
  }
  try {
    const result = await recordUserProgress(req.user.uid, {
      itemType,
      itemId,
      status,
      score,
      xpGain,
      metadata
    });
    res.json({
      ok: true,
      xp: result.xp,
      firstCompletion: result.firstCompletion,
      xpAwarded: result.xpAwarded
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to save progress to MongoDB.", detail: err.message });
  }
});

// GET /api/v1/users/drafts — Load signed-in user's .sv sandbox drafts from Atlas
router.get("/drafts", requireAuth, async (req, res) => {
  try {
    const drafts = await listSandboxDrafts(req.user.uid);
    res.json({ drafts });
  } catch (err) {
    res.status(500).json({ error: "Failed to load sandbox drafts from MongoDB.", detail: err.message });
  }
});

// PUT /api/v1/users/drafts — Save/upsert a signed-in user's .sv sandbox draft to Atlas
router.put("/drafts", requireAuth, async (req, res) => {
  const { filename, code } = req.body || {};
  if (!filename) {
    return res.status(400).json({ error: "filename is required." });
  }
  try {
    const saved = await saveSandboxDraft(req.user.uid, { filename, code });
    res.json({ ok: true, draft: saved });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/v1/users/pro-requests
router.post("/pro-requests", requireAuth, proRequestLimiter, async (req, res) => {
  const payload = req.body || {};
  if (!String(payload.paymentRef || "").trim()) {
    return res
      .status(400)
      .json({ error: "paymentRef (UPI UTR / Transaction ID / Coupon Code) is required." });
  }
  try {
    const created = await createProRequest(req.user.uid, req.user.email, payload);
    res.status(201).json({ ok: true, request: created });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, requestId: err.requestId });
  }
});

export default router;
