import { MongoClient } from "mongodb";
import { env } from "./env.js";

let client = null;
let db = null;
let mongoConnected = false;
let indexesReady = false;
let initError = null;

async function ensureIndexes(database) {
  await Promise.all([
    database.collection("users").createIndex({ email: 1 }, { unique: true, name: "uniq_users_email" }),
    database
      .collection("orders")
      .createIndex({ gatewayOrderId: 1 }, { unique: true, name: "uniq_orders_gatewayOrderId" }),
    database
      .collection("pro_requests")
      .createIndex({ paymentRef: 1 }, { unique: true, sparse: true, name: "uniq_pro_requests_paymentRef" }),
    database
      .collection("pro_requests")
      .createIndex({ status: 1, createdAt: -1 }, { name: "idx_pro_requests_status_createdAt" }),
    database
      .collection("ai_usage")
      .createIndex({ uid: 1, date: 1, app: 1 }, { unique: true, name: "uniq_ai_usage_uid_date_app" }),
    database
      .collection("ai_usage")
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 7776000, name: "ttl_ai_usage_90d" }),
    database
      .collection("audit_logs")
      .createIndex({ createdAt: -1 }, { name: "idx_audit_logs_createdAt" }),
    database
      .collection("systemv_progress")
      .createIndex({ uid: 1, itemType: 1, itemId: 1 }, { unique: true, name: "uniq_systemv_progress_item" }),
    database
      .collection("systemv_sandbox_drafts")
      .createIndex({ uid: 1, filename: 1 }, { unique: true, name: "uniq_systemv_drafts_uid_file" })
  ]);
  indexesReady = true;
}

export async function initMongo() {
  if (db && mongoConnected) return db;

  if (!env.mongo.uri) {
    initError = "MONGODB_URI not configured in .env";
    console.warn("[MongoDB] Running without MONGODB_URI (set MONGODB_URI in backend/.env).");
    return null;
  }

  try {
    client = new MongoClient(env.mongo.uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000
    });
    await client.connect();
    db = client.db(env.mongo.dbName);
    await db.command({ ping: 1 });
    mongoConnected = true;
    initError = null;
    await ensureIndexes(db);
    console.log(`[MongoDB] Connected to database '${env.mongo.dbName}' and verified indexes.`);
    return db;
  } catch (err) {
    mongoConnected = false;
    indexesReady = false;
    initError = err.message;
    console.error("[MongoDB] Initialization error:", err.message);
    return null;
  }
}

export function getDb() {
  if (!db || !mongoConnected) {
    throw new Error(
      initError || "MongoDB Atlas is not connected. Configure MONGODB_URI in backend/.env."
    );
  }
  return db;
}

export function getMongoStatus() {
  return {
    connected: mongoConnected,
    configured: Boolean(env.mongo.uri),
    dbName: env.mongo.dbName,
    indexesReady,
    error: initError
  };
}

export async function closeMongo() {
  if (client) {
    try {
      await client.close();
    } catch {}
    client = null;
    db = null;
    mongoConnected = false;
    indexesReady = false;
  }
}
