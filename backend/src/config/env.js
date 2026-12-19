import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

const parseList = (val, fallback = []) =>
  val ? val.split(",").map((s) => s.trim()).filter(Boolean) : fallback;

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: (process.env.NODE_ENV || "development") === "production",
  port: Number(process.env.PORT || 4100),
  host: process.env.HOST || "127.0.0.1",
  corsOrigins: parseList(process.env.CORS_ORIGINS, [
    "https://sv.learnvlsi.in",
    "https://systemv.learnvlsi.in",
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:4100"
  ]),
  contentDir: path.resolve(process.env.CONTENT_DIR || "../content"),
  firestorePrefix: process.env.FIRESTORE_PREFIX ?? "systemv_",
  mongo: {
    uri: process.env.MONGODB_URI || "",
    dbName: process.env.MONGODB_DB || "learnvlsi"
  },
  billing: {
    provider: process.env.BILLING_PROVIDER || "",
    keyId: process.env.RAZORPAY_KEY_ID || "",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "",
    webhookSecret:
      process.env.BILLING_WEBHOOK_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET || "",
    configured: Boolean(
      (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ||
        process.env.STRIPE_SECRET_KEY
    )
  },
  adminEmails: parseList(process.env.ADMIN_EMAILS, ["nirmalyasinha@learnvlsi.in"]).map((e) =>
    e.toLowerCase()
  ),
  firebase: {
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "",
    serviceAccountBase64: process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || "",
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    webConfig: {
      apiKey: process.env.FIREBASE_WEB_API_KEY || "",
      authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN || "",
      projectId: process.env.FIREBASE_WEB_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "",
      appId: process.env.FIREBASE_WEB_APP_ID || ""
    }
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    dailyLimitFree: Number(process.env.AI_DAILY_LIMIT_FREE || 15),
    dailyLimitPro: Number(process.env.AI_DAILY_LIMIT_PRO || 200)
  },
  proDefaultDays: Number(process.env.PRO_DEFAULT_DAYS || 150),
  devBypassAuth:
    (process.env.NODE_ENV || "development") !== "production" &&
    (process.env.DEV_BYPASS_AUTH || "false").toLowerCase() === "true",
  devAdminToken: process.env.DEV_ADMIN_TOKEN || ""
};
