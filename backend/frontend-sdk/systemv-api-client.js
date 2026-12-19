/**
 * SystemV Frontend API & Firebase Auth Client SDK
 * Drop into /home/civo/SystemV/frontend/src/lib/systemvApi.js
 * Connects Courses, Arena, Sandbox, Profile, Pro Upgrade Requests, and Top-Right SystemV AI
 * directly to the SystemV backend (/api/v1/*).
 */

export class SystemVApiClient {
  constructor({ baseUrl = "", getIdToken = async () => null } = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.getIdToken = getIdToken;
  }

  async request(path, { method = "GET", body = null, auth = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth && this.getIdToken) {
      const token = await this.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const resp = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `HTTP ${resp.status}`);
      err.status = resp.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // ---- Course Content ----
  getModulesIndex() {
    return this.request("/api/v1/content/modules");
  }
  getModule(moduleId) {
    return this.request(`/api/v1/content/modules/${encodeURIComponent(moduleId)}`);
  }
  getQuizzes(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/api/v1/content/quizzes${qs ? "?" + qs : ""}`);
  }
  getArenaQuests() {
    return this.request("/api/v1/content/arena");
  }
  getLabsList() {
    return this.request("/api/v1/content/labs");
  }
  getLabFile(kind, filename) {
    return this.request(`/api/v1/content/labs/${encodeURIComponent(kind)}/${encodeURIComponent(filename)}`);
  }
  getStudyGuides() {
    return this.request("/api/v1/content/study-guides");
  }
  getWaveforms() {
    return this.request("/api/v1/content/waveforms", { auth: false });
  }

  // ---- User Profile, Progress & Pro Requests ----
  getMe() {
    return this.request("/api/v1/users/me");
  }
  updateProfile({ username, displayName, avatarId }) {
    return this.request("/api/v1/users/me", {
      method: "PATCH",
      body: { username, displayName, avatarId }
    });
  }
  recordProgress({ itemType, itemId, status = "completed", score = null, xpGain = 50, metadata = {} }) {
    return this.request("/api/v1/users/progress", {
      method: "POST",
      body: { itemType, itemId, status, score, xpGain, metadata }
    });
  }
  submitProRequest({ fullName, collegeOrOrg, targetApp = "systemv", planRequested = "semester_pro", amountPaid = "299 INR", paymentRef, notes = "" }) {
    return this.request("/api/v1/users/pro-requests", {
      method: "POST",
      body: { fullName, collegeOrOrg, targetApp, planRequested, amountPaid, paymentRef, notes }
    });
  }
  getDrafts() {
    return this.request("/api/v1/users/drafts");
  }
  saveDraft({ filename, code }) {
    return this.request("/api/v1/users/drafts", {
      method: "PUT",
      body: { filename, code }
    });
  }

  // ---- Context-Aware SystemV AI (Top-Right Drawer) ----
  getAiQuota() {
    return this.request("/api/v1/ai/quota");
  }
  askAi({ message, history = [], pageContext = {} }) {
    return this.request("/api/v1/ai/chat", {
      method: "POST",
      body: { message, history, pageContext }
    });
  }
}
