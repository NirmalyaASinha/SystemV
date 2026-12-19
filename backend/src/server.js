import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "./config/env.js";
import { initMongo, getMongoStatus } from "./config/mongo.js";
import { getFirebaseStatus } from "./config/firebase.js";
import { getGeminiStatus } from "./services/geminiService.js";
import { contentStore } from "./services/contentStore.js";
import { apiLimiter } from "./middleware/rateLimit.js";

import contentRoutes from "./routes/content.js";
import usersRoutes from "./routes/users.js";
import aiRoutes from "./routes/ai.js";
import adminRoutes from "./routes/admin.js";
import billingRoutes from "./routes/billing.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: false // Admin page loads Firebase CDN ESM modules
  })
);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || env.corsOrigins.includes(origin) || !env.isProd) {
        return cb(null, true);
      }
      return cb(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true
  })
);

app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use("/api/", apiLimiter);

// Health & Public Config (no secrets)
app.get("/api/v1/health", (_req, res) => {
  res.json({
    ok: true,
    service: "systemv-api",
    time: new Date().toISOString(),
    content: contentStore.getSummaryStats(),
    mongodb: getMongoStatus(),
    firebase: getFirebaseStatus(),
    gemini: getGeminiStatus()
  });
});

app.get("/api/v1/public-config", (_req, res) => {
  res.json({
    firebase: env.firebase.webConfig,
    billingConfigured: env.billing.configured,
    devBypassEnabled: env.devBypassAuth
  });
});

// Core API Routers
app.use("/api/v1/content", contentRoutes);
app.use("/api/v1/users", usersRoutes);
app.use("/api/v1/ai", aiRoutes);
app.use("/api/v1/billing", billingRoutes);
app.use("/api/v1/admin", adminRoutes);

// Serve Admin Panel static UI at /admin
const adminDir = path.resolve(__dirname, "../admin");
app.use("/admin", express.static(adminDir));
app.get("/admin/*", (_req, res) => {
  res.sendFile(path.join(adminDir, "index.html"));
});

// JSON 404 for unknown API routes
app.use("/api/*", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

async function start() {
  await initMongo();
  app.listen(env.port, env.host, () => {
    console.log(`[SystemV API] Listening on http://${env.host}:${env.port}`);
    console.log(`[SystemV API] Admin Console: http://${env.host}:${env.port}/admin`);
    console.log(`[SystemV API] Content Dir:   ${env.contentDir}`);
  });
}

start();
