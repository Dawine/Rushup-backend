import { Router } from "express";
import { stripeWebhookHandler } from "./stripe.controller";

const router = Router();

// Webhook
router.post(
  "/",
  // assure-toi d’utiliser express.raw pour ce path
  stripeWebhookHandler
);
export default router;
