import express from "express";
import { optionalAuth } from "../middleware/auth.js";
import { contentStore } from "../services/contentStore.js";

const router = express.Router();

// GET /api/v1/content/modules — Full index with lock status per user tier
router.get("/modules", optionalAuth, (req, res) => {
  const idx = contentStore.getModulesIndex();
  const isPro = Boolean(req.user?.isPro);
  const modules = (idx.modules || []).map((m) => ({
    ...m,
    locked: m.tier !== "free" && !isPro
  }));
  res.json({
    version: idx.version,
    total_modules: modules.length,
    total_lessons: idx.total_lessons,
    user_plan: isPro ? "pro" : "free",
    modules
  });
});

// GET /api/v1/content/modules/:moduleId — Server-side Pro gating (no Pro content leak)
router.get("/modules/:moduleId", optionalAuth, (req, res) => {
  const found = contentStore.getModuleById(req.params.moduleId);
  if (!found) {
    return res.status(404).json({ error: "Module not found." });
  }

  const { meta, module } = found;
  const isPro = Boolean(req.user?.isPro);
  const locked = meta.tier !== "free" && !isPro;

  if (locked) {
    return res.json({
      id: module.id,
      num: module.num,
      title: module.title,
      track: module.track,
      tier: module.tier,
      est_hours: module.est_hours,
      overview: module.overview,
      locked: true,
      upgrade_required: true,
      lessons: (module.lessons || []).map((l) => ({
        id: l.id,
        title: l.title,
        topic_focus: l.topic_focus,
        ieee_ref: l.ieee_ref,
        locked: true
      }))
    });
  }

  res.json({ ...module, locked: false });
});

// GET /api/v1/content/quizzes?module_id=m01&difficulty=Applied&limit=25
router.get("/quizzes", optionalAuth, (req, res) => {
  const bank = contentStore.getQuizzesBank();
  const isPro = Boolean(req.user?.isPro);
  const { module_id, difficulty, tag } = req.query;
  const limit = Math.min(Number(req.query.limit || 240), 240);

  const freeModuleIds = new Set(
    (contentStore.getModulesIndex().modules || [])
      .filter((m) => m.tier === "free")
      .map((m) => m.id)
  );

  let items = bank.questions || [];
  if (!isPro) {
    items = items.filter((q) => freeModuleIds.has(q.module_id));
  }
  if (module_id) items = items.filter((q) => q.module_id === module_id);
  if (difficulty) items = items.filter((q) => (q.difficulty || "").toLowerCase() === String(difficulty).toLowerCase());
  if (tag) items = items.filter((q) => (q.tag || "").toLowerCase() === String(tag).toLowerCase());

  res.json({
    total: items.length,
    user_plan: isPro ? "pro" : "free",
    questions: items.slice(0, limit)
  });
});

// GET /api/v1/content/arena — RTL Design Quests + DV & Bug Hunt Quests
router.get("/arena", optionalAuth, (req, res) => {
  const arena = contentStore.getArenaQuests();
  const isPro = Boolean(req.user?.isPro);
  const freeModuleIds = new Set(
    (contentStore.getModulesIndex().modules || [])
      .filter((m) => m.tier === "free")
      .map((m) => m.id)
  );

  const mapQuest = (q) => {
    const locked = !isPro && !freeModuleIds.has(q.module_id);
    if (locked) {
      return {
        id: q.id,
        title: q.title,
        module_id: q.module_id,
        difficulty: q.difficulty,
        xp: q.xp,
        locked: true
      };
    }
    return { ...q, locked: false };
  };

  res.json({
    version: arena.version,
    user_plan: isPro ? "pro" : "free",
    rtl_quests: (arena.rtl_quests || []).map(mapQuest),
    dv_bug_hunt_quests: (arena.dv_bug_hunt_quests || []).map(mapQuest)
  });
});

// GET /api/v1/content/labs — List available .sv files
router.get("/labs", optionalAuth, (req, res) => {
  const files = contentStore.listLabFiles();
  res.json({
    starter: files.starter,
    solutions: req.user?.isPro ? files.solutions : files.solutions.slice(0, 3),
    user_plan: req.user?.isPro ? "pro" : "free"
  });
});

// GET /api/v1/content/labs/:kind/:filename — Fetch .sv file content
router.get("/labs/:kind/:filename", optionalAuth, (req, res) => {
  const { kind, filename } = req.params;
  if (kind === "solutions" && !req.user?.isPro) {
    // Allow first 2 free-module solutions, gate rest
    if (!filename.startsWith("lab01_") && !filename.startsWith("lab02_")) {
      return res.status(403).json({ error: "Pro membership required to view this golden solution." });
    }
  }
  try {
    const code = contentStore.getLabFile(kind, filename);
    if (code === null) return res.status(404).json({ error: "Lab file not found." });
    res.json({ kind, filename, code });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/v1/content/study-guides
router.get("/study-guides", optionalAuth, (req, res) => {
  const cs = contentStore.getCheatsheets();
  const isPro = Boolean(req.user?.isPro);
  const sheets = (cs.sheets || []).map((s, idx) => {
    const locked = !isPro && idx > 2; // First 3 study guides free (Event Scheduler + M01 + M02)
    return locked
      ? { file: s.file, title: s.title, locked: true }
      : { ...s, locked: false };
  });
  res.json({ count: sheets.length, user_plan: isPro ? "pro" : "free", sheets });
});

// GET /api/v1/content/waveforms
router.get("/waveforms", (_req, res) => {
  res.json(contentStore.getWaveforms());
});

export default router;
