import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";

const state = {
  token: null,
  userEmail: "",
  authMode: null,
  firebaseAuth: null,
  modules: [],
  currentModuleId: null,
  quizzes: [],
  arenaData: { rtl_quests: [], dv_bug_hunt_quests: [] },
  labsData: { starter: [], solutions: [] },
  currentArenaSelection: null,
  guides: [],
  editingAiKb: false
};

const $ = (id) => document.getElementById(id);

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add("hidden"), 3200);
}

function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  const label = next === "dark" ? "Light" : "Dark";
  $("theme-toggle").textContent = label;
  $("auth-theme-btn").textContent = label;
  localStorage.setItem("systemv_admin_theme", next);
}

async function api(path, { method = "GET", body = null } = {}) {
  let token = state.token;
  if (state.authMode === "firebase" && state.firebaseAuth?.currentUser) {
    token = await state.firebaseAuth.currentUser.getIdToken();
  }
  const resp = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || data.detail || `HTTP ${resp.status}`);
  return data;
}

// ---- Boot & Auth ----
async function init() {
  const savedTheme = localStorage.getItem("systemv_admin_theme");
  if (savedTheme === "light") toggleTheme();

  $("theme-toggle").addEventListener("click", toggleTheme);
  $("auth-theme-btn").addEventListener("click", toggleTheme);

  const cfg = await fetch("/api/v1/public-config").then((r) => r.json()).catch(() => ({}));

  if (cfg.devBypassEnabled) {
    $("dev-token-box").classList.remove("hidden");
  }

  if (cfg.firebase?.apiKey && cfg.firebase?.projectId) {
    const app = initializeApp(cfg.firebase);
    const auth = getAuth(app);
    state.firebaseAuth = auth;

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        state.authMode = "firebase";
        state.token = await user.getIdToken();
        state.userEmail = user.email || "";
        await verifyAndEnterAdmin();
      }
    });

    $("btn-google-login").addEventListener("click", async () => {
      $("auth-error").textContent = "";
      try {
        await signInWithPopup(auth, new GoogleAuthProvider());
      } catch (err) {
        $("auth-error").textContent = err.message;
      }
    });

    $("btn-email-login").addEventListener("click", async () => {
      $("auth-error").textContent = "";
      try {
        await signInWithEmailAndPassword(auth, $("login-email").value.trim(), $("login-password").value);
      } catch (err) {
        $("auth-error").textContent = err.message;
      }
    });
  } else {
    $("btn-google-login").disabled = true;
    $("btn-email-login").disabled = true;
    $("auth-error").textContent = "Firebase Web Config is not set in backend .env (FIREBASE_WEB_API_KEY / PROJECT_ID).";
  }

  $("btn-dev-login").addEventListener("click", async () => {
    $("auth-error").textContent = "";
    state.authMode = "dev";
    state.token = $("dev-token-input").value.trim();
    state.userEmail = "local-admin";
    await verifyAndEnterAdmin();
  });

  $("btn-logout").addEventListener("click", async () => {
    if (state.firebaseAuth) await signOut(state.firebaseAuth);
    state.token = null;
    $("app-shell").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
  });

  wireNavigation();
  wireActions();
}

async function verifyAndEnterAdmin() {
  try {
    await api("/api/v1/admin/dashboard");
    $("auth-screen").classList.add("hidden");
    $("app-shell").classList.remove("hidden");
    $("admin-email-label").textContent = state.userEmail || "Admin";
    await loadOverview();
  } catch (err) {
    $("auth-error").textContent = `Admin access denied: ${err.message}`;
  }
}

function wireNavigation() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
      $(`tab-${tab}`).classList.remove("hidden");

      if (tab === "overview") await loadOverview();
      if (tab === "pro-requests") await loadProRequests();
      if (tab === "users") await loadUsers();
      if (tab === "modules") await loadModules();
      if (tab === "quizzes") await loadQuizzes();
      if (tab === "arena") await loadArena();
      if (tab === "guides") await loadGuides();
      if (tab === "audit") await loadAudit();
    });
  });
}

// ---- 1. Overview ----
async function loadOverview() {
  const data = await api("/api/v1/admin/dashboard");
  const k = data.kpis;
  const c = data.content;

  const badge = $("nav-pending-badge");
  badge.textContent = k.pendingRequests;
  badge.classList.toggle("hidden", k.pendingRequests === 0);

  $("overview-kpis").innerHTML = [
    ["Total Users", k.totalUsers],
    ["Active Pro Users", k.activeProUsers],
    ["Pending Pro Requests", k.pendingRequests],
    ["Gemini AI Calls Today", k.aiRequestsToday]
  ].map(([l, v]) => `<div class="card"><div class="kpi-label">${l}</div><div class="kpi-val">${v}</div></div>`).join("");

  $("overview-content-stats").innerHTML = [
    ["Modules / Lessons", `${c.modules} / ${c.lessons}`],
    ["MCQ Quiz Bank", c.mcqs],
    ["Arena Quests (RTL + DV)", `${c.rtlQuests} + ${c.dvBugHuntQuests}`],
    [".sv Lab Files", `${c.starterLabs} starter · ${c.solutionLabs} sol`],
    ["Study Guides", c.studyGuides]
  ].map(([l, v]) => `<div class="card"><div class="kpi-label">${l}</div><div class="kpi-val" style="font-size:20px;">${v}</div></div>`).join("");

  const mg = data.integrations.mongodb || {};
  const fb = data.integrations.firebase || {};
  const gm = data.integrations.gemini || {};
  $("overview-integrations").innerHTML = `
    <span class="badge ${mg.connected ? "" : "danger"}">MongoDB Atlas (${escapeHtml(mg.dbName || "learnvlsi")}): ${mg.connected ? "Connected" : "Not Connected"}${mg.indexesReady ? " · Indexes OK" : ""}</span>
    <span class="badge ${fb.ready ? "" : "danger"}">Firebase Auth: ${fb.ready ? "Ready" : "Not Configured"}</span>
    <span class="badge ${gm.configured ? "" : "danger"}">Gemini API (${escapeHtml(gm.model || "gemini-2.5-flash")}): ${gm.configured ? "Ready" : "Missing Key"}</span>
  `;
}

// ---- 2. Pro Requests ----
async function loadProRequests() {
  const status = $("pro-filter").value;
  const { requests } = await api(`/api/v1/admin/pro-requests?status=${encodeURIComponent(status)}`);
  const tbody = $("pro-requests-tbody");
  if (!requests.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--muted);">No Pro requests found.</td></tr>`;
    return;
  }
  tbody.innerHTML = requests.map((r) => {
    const appVal = r.targetApp || (r.planRequested === "all_access" ? "all_access" : "systemv");
    return `
    <tr>
      <td>#${escapeHtml(String(r.id).slice(-6))}</td>
      <td><strong>${escapeHtml((r.fullName || r.full_name) || r.email)}</strong><br><span style="color:var(--muted);font-size:12px;">${escapeHtml(r.email)} · ${escapeHtml((r.collegeOrOrg || r.college_or_org) || "—")}</span></td>
      <td><span class="badge muted">${escapeHtml(appVal)}</span> ${escapeHtml((r.planRequested || r.plan_requested))}<br><span style="color:var(--muted);font-size:12px;">${escapeHtml((r.amountPaid || r.amount_paid))}</span></td>
      <td><code>${escapeHtml((r.paymentRef || r.payment_ref))}</code><br><span style="color:var(--muted);font-size:12px;">${escapeHtml(r.notes || "")}</span></td>
      <td><span class="badge ${r.status === "approved" ? "" : r.status === "rejected" ? "danger" : "warn"}">${r.status}</span></td>
      <td>
        ${r.status === "pending" ? `
          <div class="row" style="flex-wrap:wrap;gap:6px;">
            <select id="app-${r.id}" style="width:auto;padding:5px;" title="Target App">
              <option value="systemv" ${appVal === "systemv" ? "selected" : ""}>systemv</option>
              <option value="esim" ${appVal === "esim" ? "selected" : ""}>esim</option>
              <option value="vplay" ${appVal === "vplay" ? "selected" : ""}>vplay</option>
              <option value="all_access" ${appVal === "all_access" ? "selected" : ""}>all_access</option>
            </select>
            <input type="number" id="days-${r.id}" value="150" style="width:68px;padding:5px;" title="Pro duration in days" />
            <button class="btn sm primary" data-approve="${r.id}">Approve</button>
            <button class="btn sm danger" data-reject="${r.id}">Reject</button>
          </div>` : `<span style="font-size:12px;color:var(--muted);">${escapeHtml((r.reviewNote || r.review_note) || "")}</span>`}
      </td>
    </tr>
  `;
  }).join("");

  tbody.querySelectorAll("[data-approve]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.approve;
      const targetApp = $(`app-${id}`).value;
      const days = Number($(`days-${id}`).value || 150);
      const res = await api(`/api/v1/admin/pro-requests/${id}/approve`, {
        method: "POST",
        body: { targetApp, days }
      });
      toast(`Approved ${targetApp} (${days}d)${res.claimsSynced ? " · Claims synced" : ""}`);
      await loadProRequests();
      await loadOverview();
    });
  });

  tbody.querySelectorAll("[data-reject]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.reject;
      const reason = prompt("Reason for rejection:", "Payment reference could not be verified.");
      if (reason === null) return;
      await api(`/api/v1/admin/pro-requests/${id}/reject`, { method: "POST", body: { reviewNote: reason } });
      toast(`Rejected request #${id}`);
      await loadProRequests();
      await loadOverview();
    });
  });
}

// ---- 3. Users ----
async function loadUsers() {
  const q = $("user-search").value.trim();
  const { users } = await api(`/api/v1/admin/users?q=${encodeURIComponent(q)}`);
  const tbody = $("users-tbody");
  tbody.innerHTML = users.map((u) => {
    const ent = u.entitlements || {};
    const badges = [];
    if (ent.allAccess) badges.push(`<span class="badge">ALL</span>`);
    if (ent.systemv?.pro) badges.push(`<span class="badge">SV</span>`);
    if (ent.esim?.pro) badges.push(`<span class="badge">eSim</span>`);
    if (ent.vplay?.pro) badges.push(`<span class="badge">Vplay</span>`);
    const badgeHtml = badges.length ? badges.join(" ") : `<span class="badge muted">FREE</span>`;
    const exp = ent.allAccessExpiresAt || ent.systemv?.expiresAt || u.proExpiresAt || "";
    const xpVal = u.stats?.totalXp ?? u.xp ?? 0;
    return `
    <tr>
      <td><strong>${escapeHtml(u.username || (u.displayName || u.display_name) || "—")}</strong><br><span style="font-size:12px;color:var(--muted);">${escapeHtml(u.email)}</span></td>
      <td><span class="badge ${u.role === "admin" ? "" : "muted"}">${escapeHtml(u.role)}</span></td>
      <td><div class="row" style="gap:4px;flex-wrap:wrap;">${badgeHtml}</div></td>
      <td style="font-size:12px;color:var(--muted);">${exp ? String(exp).slice(0, 10) : "—"}</td>
      <td>${xpVal}</td>
      <td>
        <div class="row" style="flex-wrap:wrap;gap:6px;">
          <select id="user-app-${u.uid}" style="width:auto;padding:5px;" title="Target App">
            <option value="systemv">systemv</option>
            <option value="esim">esim</option>
            <option value="vplay">vplay</option>
            <option value="all_access">all_access</option>
          </select>
          <input type="number" id="user-days-${u.uid}" value="150" style="width:64px;padding:5px;" title="Duration (days)" />
          <button class="btn sm primary" data-grant-pro="${u.uid}">Grant Pro</button>
          <button class="btn sm" data-revoke-pro="${u.uid}">Revoke</button>
          <button class="btn sm" data-toggle-admin="${u.uid}" data-cur-role="${u.role}">${u.role === "admin" ? "Revoke Admin" : "Make Admin"}</button>
        </div>
      </td>
    </tr>
  `;
  }).join("");

  tbody.querySelectorAll("[data-grant-pro]").forEach((b) =>
    b.addEventListener("click", async () => {
      const uid = b.dataset.grantPro;
      const targetApp = $(`user-app-${uid}`).value;
      const days = Number($(`user-days-${uid}`).value || 150);
      const res = await api(`/api/v1/admin/users/${uid}`, {
        method: "PATCH",
        body: { targetApp, grantPro: true, days }
      });
      toast(`Granted ${targetApp} (${days}d)${res.claimsSynced ? " · Claims synced" : ""}`);
      await loadUsers();
    })
  );
  tbody.querySelectorAll("[data-revoke-pro]").forEach((b) =>
    b.addEventListener("click", async () => {
      const uid = b.dataset.revokePro;
      const targetApp = $(`user-app-${uid}`).value;
      const res = await api(`/api/v1/admin/users/${uid}`, {
        method: "PATCH",
        body: { targetApp, grantPro: false }
      });
      toast(`Revoked ${targetApp}${res.claimsSynced ? " · Claims synced" : ""}`);
      await loadUsers();
    })
  );
  tbody.querySelectorAll("[data-toggle-admin]").forEach((b) =>
    b.addEventListener("click", async () => {
      const nextRole = b.dataset.curRole === "admin" ? "user" : "admin";
      const res = await api(`/api/v1/admin/users/${b.dataset.toggleAdmin}`, {
        method: "PATCH",
        body: { role: nextRole }
      });
      toast(`Updated role to ${nextRole}${res.claimsSynced ? " · Claims synced" : ""}`);
      await loadUsers();
    })
  );
}

// ---- 4. Modules & Lessons ----
async function loadModules() {
  const idx = await api("/api/v1/admin/content/modules");
  state.modules = idx.modules || [];
  $("modules-list").innerHTML = state.modules.map((m) => `
    <div class="list-item ${m.id === state.currentModuleId ? "active" : ""}" data-mod="${m.id}">
      <div class="list-item-title">${escapeHtml(m.id.toUpperCase())}: ${escapeHtml(m.title)}</div>
      <div class="list-item-sub">${m.tier.toUpperCase()} · ${m.lesson_count} lessons · ${escapeHtml(m.track)}</div>
    </div>
  `).join("");

  $("modules-list").querySelectorAll("[data-mod]").forEach((el) => {
    el.addEventListener("click", () => openModule(el.dataset.mod));
  });

  if (!state.currentModuleId && state.modules.length) {
    await openModule(state.modules[0].id);
  }
}

async function openModule(moduleId) {
  state.currentModuleId = moduleId;
  const mod = await api(`/api/v1/admin/content/modules/${encodeURIComponent(moduleId)}`);
  $("module-editor-title").textContent = `${mod.id.toUpperCase()} — ${mod.title}`;
  $("module-json-editor").value = JSON.stringify(mod, null, 2);
  $("modules-list").querySelectorAll("[data-mod]").forEach((el) => {
    el.classList.toggle("active", el.dataset.mod === moduleId);
  });
}

// ---- 5. Quizzes ----
async function loadQuizzes() {
  const bank = await api("/api/v1/admin/content/quizzes");
  state.quizzes = bank.questions || [];

  const modIds = [...new Set(state.quizzes.map((q) => q.module_id))].sort();
  $("quiz-module-filter").innerHTML = `<option value="">All Modules (${state.quizzes.length})</option>` +
    modIds.map((m) => `<option value="${m}">${m.toUpperCase()}</option>`).join("");
  renderQuizList();
}

function renderQuizList() {
  const modFilter = $("quiz-module-filter").value;
  const qSearch = $("quiz-search").value.trim().toLowerCase();
  const filtered = state.quizzes.filter((q) => {
    if (modFilter && q.module_id !== modFilter) return false;
    if (qSearch && !q.question.toLowerCase().includes(qSearch) && !q.id.toLowerCase().includes(qSearch)) return false;
    return true;
  });

  $("quizzes-list").innerHTML = filtered.slice(0, 120).map((q) => `
    <div class="list-item" data-qid="${escapeHtml(q.id)}">
      <div class="list-item-title">${escapeHtml(q.id)} · ${escapeHtml((q.module_id || "").toUpperCase())}</div>
      <div class="list-item-sub">${escapeHtml(q.question.slice(0, 95))}...</div>
    </div>
  `).join("");

  $("quizzes-list").querySelectorAll("[data-qid]").forEach((el) => {
    el.addEventListener("click", () => {
      const q = state.quizzes.find((item) => item.id === el.dataset.qid);
      if (q) fillMcqForm(q);
    });
  });
}

function fillMcqForm(q) {
  $("mcq-id").value = q.id || "";
  $("mcq-module").value = q.module_id || "m01";
  $("mcq-diff").value = q.difficulty || "Applied";
  $("mcq-tag").value = q.tag || "Applied";
  $("mcq-question").value = q.question || "";
  (q.options || ["", "", "", ""]).forEach((opt, i) => { $(`mcq-opt-${i}`).value = opt; });
  $("mcq-ans").value = String(q.answer_index ?? 0);
  $("mcq-explanation").value = q.explanation || "";
}

// ---- 6. Arena & .sv Labs ----
async function loadArena() {
  const [arena, labs] = await Promise.all([
    api("/api/v1/admin/content/arena"),
    api("/api/v1/admin/content/labs")
  ]);
  state.arenaData = arena;
  state.labsData = labs;
  renderArenaList();
}

function renderArenaList() {
  const mode = $("arena-mode").value;
  const listEl = $("arena-items-list");
  $("arena-filename-input").classList.toggle("hidden", !mode.startsWith("lab-"));

  if (mode === "rtl" || mode === "dv") {
    const items = mode === "rtl" ? state.arenaData.rtl_quests : state.arenaData.dv_bug_hunt_quests;
    listEl.innerHTML = (items || []).map((q) => `
      <div class="list-item" data-aid="${escapeHtml(q.id)}">
        <div class="list-item-title">${escapeHtml(q.id)} — ${escapeHtml(q.title)}</div>
        <div class="list-item-sub">${escapeHtml(q.module_id)} · ${escapeHtml(q.difficulty)} · ${q.xp} XP</div>
      </div>
    `).join("");
    listEl.querySelectorAll("[data-aid]").forEach((el) => {
      el.addEventListener("click", () => {
        const q = items.find((i) => i.id === el.dataset.aid);
        state.currentArenaSelection = q.id;
        $("arena-editor-label").textContent = `Editing Quest JSON (${q.id})`;
        $("arena-editor").value = JSON.stringify(q, null, 2);
      });
    });
  } else {
    const kind = mode === "lab-starter" ? "starter" : "solutions";
    const files = state.labsData[kind] || [];
    listEl.innerHTML = files.map((f) => `
      <div class="list-item" data-lab="${escapeHtml(f)}">
        <div class="list-item-title">${escapeHtml(f)}</div>
        <div class="list-item-sub">labs/${kind}/${escapeHtml(f)}</div>
      </div>
    `).join("");
    listEl.querySelectorAll("[data-lab]").forEach((el) => {
      el.addEventListener("click", async () => {
        const fname = el.dataset.lab;
        const { code } = await api(`/api/v1/admin/content/labs/${kind}/${encodeURIComponent(fname)}`);
        state.currentArenaSelection = fname;
        $("arena-filename-input").value = fname;
        $("arena-editor-label").textContent = `Editing labs/${kind}/${fname}`;
        $("arena-editor").value = code;
      });
    });
  }
}

// ---- 7. Study Guides & AI KB ----
async function loadGuides() {
  state.editingAiKb = false;
  const { sheets } = await api("/api/v1/admin/content/study-guides");
  state.guides = sheets || [];
  $("guides-list").innerHTML = state.guides.map((s) => `
    <div class="list-item" data-gfile="${escapeHtml(s.file)}">
      <div class="list-item-title">${escapeHtml(s.title)}</div>
      <div class="list-item-sub">${escapeHtml(s.file)}</div>
    </div>
  `).join("");
  $("guides-list").querySelectorAll("[data-gfile]").forEach((el) => {
    el.addEventListener("click", () => {
      state.editingAiKb = false;
      const g = state.guides.find((s) => s.file === el.dataset.gfile);
      $("guide-file").value = g.file;
      $("guide-title").value = g.title;
      $("guide-editor-label").textContent = `Markdown (${g.file})`;
      $("guide-editor").value = g.markdown;
    });
  });
}

// ---- 8. Audit Logs ----
async function loadAudit() {
  const { logs } = await api("/api/v1/admin/audit-logs?limit=100");
  $("audit-tbody").innerHTML = logs.map((l) => `
    <tr>
      <td style="font-size:12px;color:var(--muted);">${escapeHtml((l.createdAt || l.created_at))}</td>
      <td>${escapeHtml((l.actorEmail || l.actor_email))}</td>
      <td><span class="badge">${escapeHtml(l.action)}</span></td>
      <td>${escapeHtml((l.targetType || l.target_type))}:${escapeHtml((l.targetId || l.target_id))}</td>
      <td style="font-size:12px;font-family:var(--mono);">${escapeHtml(JSON.stringify(l.details || {}))}</td>
    </tr>
  `).join("");
}

// ---- Button Wiring ----
function wireActions() {
  $("btn-refresh-overview").addEventListener("click", loadOverview);
  $("pro-filter").addEventListener("change", loadProRequests);
  $("btn-reload-pro").addEventListener("click", loadProRequests);
  $("btn-search-users").addEventListener("click", loadUsers);
  $("quiz-module-filter").addEventListener("change", renderQuizList);
  $("quiz-search").addEventListener("input", renderQuizList);
  $("arena-mode").addEventListener("change", renderArenaList);
  $("btn-reload-audit").addEventListener("click", loadAudit);

  // Save Module
  $("btn-save-module").addEventListener("click", async () => {
    try {
      const parsed = JSON.parse($("module-json-editor").value);
      await api(`/api/v1/admin/content/modules/${encodeURIComponent(parsed.id)}`, { method: "PUT", body: parsed });
      toast(`Saved module ${parsed.id}`);
      await loadModules();
    } catch (err) {
      toast(`Error: ${err.message}`);
    }
  });

  // New Module
  $("btn-new-module").addEventListener("click", () => {
    const id = prompt("New Module ID (e.g. m09):", "m09");
    if (!id) return;
    const title = prompt("Module Title:", "SystemVerilog Formal Verification Basics") || "New Module";
    const template = {
      id,
      num: state.modules.length + 1,
      slug: `${id}_custom`,
      title,
      track: "DV",
      tier: "pro",
      exec_tag: "verilator",
      est_hours: 4,
      overview: "Custom module added via Admin Console.",
      paired_labs: [],
      lessons: []
    };
    state.currentModuleId = id;
    $("module-editor-title").textContent = `${id.toUpperCase()} — ${title} (Unsaved)`;
    $("module-json-editor").value = JSON.stringify(template, null, 2);
  });

  // Draft Lesson with Gemini
  $("btn-ai-draft-lesson").addEventListener("click", async () => {
    const topic = prompt("Topic for Gemini to draft as an IEEE 1800 SystemVerilog lesson:");
    if (!topic) return;
    toast("Generating lesson draft with Gemini...");
    try {
      const { draft } = await api("/api/v1/admin/ai/generate-draft", {
        method: "POST",
        body: { kind: "lesson", topic, moduleId: state.currentModuleId || "m01" }
      });
      const current = JSON.parse($("module-json-editor").value);
      current.lessons = current.lessons || [];
      current.lessons.push(draft);
      $("module-json-editor").value = JSON.stringify(current, null, 2);
      toast("Draft appended to module JSON — review and click Save Module JSON.");
    } catch (err) {
      toast(`Gemini error: ${err.message}`);
    }
  });

  // New / Save / Delete / AI Draft MCQ
  $("btn-new-mcq").addEventListener("click", () => {
    fillMcqForm({
      id: `q_custom_${Date.now().toString().slice(-4)}`,
      module_id: $("quiz-module-filter").value || "m01",
      difficulty: "Applied",
      tag: "Applied",
      question: "",
      options: ["", "", "", ""],
      answer_index: 0,
      explanation: ""
    });
  });

  $("btn-save-mcq").addEventListener("click", async () => {
    try {
      const payload = {
        id: $("mcq-id").value.trim(),
        module_id: $("mcq-module").value.trim(),
        lesson_id: "",
        difficulty: $("mcq-diff").value.trim(),
        tag: $("mcq-tag").value.trim(),
        question: $("mcq-question").value.trim(),
        options: [0, 1, 2, 3].map((i) => $(`mcq-opt-${i}`).value.trim()),
        answer_index: Number($("mcq-ans").value),
        explanation: $("mcq-explanation").value.trim()
      };
      await api("/api/v1/admin/content/quizzes", { method: "POST", body: payload });
      toast(`Saved MCQ ${payload.id}`);
      await loadQuizzes();
    } catch (err) {
      toast(`Error: ${err.message}`);
    }
  });

  $("btn-delete-mcq").addEventListener("click", async () => {
    const id = $("mcq-id").value.trim();
    if (!id || !confirm(`Delete MCQ ${id}?`)) return;
    await api(`/api/v1/admin/content/quizzes/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast(`Deleted MCQ ${id}`);
    await loadQuizzes();
  });

  $("btn-ai-draft-mcq").addEventListener("click", async () => {
    const topic = prompt("Topic for Gemini to draft a 4-option SystemVerilog MCQ:");
    if (!topic) return;
    toast("Generating MCQ with Gemini...");
    try {
      const { draft } = await api("/api/v1/admin/ai/generate-draft", {
        method: "POST",
        body: { kind: "mcq", topic, moduleId: $("quiz-module-filter").value || "m01" }
      });
      fillMcqForm(draft);
      toast("MCQ drafted — review and click Save MCQ.");
    } catch (err) {
      toast(`Gemini error: ${err.message}`);
    }
  });

  // Arena & Labs Add / Save
  $("btn-new-arena-item").addEventListener("click", () => {
    const mode = $("arena-mode").value;
    if (mode.startsWith("lab-")) {
      $("arena-filename-input").value = "lab13_custom.sv";
      $("arena-editor").value = "// New SystemVerilog Lab\nmodule lab13_custom (\n  input  logic clk,\n  input  logic rst_n\n);\n  // TODO\nendmodule\n";
    } else {
      $("arena-editor").value = JSON.stringify({
        id: `${mode}_custom_${Date.now().toString().slice(-3)}`,
        title: "New Quest",
        module_id: "m01",
        difficulty: "Intermediate",
        xp: 150,
        lab_file: "lab01_types_alu_pkg.sv",
        starter_path: "labs/starter/lab01_types_alu_pkg.sv",
        solution_path: "labs/solutions/lab01_types_alu_pkg.sv",
        objective: "Describe quest goal here.",
        hints: ["Hint 1"]
      }, null, 2);
    }
  });

  $("btn-save-arena-item").addEventListener("click", async () => {
    const mode = $("arena-mode").value;
    try {
      if (mode.startsWith("lab-")) {
        const kind = mode === "lab-starter" ? "starter" : "solutions";
        const fname = $("arena-filename-input").value.trim();
        await api(`/api/v1/admin/content/labs/${kind}/${encodeURIComponent(fname)}`, {
          method: "PUT",
          body: { code: $("arena-editor").value }
        });
        toast(`Saved labs/${kind}/${fname}`);
      } else {
        const parsed = JSON.parse($("arena-editor").value);
        await api(`/api/v1/admin/content/arena/${mode}`, { method: "POST", body: parsed });
        toast(`Saved quest ${parsed.id}`);
      }
      await loadArena();
    } catch (err) {
      toast(`Error: ${err.message}`);
    }
  });

  // Guides & AI KB
  $("btn-new-guide").addEventListener("click", () => {
    state.editingAiKb = false;
    $("guide-file").value = "09_custom_guide.md";
    $("guide-title").value = "Custom SystemVerilog Cheat Sheet";
    $("guide-editor-label").textContent = "Markdown Content";
    $("guide-editor").value = "# Custom SystemVerilog Cheat Sheet\n\n## Key Rules\n- ...\n";
  });

  $("btn-edit-aikb").addEventListener("click", async () => {
    state.editingAiKb = true;
    const kb = await api("/api/v1/admin/content/ai-kb");
    $("guide-file").value = "ai_tutor_kb.json";
    $("guide-title").value = "SystemV AI Tutor Knowledge Base";
    $("guide-editor-label").textContent = "AI Tutor KB JSON";
    $("guide-editor").value = JSON.stringify(kb, null, 2);
  });

  $("btn-save-guide").addEventListener("click", async () => {
    try {
      if (state.editingAiKb) {
        const kb = JSON.parse($("guide-editor").value);
        await api("/api/v1/admin/content/ai-kb", { method: "PUT", body: kb });
        toast("Saved AI Tutor KB");
      } else {
        const file = $("guide-file").value.trim();
        const title = $("guide-title").value.trim();
        await api(`/api/v1/admin/content/study-guides/${encodeURIComponent(file)}`, {
          method: "PUT",
          body: { title, markdown: $("guide-editor").value }
        });
        toast(`Saved study guide ${file}`);
        await loadGuides();
      }
    } catch (err) {
      toast(`Error: ${err.message}`);
    }
  });

  // Backup ZIP download
  $("btn-backup-zip").addEventListener("click", async () => {
    let token = state.token;
    if (state.authMode === "firebase" && state.firebaseAuth?.currentUser) {
      token = await state.firebaseAuth.currentUser.getIdToken();
    }
    const resp = await fetch("/api/v1/admin/backup/content.zip", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) return toast("Backup download failed");
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SystemV_content_backup_${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Downloaded content backup ZIP");
  });
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

init();
