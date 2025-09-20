import Stripe from "stripe";
import { etablissement, users } from "../config/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
export async function findOrCreateStripeCustomer(etableId: number) {
  const etable: any = await etablissement.findByPk(etableId);
  if (!etable) throw new Error("Etablissemet not found");
  const user: any = await users.findByPk(etable.users);
  if (!user) throw new Error("user not found");
  if (etable.stripe_customer_id) {
    return etable.stripe_customer_id;
  }

  // Sinon, créer un nouveau customer
  const customer = await stripe.customers.create({
    email: user.email,
    name: etable.nom,
  });

  // Stocker l'ID dans commerce
  await etablissement.update(
    { stripe_customer_id: customer.id },
    { where: { id: etable.id } }
  );

  return customer.id;
}

interface CreateCheckoutSessionParams {
  etableId: number;
  priceId: string; // "price_XXXX"
  successUrl: string;
  cancelUrl: string;
}

/**
 * Créer une session de checkout d'ABONNEMENT (mode='subscription')
 */
export async function createCheckoutSession({
  etableId,
  priceId,
  successUrl,
  cancelUrl,
}: CreateCheckoutSessionParams) {
  const stripeCustomerId = await findOrCreateStripeCustomer(etableId);

  const session = await stripe.checkout.sessions.create({
    customer: stripeCustomerId,
    mode: "subscription",
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  return session;
}

/**
 * Créer une session de checkout ONE-TIME (mode='payment')
 * => pour acheter un pack (ex: +100 SMS)
 */
export async function createPackSession({
  etableId,
  priceId,
  successUrl,
  cancelUrl,
}: CreateCheckoutSessionParams) {
  const stripeCustomerId = await findOrCreateStripeCustomer(etableId);

  const session = await stripe.checkout.sessions.create({
    customer: stripeCustomerId,
    mode: "payment", // important
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  return session;
}

/**
 * Créer une session de Billing Portal pour gérer l'abonnement
 */
export async function createBillingPortalSession(
  stripeCustomerId: string,
  returnUrl: string
) {
  return stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: returnUrl,
  });
}

/**
 * Gérer la subscription (mode=subscription) dans le webhook
 * - Met à jour subscription_status, current_period_end, plan, etc.
 * - Si annulée, on remet quota_sms / quota_email à 0 (ou autre logique).
 */
export async function handleSubscriptionEvent(
  subscription: Stripe.Subscription
) {
  const stripeCustomerId = subscription.customer as string;

  const etable: any = await etablissement.findOne({
    where: { stripe_customer_id: stripeCustomerId },
  });
  if (!etable) {
    console.error(
      `No commerce found for stripe_customer_id=${stripeCustomerId}`
    );
    return;
  }

  console.log("Webhook received subscription event:", subscription.id);
  console.log("Current status:", subscription.status);

  // Vérifier le statut de l'abonnement
  const isActive = subscription.status === "active";
  const isTrialing = subscription.status === "trialing";
  const isCanceled =
    subscription.status === "canceled" || subscription.status === "unpaid";

  // Déterminer la date de fin de période
  let periodEndDate: Date;

  if (isTrialing && subscription.trial_end) {
    // Pour un abonnement en période d'essai, utiliser la date de fin d'essai
    periodEndDate = new Date(subscription.trial_end * 1000);
    console.log(
      `Abonnement en période d'essai, fin d'essai le: ${periodEndDate.toISOString()}`
    );
  } else if (subscription.ended_at) {
    // Pour un abonnement actif normal, utiliser la date de fin de période courante
    periodEndDate = new Date(subscription.ended_at * 1000);
  } else {
    // Fallback si les dates ne sont pas disponibles
    // @ts-ignore
    const monthly = subscription.plan?.interval === "month";
    periodEndDate = monthly
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  }

  // Définir les quotas en fonction du statut de l'abonnement
  const quotaSMS = isActive ? 100 : isTrialing ? 50 : 0;
  const quotaEmail = isActive ? 100 : isTrialing ? 50 : 0;

  await etablissement.update(
    {
      stripe_subscription_id: subscription.id,
      subscription_status:
        isActive || isTrialing ? "active" : subscription.status, // Conserver le statut réel (trialing/active)
      current_period_end: periodEndDate,
      plan: isCanceled ? null : subscription.items.data[0]?.price?.id,
      // Définir les quotas selon le statut de l'abonnement
      quota_sms: quotaSMS,
      quota_email: quotaEmail,
    },
    { where: { id: etable.id } }
  );

  console.log(
    `Commerce ${etable.commerce_id} mis à jour avec le statut: ${
      subscription.status
    }, quota SMS/Email: ${quotaSMS}/${quotaEmail}, date de fin: ${periodEndDate.toISOString()}`
  );
}

/**
 * Gérer un paiement one-time (packs) lors du webhook => increment booster_sms / booster_email
 * - On va parcourir tous les line_items pour gérer le cas où on achète plusieurs packs en même temps
 */
export async function handleOneTimePayment(session: Stripe.Checkout.Session) {
  const stripeCustomerId = session.customer as string;

  // Retrouver commerce
  const etable: any = await etablissement.findOne({
    where: { stripe_customer_id: stripeCustomerId },
  });
  if (!etable) {
    console.log("No commerce found for customer:", stripeCustomerId);
    return;
  }

  // Récupérer tous les line items (au cas où il y en ait plusieurs)
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id);
  console.log("One-time payment lineItems:", lineItems.data);

  // On peut mapper les price IDs à des increments
  // Ajustez selon vos propres price IDs dans Stripe
  const boosterMapping: Record<
    string,
    { booster_sms?: number; booster_email?: number }
  > = {
    // Packs de SMS et d'email existants
    price_1RMtNKBxbTg6B3xeRjMyBpyc: { booster_sms: 100, booster_email: 150 }, // 100 SMS + 150 Email
    price_1RMtNgBxbTg6B3xec9huGern: { booster_sms: 500, booster_email: 750 }, // 500 SMS + 750 Email
    price_1RMtNzBxbTg6B3xe2FimvtXY: { booster_sms: 1000, booster_email: 1500 }, // 1000 SMS + 1500 Email
    price_1RMtONBxbTg6B3xehFDtwgeD: { booster_sms: 5000, booster_email: 2500 }, // 5000 SMS + 2500 Email
  };

  // Calculons les increments totaux (si on achète plusieurs items)
  let totalSMSIncrement = 0;
  let totalEmailIncrement = 0;

  for (const item of lineItems.data) {
    const priceId = item.price?.id;
    if (!priceId) continue;

    // Vérifier si on a un mapping
    const booster = boosterMapping[priceId];
    if (booster) {
      // Multiplier par la quantité (item.quantity || 1) si vous autorisez plus d'1 exemplaire
      const qty = item.quantity ?? 1;
      if (booster.booster_sms) {
        totalSMSIncrement += booster.booster_sms * qty;
      }
      if (booster.booster_email) {
        totalEmailIncrement += booster.booster_email * qty;
      }
    }
  }

  // Mettre à jour la DB seulement si on a un increment
  if (totalSMSIncrement > 0 || totalEmailIncrement > 0) {
    await etablissement.update(
      {
        booster_sms: totalSMSIncrement,
        booster_email: totalEmailIncrement,
      },
      { where: { id: etable.id } }
    );
    console.log(
      `Updated commerce ${etable.id} -> booster_sms +${totalSMSIncrement}, booster_email +${totalEmailIncrement}`
    );
  }
}

/**
 * Quand une invoice d'abonnement est payée (monthly ou yearly),
 * on veut reset la quota_sms / quota_email selon le statut et le type d'abonnement.
 */
// export async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
//   // Récupérer l'ID d'abonnement
//   const subscriptionId = invoice.subscription;
//   if (!subscriptionId) {
//     console.log("Pas d'abonnement lié à cette facture");
//     return;
//   }

//   // Conversion de l'ID en string
//   const subscriptionIdStr =
//     typeof subscriptionId === "string"
//       ? subscriptionId
//       : subscriptionId.toString();

//   // Trouver le commerce correspondant
//   const commerce = await prisma.commerce.findFirst({
//     where: { stripe_subscription_id: subscriptionIdStr },
//   });
//   if (!commerce) {
//     console.error(`Commerce non trouvé pour subscription=${subscriptionIdStr}`);
//     return;
//   }

//   // Récupérer les détails de l'abonnement pour déterminer son statut actuel
//   // biome-ignore lint/suspicious/noImplicitAnyLet: <explanation>
//     let subscription;
//   try {
//     subscription = await stripe.subscriptions.retrieve(subscriptionIdStr);
//   } catch (error) {
//     console.error(`Erreur lors de la récupération de l'abonnement: ${error}`);
//     return;
//   }

//   // Analyser le type de facture et d'abonnement
//   const isTrialing = subscription.status === "trialing";
//   const isActive = subscription.status === "active";

//   // Détecter si c'est un abonnement gratuit avec coupon (subtotal > 0 mais total = 0)
//   const hasCoupon =
//     invoice.total === 0 &&
//     //@ts-ignore
//     (invoice.subtotal > 0 || invoice.total_discount_amounts?.length > 0);

//   console.log(
//     `Type de facture: ${
//       isTrialing
//         ? "Essai"
//         : isActive
//         ? hasCoupon
//           ? "Abonnement avec coupon 100%"
//           : "Abonnement payant"
//         : "Autre"
//     }`
//   );

//   // Définir les quotas selon le cas
//     // biome-ignore lint/suspicious/noImplicitAnyLet: <explanation>
//       let quotaSMS
//   // biome-ignore lint/suspicious/noImplicitAnyLet: <explanation>
//   let quotaEmail

//   if (isTrialing) {
//     // Période d'essai: 50 crédits
//     quotaSMS = 50;
//     quotaEmail = 50;
//   } else if (isActive && hasCoupon) {
//     // Abonnement gratuit avec coupon: 100 crédits (comme un abonnement payant)
//     quotaSMS = 100;
//     quotaEmail = 100;
//   } else if (isActive) {
//     // Abonnement payant normal: 100 crédits
//     quotaSMS = 100;
//     quotaEmail = 100;
//   } else {
//     // Cas par défaut
//     quotaSMS = 0;
//     quotaEmail = 0;
//   }

//   // Extraire la période de service à partir des éléments de ligne
//   let periodEnd: number | undefined;

//   if (invoice.lines?.data && invoice.lines.data.length > 0) {
//     const lineWithPeriod = invoice.lines.data.find(
//       // biome-ignore lint/complexity/useOptionalChain: <explanation>
//       (line) => line.period && line.period.end
//     );

//     if (lineWithPeriod?.period?.end) {
//       periodEnd = lineWithPeriod.period.end;
//       console.log(
//         `Date de fin trouvée dans la ligne de facturation: ${new Date(
//           periodEnd * 1000
//         ).toISOString()}`
//       );
//     }
//   }

//   // Si on n'a pas trouvé la période dans la facture, utiliser celle de l'abonnement
//   if (!periodEnd) {
//     if (isTrialing && subscription.trial_end) {
//       periodEnd = subscription.trial_end;
//     } else if (subscription.current_period_end) {
//       periodEnd = subscription.current_period_end;
//     }
//   }

//   // Mise à jour du commerce
//   const updateData: any = {
//     // Réinitialiser les quotas selon le statut
//     quota_sms: quotaSMS,
//     quota_email: quotaEmail,
//     subscription_status: subscription.status,
//   };

//   // Mettre à jour la date de fin seulement si on a pu la déterminer
//   if (periodEnd) {
//     updateData.current_period_end = new Date(periodEnd * 1000);
//   }

//   await prisma.commerce.update({
//     where: { commerce_id: commerce.commerce_id },
//     data: updateData,
//   });

//   // Log détaillé pour comprendre le type d'événement traité
//   let eventDescription = "";
//   if (isTrialing) {
//     eventDescription = "création d'un abonnement d'essai";
//   } else if (hasCoupon) {
//     eventDescription = "création d'un abonnement gratuit (avec coupon 100%)";
//   } else if (invoice.billing_reason === "subscription_create") {
//     eventDescription = "création d'un abonnement payant";
//   } else {
//     eventDescription = "renouvellement d'abonnement";
//   }

//   console.log(
//     `Commerce ${commerce.commerce_id} mis à jour suite à ${eventDescription}.
//     Statut: ${subscription.status},
//     Montant total: ${invoice.total / 100}€ (avant réduction: ${
//       invoice.subtotal / 100
//     }€),
//     Quotas: ${quotaSMS}/${quotaEmail}${
//       periodEnd
//         ? `, date de fin: ${new Date(periodEnd * 1000).toISOString()}`
//         : ""
//     }`
//   );
// }
