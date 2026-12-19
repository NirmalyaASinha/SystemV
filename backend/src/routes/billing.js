import crypto from "node:crypto";
import express from "express";
import { env } from "../config/env.js";
import { syncUserCustomClaims } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";
import {
  normalizeTargetApp,
  upsertOrder,
  applyUserEntitlement,
  buildCustomClaims,
  logAudit
} from "../services/userStore.js";

const router = express.Router();

const PLAN_PRICES_INR = {
  systemv: 29900, // paise
  esim: 29900,
  vplay: 29900,
  all_access: 49900
};

function verifyHmacSignature(rawBody, signature, secret) {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// POST /api/v1/billing/create-order (webhook-ready skeleton, gated behind gateway env vars)
router.post("/create-order", requireAuth, async (req, res) => {
  if (!env.billing.configured) {
    return res.status(503).json({
      error: "Payment gateway is not configured yet. Please use manual UPI/Coupon Pro request.",
      gatewayConfigured: false
    });
  }

  const targetApp = normalizeTargetApp(req.body?.targetApp, "systemv");
  const amount = PLAN_PRICES_INR[targetApp] || 29900;
  const currency = req.body?.currency === "USD" ? "USD" : "INR";
  const days = Math.max(1, Math.min(Number(req.body?.days || env.proDefaultDays || 150), 3650));
  const gatewayOrderId = `ord_${crypto.randomBytes(12).toString("hex")}`;

  try {
    const order = await upsertOrder({
      gatewayOrderId,
      gateway: env.billing.provider || "razorpay",
      uid: req.user.uid,
      email: req.user.email,
      targetApp,
      amount,
      currency,
      status: "created",
      days
    });
    res.status(201).json({
      ok: true,
      order: {
        gatewayOrderId: order.gatewayOrderId,
        targetApp: order.targetApp,
        amount: order.amount,
        currency: order.currency,
        status: order.status
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to create billing order.", detail: err.message });
  }
});

// POST /api/v1/billing/webhook (idempotent order update + entitlement & custom claims sync)
router.post("/webhook", async (req, res) => {
  if (!env.billing.webhookSecret) {
    return res.status(503).json({ error: "Billing webhook secret is not configured." });
  }

  const signature = req.headers["x-razorpay-signature"] || req.headers["x-webhook-signature"] || "";
  const rawBody = req.rawBody ? req.rawBody : JSON.stringify(req.body || {});
  if (!verifyHmacSignature(rawBody, signature, env.billing.webhookSecret)) {
    return res.status(401).json({ error: "Invalid webhook signature." });
  }

  const event = req.body || {};
  const eventType = String(event.event || event.type || "").toLowerCase();
  const paymentEntity = event.payload?.payment?.entity || event.data?.object || event;
  const gatewayOrderId = String(
    paymentEntity?.order_id || paymentEntity?.gatewayOrderId || event.orderId || ""
  ).trim();

  if (!gatewayOrderId) {
    return res.status(400).json({ error: "Missing gatewayOrderId in webhook payload." });
  }

  const paid =
    eventType.includes("captured") ||
    eventType.includes("paid") ||
    eventType.includes("succeeded") ||
    paymentEntity?.status === "captured";

  try {
    const order = await upsertOrder({
      gatewayOrderId,
      gateway: env.billing.provider || "razorpay",
      uid: paymentEntity?.notes?.uid || "",
      email: paymentEntity?.email || "",
      targetApp: paymentEntity?.notes?.targetApp || "systemv",
      amount: Number(paymentEntity?.amount || 0),
      currency: String(paymentEntity?.currency || "INR").toUpperCase(),
      status: paid ? "paid" : (eventType || "updated"),
      days: Number(paymentEntity?.notes?.days || env.proDefaultDays || 150),
      rawMeta: { eventType }
    });

    let claimsSynced = false;
    if (paid && order?.uid) {
      const updatedUser = await applyUserEntitlement(order.uid, {
        targetApp: order.targetApp || "systemv",
        grantPro: true,
        days: order.days || env.proDefaultDays || 150
      });
      if (updatedUser) {
        claimsSynced = await syncUserCustomClaims(
          updatedUser.uid,
          buildCustomClaims(updatedUser)
        );
        await logAudit({
          actorUid: "billing-webhook",
          actorEmail: "webhook@learnvlsi.in",
          action: "billing_webhook_grant",
          targetType: "order",
          targetId: gatewayOrderId,
          details: {
            uid: updatedUser.uid,
            targetApp: order.targetApp,
            days: order.days,
            claimsSynced
          }
        });
      }
    }

    res.json({ ok: true, gatewayOrderId, paid, claimsSynced });
  } catch (err) {
    res.status(500).json({ error: "Webhook processing failed.", detail: err.message });
  }
});

export default router;
