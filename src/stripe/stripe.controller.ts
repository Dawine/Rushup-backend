import type { Request, Response } from "express";
import Stripe from "stripe";
import {
  createBillingPortalSession,
  createCheckoutSession,
  createPackSession,
  handleOneTimePayment,
  handleSubscriptionEvent,
} from "./stripe.service";
import * as process from "node:process";
import { etablissement } from "../config/db";
import dotenv from "dotenv";
dotenv.config();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

/**
 * POST /stripe/create-checkout-session
 * => Crée une session d’abonnement (mode='subscription')
 * Body: { price_id }
 */
export async function createCheckoutSessionHandler(
  req: Request,
  res: Response
) {
  try {
    const { price_id, etableId } = req.body;
    if (!price_id) {
      return res.status(400).json({ message: "Missing price_id" });
    }

    // 1) Récupère l'user depuis la session
    // @ts-ignore

    // 2) Trouver le commerce associé à cet owner
    const etable: any = await etablissement.findByPk(etableId);
    if (!etable) {
      return res
        .status(404)
        .json({ message: "No commerce found for this owner" });
    }

    const successUrl = `${process.env.FRONT_URL}/account/settings?status=success&price_id=${price_id}`;
    const cancelUrl = `${process.env.FRONT_URL}/account/settings?status=cancel&price_id=${price_id}`;

    const session = await createCheckoutSession({
      etableId: etable.id,
      priceId: price_id,
      successUrl,
      cancelUrl,
    });

    return res.json({ url: session.url });
  } catch (error: any) {
    console.error("Error createCheckoutSessionHandler:", error);
    return res.status(500).json({ error: error.message });
  }
}

/**
 * POST /stripe/create-pack-session
 * => Crée une session de paiement one-time pour acheter un pack
 * Body: { price_id }
 */
export async function createPackCheckoutSessionHandler(
  req: Request,
  res: Response
) {
  try {
    const { price_id, etableId } = req.body;
    if (!price_id) {
      return res.status(400).json({ message: "Missing price_id" });
    }

    // 2) Trouver le commerce associé à cet owner
    const etable: any = await etablissement.findByPk(etableId);
    if (!etable) {
      return res
        .status(404)
        .json({ message: "No commerce found for this owner" });
    }

    const successUrl = `${process.env.FRONT_URL}/account/settings?status=success&price_id=${price_id}`;
    const cancelUrl = `${process.env.FRONT_URL}/account/settings?status=cancel&price_id=${price_id}`;

    const session = await createPackSession({
      etableId: etable.id,
      priceId: price_id,
      successUrl,
      cancelUrl,
    });

    return res.json({ url: session.url });
  } catch (error: any) {
    console.error("Error createPackCheckoutSessionHandler:", error);
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /stripe/billing-portal
 */
export async function createBillingPortalHandler(req: Request, res: Response) {
  try {
    const { etableId } = req.body;

    // 2) Trouver le commerce associé à cet owner
    const etable: any = await etablissement.findByPk(etableId);
    if (!etable) {
      return res
        .status(404)
        .json({ message: "No commerce found for this owner" });
    }

    if (!etable.stripe_customer_id) {
      return res
        .status(400)
        .json({ message: "No stripe_customer_id for this commerce" });
    }

    const portal = await createBillingPortalSession(
      etable.stripe_customer_id,
      `${process.env.FRONT_URL}/account/settings?view=billing`
    );
    return res.json({ url: portal.url });
  } catch (error: any) {
    console.error("Error createBillingPortalHandler:", error);
    return res.status(500).json({ error: error.message });
  }
}

/**
 * POST /stripe/webhook
 * => Gère les events Stripe (abonnements + packs + invoice.payment_succeeded).
 */
export async function stripeWebhookHandler(req: Request, res: Response) {
  const sig = req.headers["stripe-signature"] as string;
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body, // raw body
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      await handleSubscriptionEvent(subscription);
      break;
    }
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await handleSubscriptionEvent(subscription);
      break;
    }

    case "checkout.session.completed": {
      // For one-time payments, increment booster credits
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === "payment" && session.payment_status === "paid") {
        await handleOneTimePayment(session);
      }
      break;
    }

    // case "invoice.payment_succeeded": {
    //   // For subscription invoices, reset monthly quota
    //   const invoice = event.data.object as Stripe.Invoice;
    //   await handleInvoicePaymentSucceeded(invoice);
    //   break;
    // }

    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  return res.json({ received: true });
}
