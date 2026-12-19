import { env } from "../config/env.js";
import { verifyIdToken } from "../config/firebase.js";
import { upsertUserFromAuth, hasActiveAppPro } from "../services/userStore.js";

async function resolveUserFromRequest(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  // Explicit local dev bypass (NEVER active when NODE_ENV=production)
  if (env.devBypassAuth && env.devAdminToken && token === env.devAdminToken) {
    return {
      uid: "dev-admin-uid",
      email: env.adminEmails[0] || "nirmalyasinha@learnvlsi.in",
      displayName: "Local Admin",
      username: "local_admin",
      role: "admin",
      plan: "pro",
      isAdmin: true,
      isPro: true,
      authMode: "dev-bypass"
    };
  }

  if (!token) return null;

  const decoded = await verifyIdToken(token);
  const userDoc = await upsertUserFromAuth({
    uid: decoded.uid,
    email: decoded.email || `${decoded.uid}@firebase.local`,
    displayName: decoded.name || ""
  });

  const isAdmin =
    userDoc.role === "admin" ||
    Boolean(decoded.admin) ||
    env.adminEmails.includes((userDoc.email || "").toLowerCase());

  const claimPro = Boolean(decoded.pro?.systemv || decoded.pro?.allAccess);

  return {
    ...userDoc,
    isAdmin,
    isPro: isAdmin || hasActiveAppPro(userDoc, "systemv") || claimPro,
    authMode: "firebase"
  };
}

export async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUserFromRequest(req);
  } catch {
    req.user = null;
  }
  next();
}

export async function requireAuth(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return res
        .status(401)
        .json({ error: "Authentication required. Pass Authorization: Bearer <Firebase ID Token>." });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired Firebase token.", detail: err.message });
  }
}

export async function requireAdmin(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return res.status(401).json({ error: "Admin authentication required." });
    }
    if (!user.isAdmin) {
      return res.status(403).json({ error: "Forbidden: Admin privileges required." });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Admin token verification failed.", detail: err.message });
  }
}
