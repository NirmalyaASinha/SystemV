import express from "express";
import archiver from "archiver";
import { env } from "../config/env.js";
import { getFirebaseStatus, syncUserCustomClaims } from "../config/firebase.js";
import { getMongoStatus } from "../config/mongo.js";
import { requireAdmin } from "../middleware/auth.js";
import { contentStore } from "../services/contentStore.js";
import { callGeminiAdminDraft, getGeminiStatus } from "../services/geminiService.js";
import {
  getDashboardKpis,
  listProRequests,
  approveProRequest,
  rejectProRequest,
  listUsers,
  adminUpdateUser,
  buildCustomClaims,
  logAudit,
  listAuditLogs
} from "../services/userStore.js";

const router = express.Router();
router.use(requireAdmin);

// ---- 1. Dashboard Overview ----
router.get("/dashboard", async (_req, res) => {
  try {
    const kpis = await getDashboardKpis();
    res.json({
      kpis,
      content: contentStore.getSummaryStats(),
      integrations: {
        mongodb: getMongoStatus(),
        firebase: getFirebaseStatus(),
        gemini: getGeminiStatus()
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load dashboard from MongoDB.", detail: err.message });
  }
});

// ---- 2. Pro Upgrade Requests Queue ----
router.get("/pro-requests", async (req, res) => {
  try {
    const requests = await listProRequests(req.query.status || "all");
    res.json({ requests });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/pro-requests/:id/approve", async (req, res) => {
  const days = Math.max(1, Math.min(Number(req.body?.days || env.proDefaultDays), 3650));
  const targetApp = req.body?.targetApp || undefined;
  const reviewNote = String(req.body?.reviewNote || "Approved by admin").slice(0, 300);
  try {
    const result = await approveProRequest(req.params.id, {
      targetApp,
      days,
      reviewNote,
      actorEmail: req.user.email
    });
    const claimsSynced = await syncUserCustomClaims(
      result.user.uid,
      buildCustomClaims(result.user)
    );
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "approve_pro_request",
      targetType: "pro_request",
      targetId: req.params.id,
      details: {
        uid: result.request.uid,
        email: result.request.email,
        targetApp: result.request.targetApp,
        days,
        claimsSynced
      }
    });
    res.json({ ok: true, ...result, claimsSynced });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post("/pro-requests/:id/reject", async (req, res) => {
  const reviewNote = String(req.body?.reviewNote || "Could not verify payment reference.").slice(0, 300);
  try {
    const updated = await rejectProRequest(req.params.id, {
      reviewNote,
      actorEmail: req.user.email
    });
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "reject_pro_request",
      targetType: "pro_request",
      targetId: req.params.id,
      details: { uid: updated.uid, email: updated.email, reviewNote }
    });
    res.json({ ok: true, request: updated });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ---- 3. User Management ----
router.get("/users", async (req, res) => {
  try {
    const users = await listUsers(req.query.q || "");
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/users/:uid", async (req, res) => {
  try {
    const { targetApp, grantPro, plan, role, days } = req.body || {};
    const updated = await adminUpdateUser(req.params.uid, {
      targetApp,
      grantPro,
      plan,
      role,
      days
    });
    if (!updated) return res.status(404).json({ error: "User not found." });
    const claimsSynced = await syncUserCustomClaims(updated.uid, buildCustomClaims(updated));
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "update_user_entitlements",
      targetType: "user",
      targetId: req.params.uid,
      details: {
        targetApp: targetApp || "systemv",
        grantPro,
        days,
        role: updated.role,
        entitlements: updated.entitlements,
        claimsSynced
      }
    });
    res.json({ ok: true, user: updated, claimsSynced });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---- 4. Content CMS: Modules & Lessons ----
router.get("/content/modules", (_req, res) => res.json(contentStore.getModulesIndex()));

router.get("/content/modules/:moduleId", (req, res) => {
  const found = contentStore.getModuleById(req.params.moduleId);
  if (!found) return res.status(404).json({ error: "Module not found." });
  res.json(found.module);
});

router.put("/content/modules/:moduleId", async (req, res) => {
  try {
    const mod = { ...req.body, id: req.params.moduleId };
    const saved = contentStore.saveModule(mod);
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "save_module",
      targetType: "module",
      targetId: mod.id,
      details: { title: mod.title, lessons: (mod.lessons || []).length }
    });
    res.json({ ok: true, ...saved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/content/modules", async (req, res) => {
  try {
    const mod = req.body;
    if (!mod?.id || !mod?.title) return res.status(400).json({ error: "id and title are required." });
    const saved = contentStore.saveModule({ lessons: [], paired_labs: [], ...mod });
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "create_module",
      targetType: "module",
      targetId: mod.id,
      details: { title: mod.title }
    });
    res.status(201).json({ ok: true, ...saved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/content/modules/:moduleId/lessons", async (req, res) => {
  const found = contentStore.getModuleById(req.params.moduleId);
  if (!found) return res.status(404).json({ error: "Module not found." });
  const lesson = req.body;
  if (!lesson?.id || !lesson?.title) return res.status(400).json({ error: "Lesson id and title are required." });
  const mod = found.module;
  const idx = (mod.lessons || []).findIndex((l) => l.id === lesson.id);
  if (idx >= 0) mod.lessons[idx] = lesson;
  else mod.lessons.push(lesson);
  const saved = contentStore.saveModule(mod);
  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: idx >= 0 ? "update_lesson" : "add_lesson",
    targetType: "lesson",
    targetId: lesson.id,
    details: { moduleId: mod.id, title: lesson.title }
  });
  res.json({ ok: true, lesson, lessonCount: saved.module.lessons.length });
});

router.delete("/content/modules/:moduleId/lessons/:lessonId", async (req, res) => {
  const found = contentStore.getModuleById(req.params.moduleId);
  if (!found) return res.status(404).json({ error: "Module not found." });
  const mod = found.module;
  const before = mod.lessons.length;
  mod.lessons = mod.lessons.filter((l) => l.id !== req.params.lessonId);
  if (mod.lessons.length === before) return res.status(404).json({ error: "Lesson not found." });
  contentStore.saveModule(mod);
  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: "delete_lesson",
    targetType: "lesson",
    targetId: req.params.lessonId,
    details: { moduleId: mod.id }
  });
  res.json({ ok: true, remaining: mod.lessons.length });
});

// ---- 5. Content CMS: MCQs ----
router.get("/content/quizzes", (_req, res) => res.json(contentStore.getQuizzesBank()));

router.post("/content/quizzes", async (req, res) => {
  const q = req.body;
  if (!q?.id || !q?.question || !Array.isArray(q?.options) || q.options.length !== 4) {
    return res.status(400).json({ error: "MCQ requires id, question, and exactly 4 options." });
  }
  const bank = contentStore.getQuizzesBank();
  const idx = bank.questions.findIndex((item) => item.id === q.id);
  if (idx >= 0) bank.questions[idx] = q;
  else bank.questions.push(q);
  contentStore.saveQuizzesBank(bank);
  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: idx >= 0 ? "update_mcq" : "add_mcq",
    targetType: "mcq",
    targetId: q.id,
    details: { moduleId: q.module_id }
  });
  res.json({ ok: true, total: bank.questions.length, question: q });
});

router.delete("/content/quizzes/:id", async (req, res) => {
  const bank = contentStore.getQuizzesBank();
  const before = bank.questions.length;
  bank.questions = bank.questions.filter((q) => q.id !== req.params.id);
  if (bank.questions.length === before) return res.status(404).json({ error: "MCQ not found." });
  contentStore.saveQuizzesBank(bank);
  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: "delete_mcq",
    targetType: "mcq",
    targetId: req.params.id
  });
  res.json({ ok: true, total: bank.questions.length });
});

// ---- 6. Content CMS: Arena Quests & .sv Lab Files ----
router.get("/content/arena", (_req, res) => res.json(contentStore.getArenaQuests()));

router.post("/content/arena/:track", async (req, res) => {
  const trackKey = req.params.track === "dv" ? "dv_bug_hunt_quests" : "rtl_quests";
  const quest = req.body;
  if (!quest?.id || !quest?.title) return res.status(400).json({ error: "Quest requires id and title." });
  const arena = contentStore.getArenaQuests();
  const list = arena[trackKey] || [];
  const idx = list.findIndex((item) => item.id === quest.id);
  if (idx >= 0) list[idx] = quest;
  else list.push(quest);
  arena[trackKey] = list;
  contentStore.saveArenaQuests(arena);
  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: idx >= 0 ? "update_quest" : "add_quest",
    targetType: "quest",
    targetId: quest.id,
    details: { track: trackKey }
  });
  res.json({ ok: true, quest });
});

router.get("/content/labs", (_req, res) => res.json(contentStore.listLabFiles()));

router.get("/content/labs/:kind/:filename", (req, res) => {
  try {
    const code = contentStore.getLabFile(req.params.kind, req.params.filename);
    if (code === null) return res.status(404).json({ error: "Lab file not found." });
    res.json({ kind: req.params.kind, filename: req.params.filename, code });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put("/content/labs/:kind/:filename", async (req, res) => {
  try {
    contentStore.saveLabFile(req.params.kind, req.params.filename, String(req.body?.code ?? ""));
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "save_lab_file",
      targetType: "lab",
      targetId: `${req.params.kind}/${req.params.filename}`
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---- 7. Study Guides & AI KB ----
router.get("/content/study-guides", (_req, res) => res.json(contentStore.getCheatsheets()));

router.put("/content/study-guides/:file", async (req, res) => {
  try {
    const { title, markdown } = req.body || {};
    const saved = contentStore.saveCheatsheet(req.params.file, title || req.params.file, String(markdown || ""));
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "save_study_guide",
      targetType: "study_guide",
      targetId: req.params.file
    });
    res.json({ ok: true, sheet: saved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/content/ai-kb", (_req, res) => res.json(contentStore.getAiTutorKb()));

router.put("/content/ai-kb", async (req, res) => {
  try {
    const saved = contentStore.saveAiTutorKb(req.body);
    await logAudit({
      actorUid: req.user.uid,
      actorEmail: req.user.email,
      action: "save_ai_kb",
      targetType: "ai_kb",
      targetId: "ai_tutor_kb.json"
    });
    res.json({ ok: true, kb: saved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---- 8. Gemini Draft Generator ----
router.post("/ai/generate-draft", async (req, res) => {
  const { kind = "mcq", topic, moduleId = "m01", difficulty = "Intermediate" } = req.body || {};
  if (!topic || !String(topic).trim()) return res.status(400).json({ error: "topic is required." });
  try {
    const draft = await callGeminiAdminDraft({ kind, topic: String(topic), moduleId, difficulty });
    res.json({ ok: true, kind, draft });
  } catch (err) {
    res.status(502).json({ error: "Gemini draft generation failed.", detail: err.message });
  }
});

// ---- 9. Audit Logs & Backup ZIP ----
router.get("/audit-logs", async (req, res) => {
  try {
    const logs = await listAuditLogs(Number(req.query.limit || 100));
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/backup/content.zip", async (req, res) => {
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="SystemV_content_backup_${new Date().toISOString().slice(0, 10)}.zip"`);
  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.on("error", (err) => res.status(500).end(err.message));
  archive.pipe(res);
  archive.directory(contentStore.dataDir, "data");
  archive.directory(contentStore.labsDir, "labs");
  archive.directory(contentStore.guidesDir, "study_guides");
  archive.finalize();

  await logAudit({
    actorUid: req.user.uid,
    actorEmail: req.user.email,
    action: "download_content_backup",
    targetType: "backup",
    targetId: "content.zip"
  });
});

export default router;
