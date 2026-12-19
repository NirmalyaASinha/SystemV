import express from "express";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { aiBurstLimiter } from "../middleware/rateLimit.js";
import { getAiQuota, incrementAiUsage } from "../services/userStore.js";
import { callGeminiTutor, getGeminiStatus } from "../services/geminiService.js";

const router = express.Router();

// GET /api/v1/ai/quota
router.get("/quota", requireAuth, async (req, res) => {
  try {
    const quota = await getAiQuota(req.user);
    res.json({
      ...quota,
      geminiConfigured: getGeminiStatus().configured,
      model: env.gemini.model
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to read AI quota.", detail: err.message });
  }
});

// POST /api/v1/ai/chat
router.post("/chat", requireAuth, aiBurstLimiter, async (req, res) => {
  const { message, history = [], pageContext = {} } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message is required." });
  }

  try {
    const quota = await getAiQuota(req.user);
    if (quota.remaining <= 0 && !req.user.isAdmin) {
      return res.status(429).json({
        error: `Daily SystemV AI limit reached (${quota.limit}/day on ${req.user.isPro ? "Pro" : "Free"} plan).`,
        quota
      });
    }

    const result = await callGeminiTutor({ message: String(message), history, pageContext });
    await incrementAiUsage(req.user.uid, quota.date, result.tokensEst || 0);
    const updatedQuota = await getAiQuota(req.user);

    res.json({
      reply: result.reply,
      model: result.model,
      quota: updatedQuota
    });
  } catch (err) {
    res.status(502).json({ error: "SystemV AI request failed.", detail: err.message });
  }
});

export default router;
