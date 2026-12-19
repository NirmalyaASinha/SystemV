import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";

const SAFE_NAME_RE = /^[a-zA-Z0-9._-]+$/;

class ContentStore {
  constructor(rootDir) {
    this.rootDir = rootDir;
    this.dataDir = path.join(rootDir, "data");
    this.modulesDir = path.join(this.dataDir, "modules");
    this.labsDir = path.join(rootDir, "labs");
    this.guidesDir = path.join(rootDir, "study_guides");
    this.backupsDir = path.join(rootDir, ".backups");
    this.cache = new Map();
  }

  ensureSafeName(name, label = "filename") {
    if (!name || !SAFE_NAME_RE.test(name) || name.includes("..")) {
      throw new Error(`Invalid ${label}: ${name}`);
    }
    return name;
  }

  ensureInside(baseDir, targetPath) {
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(targetPath);
    if (!resolvedTarget.startsWith(resolvedBase + path.sep) && resolvedTarget !== resolvedBase) {
      throw new Error("Path traversal blocked.");
    }
    return resolvedTarget;
  }

  readJson(relPath) {
    const fullPath = this.ensureInside(this.rootDir, path.join(this.rootDir, relPath));
    if (this.cache.has(fullPath)) {
      return structuredClone(this.cache.get(fullPath));
    }
    if (!fs.existsSync(fullPath)) {
      return null;
    }
    const parsed = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
    this.cache.set(fullPath, parsed);
    return structuredClone(parsed);
  }

  writeJsonAtomic(relPath, data) {
    const fullPath = this.ensureInside(this.rootDir, path.join(this.rootDir, relPath));
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    this._backupIfExists(fullPath);

    const tmpPath = `${fullPath}.tmp.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + "\n", "utf-8");
    fs.renameSync(tmpPath, fullPath);
    this.cache.set(fullPath, structuredClone(data));
    return data;
  }

  readText(relPath) {
    const fullPath = this.ensureInside(this.rootDir, path.join(this.rootDir, relPath));
    if (!fs.existsSync(fullPath)) return null;
    return fs.readFileSync(fullPath, "utf-8");
  }

  writeTextAtomic(relPath, text) {
    const fullPath = this.ensureInside(this.rootDir, path.join(this.rootDir, relPath));
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    this._backupIfExists(fullPath);
    const tmpPath = `${fullPath}.tmp.${Date.now()}`;
    fs.writeFileSync(tmpPath, text, "utf-8");
    fs.renameSync(tmpPath, fullPath);
    return text;
  }

  _backupIfExists(fullPath) {
    if (!fs.existsSync(fullPath)) return;
    fs.mkdirSync(this.backupsDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const safeRel = path.relative(this.rootDir, fullPath).replace(/[\\/]/g, "__");
    fs.copyFileSync(fullPath, path.join(this.backupsDir, `${stamp}_${safeRel}`));
  }

  clearCache() {
    this.cache.clear();
  }

  // ---- Domain Helpers ----

  getModulesIndex() {
    return this.readJson("data/modules_index.json") || { version: "1.0", total_modules: 0, total_lessons: 0, modules: [] };
  }

  getModuleById(moduleId) {
    const idx = this.getModulesIndex();
    const meta = (idx.modules || []).find((m) => m.id === moduleId);
    if (!meta) return null;
    const mod = this.readJson(meta.data_file);
    return mod ? { meta, module: mod } : null;
  }

  saveModule(moduleObj) {
    if (!moduleObj || !moduleObj.id) throw new Error("Module object must include an id.");
    const idx = this.getModulesIndex();
    let meta = (idx.modules || []).find((m) => m.id === moduleObj.id);
    const slug = (moduleObj.slug || moduleObj.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    const dataFile = meta ? meta.data_file : `data/modules/${slug}.json`;

    this.writeJsonAtomic(dataFile, moduleObj);

    const newMeta = {
      id: moduleObj.id,
      num: moduleObj.num || (idx.modules.length + 1),
      title: moduleObj.title,
      track: moduleObj.track || "RTL",
      tier: moduleObj.tier || "pro",
      exec_tag: moduleObj.exec_tag || "verilator",
      est_hours: Number(moduleObj.est_hours || 3),
      overview: moduleObj.overview || "",
      lesson_count: Array.isArray(moduleObj.lessons) ? moduleObj.lessons.length : 0,
      paired_labs: moduleObj.paired_labs || [],
      data_file: dataFile
    };

    if (meta) {
      idx.modules = idx.modules.map((m) => (m.id === moduleObj.id ? newMeta : m));
    } else {
      idx.modules.push(newMeta);
    }

    idx.total_modules = idx.modules.length;
    idx.total_lessons = idx.modules.reduce((acc, m) => acc + (m.lesson_count || 0), 0);
    this.writeJsonAtomic("data/modules_index.json", idx);
    return { meta: newMeta, module: moduleObj };
  }

  getQuizzesBank() {
    return this.readJson("data/quizzes_bank.json") || { version: "1.0", total_questions: 0, questions: [] };
  }

  saveQuizzesBank(bank) {
    bank.total_questions = Array.isArray(bank.questions) ? bank.questions.length : 0;
    return this.writeJsonAtomic("data/quizzes_bank.json", bank);
  }

  getArenaQuests() {
    return this.readJson("data/arena_quests.json") || { version: "1.0", rtl_quests: [], dv_bug_hunt_quests: [] };
  }

  saveArenaQuests(arenaData) {
    return this.writeJsonAtomic("data/arena_quests.json", arenaData);
  }

  getWaveforms() {
    return this.readJson("data/waveforms.json") || { version: "1.0", presets: {} };
  }

  getAiTutorKb() {
    return this.readJson("data/ai_tutor_kb.json") || { version: "1.0", slang_diagnostics: {}, interview_quick_drills: [] };
  }

  saveAiTutorKb(kb) {
    return this.writeJsonAtomic("data/ai_tutor_kb.json", kb);
  }

  getCheatsheets() {
    return this.readJson("data/cheatsheets.json") || { count: 0, sheets: [] };
  }

  saveCheatsheet(file, title, markdown) {
    this.ensureSafeName(file, "study guide file");
    if (!file.endsWith(".md")) throw new Error("Study guide file must end with .md");
    this.writeTextAtomic(`study_guides/${file}`, markdown);

    const cs = this.getCheatsheets();
    const existing = cs.sheets.find((s) => s.file === file);
    if (existing) {
      existing.title = title;
      existing.markdown = markdown;
    } else {
      cs.sheets.push({ file, title, markdown });
    }
    cs.count = cs.sheets.length;
    this.writeJsonAtomic("data/cheatsheets.json", cs);
    return { file, title, markdown };
  }

  listLabFiles() {
    const listDir = (sub) => {
      const dir = path.join(this.labsDir, sub);
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir).filter((f) => f.endsWith(".sv")).sort();
    };
    return {
      starter: listDir("starter"),
      solutions: listDir("solutions")
    };
  }

  getLabFile(kind, filename) {
    if (kind !== "starter" && kind !== "solutions") throw new Error("Invalid lab kind.");
    this.ensureSafeName(filename, "lab file");
    return this.readText(`labs/${kind}/${filename}`);
  }

  saveLabFile(kind, filename, code) {
    if (kind !== "starter" && kind !== "solutions") throw new Error("Invalid lab kind.");
    this.ensureSafeName(filename, "lab file");
    if (!filename.endsWith(".sv")) throw new Error("Lab file must end with .sv");
    return this.writeTextAtomic(`labs/${kind}/${filename}`, code);
  }

  getSummaryStats() {
    const idx = this.getModulesIndex();
    const quizzes = this.getQuizzesBank();
    const arena = this.getArenaQuests();
    const labs = this.listLabFiles();
    const sheets = this.getCheatsheets();
    const wf = this.getWaveforms();
    return {
      contentDirExists: fs.existsSync(this.dataDir),
      modules: idx.total_modules || idx.modules.length,
      lessons: idx.total_lessons || 0,
      mcqs: quizzes.total_questions || (quizzes.questions || []).length,
      rtlQuests: (arena.rtl_quests || []).length,
      dvBugHuntQuests: (arena.dv_bug_hunt_quests || []).length,
      starterLabs: labs.starter.length,
      solutionLabs: labs.solutions.length,
      studyGuides: sheets.count || (sheets.sheets || []).length,
      waveforms: Object.keys(wf.presets || {}).length
    };
  }
}

export const contentStore = new ContentStore(env.contentDir);
