// src/api/stripe/stripe.router.ts
import { Router } from "express";
import {
  createBillingPortalHandler,
  createCheckoutSessionHandler,
  createPackCheckoutSessionHandler,
  stripeWebhookHandler,
} from "./stripe.controller";

const router = Router();

// Subscription checkout

// @ts-ignore
router.post("/create-checkout-session", createCheckoutSessionHandler);

// Billing portal
// @ts-ignore
router.get("/billing-portal", createBillingPortalHandler);

// Webhook
router.post(
  "/webhook",
  // assure-toi d’utiliser express.raw pour ce path
  stripeWebhookHandler
);

// *** NOUVEAU ***
// One-time “pack” purchase
// @ts-ignore
router.post("/create-pack-session", createPackCheckoutSessionHandler);

export default router;
