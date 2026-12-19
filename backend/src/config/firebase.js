import admin from "firebase-admin";
import fs from "node:fs";
import { env } from "./env.js";

let firebaseReady = false;
let initError = null;

function initFirebase() {
  if (admin.apps.length > 0) {
    firebaseReady = true;
    return;
  }

  try {
    let credential = null;

    if (env.firebase.serviceAccountPath && fs.existsSync(env.firebase.serviceAccountPath)) {
      const raw = JSON.parse(fs.readFileSync(env.firebase.serviceAccountPath, "utf-8"));
      credential = admin.credential.cert(raw);
    } else if (env.firebase.serviceAccountBase64) {
      const decoded = Buffer.from(env.firebase.serviceAccountBase64, "base64").toString("utf-8");
      credential = admin.credential.cert(JSON.parse(decoded));
    } else if (env.firebase.projectId && env.firebase.clientEmail && env.firebase.privateKey) {
      credential = admin.credential.cert({
        projectId: env.firebase.projectId,
        clientEmail: env.firebase.clientEmail,
        privateKey: env.firebase.privateKey
      });
    }

    if (credential) {
      admin.initializeApp({ credential });
      firebaseReady = true;
      console.log("[Firebase] Admin SDK initialized (Auth-only mode: ID tokens + Custom Claims).");
    } else {
      initError = "Firebase credentials not configured in .env";
      console.warn(
        "[Firebase] Running without Firebase credentials (set FIREBASE_SERVICE_ACCOUNT_PATH in .env)."
      );
    }
  } catch (err) {
    initError = err.message;
    console.error("[Firebase] Initialization error:", err.message);
  }
}

initFirebase();

export function getFirebaseStatus() {
  return {
    ready: firebaseReady,
    mode: "auth-only",
    error: initError,
    webConfigConfigured: Boolean(env.firebase.webConfig.apiKey && env.firebase.webConfig.projectId)
  };
}

export async function verifyIdToken(idToken) {
  if (!firebaseReady) {
    throw new Error("Firebase Admin SDK is not configured on the server.");
  }
  return admin.auth().verifyIdToken(idToken);
}

export async function syncUserCustomClaims(uid, claims) {
  if (!firebaseReady || !uid) return false;
  try {
    await admin.auth().setCustomUserClaims(uid, claims);
    return true;
  } catch (err) {
    console.warn("[Firebase] Failed to sync custom claims:", err.message);
    return false;
  }
}

export async function setAdminCustomClaim(uid, isAdmin) {
  if (!firebaseReady || !uid) return false;
  try {
    const userRecord = await admin.auth().getUser(uid);
    const existing = userRecord.customClaims || {};
    await admin.auth().setCustomUserClaims(uid, { ...existing, admin: Boolean(isAdmin) });
    return true;
  } catch (err) {
    console.warn("[Firebase] Failed to set admin custom claim:", err.message);
    return false;
  }
}
