import { env } from "../config/env.js";
import { contentStore } from "./contentStore.js";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export function getGeminiStatus() {
  return {
    configured: Boolean(env.gemini.apiKey),
    model: env.gemini.model,
    dailyLimitFree: env.gemini.dailyLimitFree,
    dailyLimitPro: env.gemini.dailyLimitPro
  };
}

function buildTutorSystemInstruction(pageContext = {}) {
  const kb = contentStore.getAiTutorKb();
  const diagSnippets = Object.entries(kb.slang_diagnostics || {})
    .slice(0, 10)
    .map(([k, v]) => `- ${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join("\n");

  return [
    "You are SystemV AI, an expert IEEE 1800-2017/2023 SystemVerilog RTL & Design Verification (DV) tutor inside sv.learnvlsi.in.",
    "Teaching style: Concise, Socratic, technically accurate, and grounded in synthesizable RTL vs verification semantics.",
    "Rules:",
    "1. Use IEEE 1800 terminology accurately (always_comb, always_ff, 4-state logic vs 2-state bit, non-blocking <= vs blocking =, SVA |-> / |=>, clocking blocks, virtual interfaces, covergroups).",
    "2. When the student is in an Arena Quest or Lab, guide them with targeted hints and explain root causes first rather than dumping the full golden solution immediately unless they explicitly ask for a worked example.",
    "3. Reference the user's current page, active lesson/quest, compiler diagnostics, and visible .sv code when provided.",
    "4. Keep responses crisp, structured, and easy to read in a narrow right-side drawer.",
    "",
    "Known Slang / SystemVerilog Diagnostic Rules:",
    diagSnippets || "(none loaded)",
    "",
    "Current User Workspace Context:",
    JSON.stringify(
      {
        tab: pageContext.tab || "unknown",
        moduleId: pageContext.moduleId || null,
        lessonId: pageContext.lessonId || null,
        questId: pageContext.questId || null,
        activeFile: pageContext.activeFile || null,
        diagnostics: pageContext.diagnostics || null
      },
      null,
      2
    )
  ].join("\n");
}

export async function callGeminiTutor({ message, history = [], pageContext = {} }) {
  if (!env.gemini.apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const systemText = buildTutorSystemInstruction(pageContext);
  const codeBlock = pageContext.code
    ? `\n\n[Current Editor Code (${pageContext.activeFile || "editor.sv"})]:\n\`\`\`systemverilog\n${String(pageContext.code).slice(0, 6000)}\n\`\`\``
    : "";

  const contents = [];
  for (const turn of (history || []).slice(-8)) {
    contents.push({
      role: turn.role === "assistant" || turn.role === "model" ? "model" : "user",
      parts: [{ text: String(turn.text || "").slice(0, 4000) }]
    });
  }
  contents.push({
    role: "user",
    parts: [{ text: `${String(message).slice(0, 4000)}${codeBlock}` }]
  });

  const url = `${GEMINI_BASE}/${encodeURIComponent(env.gemini.model)}:generateContent?key=${encodeURIComponent(env.gemini.apiKey)}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 1200
      }
    })
  });

  const payload = await resp.json();
  if (!resp.ok) {
    const errMsg = payload?.error?.message || `Gemini API returned HTTP ${resp.status}`;
    throw new Error(errMsg);
  }

  const reply =
    payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ||
    "I could not generate a response for that query. Please try rephrasing.";

  const tokensEst =
    (payload?.usageMetadata?.totalTokenCount) ||
    Math.ceil((message.length + reply.length) / 4);

  return { reply, model: env.gemini.model, tokensEst };
}

export async function callGeminiAdminDraft({ kind, topic, moduleId, difficulty = "Intermediate" }) {
  if (!env.gemini.apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const schemas = {
    lesson: `Return a valid JSON object matching SystemV lesson schema:
{
  "id": "mXX_lYY",
  "title": "Lesson title",
  "topic_focus": "Short focus subtitle",
  "ieee_ref": "IEEE 1800-2017 §...",
  "verilog_vs_sv": "Concise comparison of Verilog-2001 vs SystemVerilog",
  "deep_theory": ["Paragraph 1...", "Paragraph 2..."],
  "worked_example": { "title": "...", "code": "module ... endmodule", "trace_notes": "..." },
  "pitfalls": [{ "bad": "...", "fix": "...", "why": "..." }],
  "interview_drills": [{ "q": "...", "a": "..." }],
  "practice_exercise": "...",
  "inline_checks": [{ "id": "chk_1", "question": "...", "options": ["A","B","C","D"], "answer_index": 1, "explanation": "..." }]
}`,
    mcq: `Return a valid JSON object matching SystemV MCQ schema:
{
  "id": "q_custom_001",
  "module_id": "${moduleId || "m01"}",
  "lesson_id": "",
  "difficulty": "${difficulty}",
  "tag": "Applied",
  "question": "...",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "answer_index": 2,
  "explanation": "..."
}`,
    quest: `Return a valid JSON object matching SystemV Arena Quest schema:
{
  "id": "rtl_custom_01",
  "title": "...",
  "module_id": "${moduleId || "m01"}",
  "difficulty": "${difficulty}",
  "xp": 150,
  "lab_file": "lab_custom.sv",
  "starter_path": "labs/starter/lab_custom.sv",
  "solution_path": "labs/solutions/lab_custom.sv",
  "objective": "...",
  "hints": ["Hint 1", "Hint 2"]
}`
  };

  const schemaPrompt = schemas[kind] || schemas.mcq;
  const prompt = `Generate high-rigor IEEE 1800 SystemVerilog course content for module "${moduleId || "m01"}" on topic: "${topic}". Difficulty: ${difficulty}.
${schemaPrompt}`;

  const url = `${GEMINI_BASE}/${encodeURIComponent(env.gemini.model)}:generateContent?key=${encodeURIComponent(env.gemini.apiKey)}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 2500,
        responseMimeType: "application/json"
      }
    })
  });

  const payload = await resp.json();
  if (!resp.ok) {
    throw new Error(payload?.error?.message || `Gemini API HTTP ${resp.status}`);
  }
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(rawText);
}
