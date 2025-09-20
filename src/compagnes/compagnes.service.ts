import {
  campaigns,
  clientId,
  etablissement,
  gamers,
  roulettes,
} from "../config/db";
import ovhClient from "../config/ovhManager";
import resend from "../config/resendClient";
import { inlineStyles } from "../utils/inlineCSS";
import { Op } from "sequelize";

interface VisiteurData {
  police: number;
  couleur_principale: string;
  couleur_seondaire: string;
  afficher_titre: boolean;
  family: string;
  popup: {
    titre: {
      couleur: string;
      police: number;
      family: string;
    };
    numero: {
      bg: string;
      couleur: string;
    };
    etapes: {
      police: number;
      family: string;
      couleur: string;
    };
  };
  boutons: {
    police: number;
    couleur: string;
    family: string;
  };
  bouton_touner: {
    text: string;
    bordure: string;
    police: number;
    couleur: string;
    family: string;
  };
  theme: {
    bg: string;
    couleur: string;
    image: string;
  };
  footer: {
    bg: string;
    lien: string;
  };
  lots: {
    parties: number;
    gain: number;
  };
}

interface CommerceData {
  name: string;
  logo_url?: string;
  css?: string;
}

function extractVisiteurData(rouletteResponse: any): VisiteurData {
  const visiteurString = rouletteResponse.data.visiteur;
  return JSON.parse(visiteurString);
}

export interface LaunchCampaignInput {
  etableId: number; // UUID du commerce
  type: "email" | "sms"; // type de campagne
  name: string; // nom / sujet
  content: string; // corps du message
  client_ids: number[]; // tableau de client_id sélectionnés
}

export async function getCampaignById(campaignId: number) {
  if (!campaignId) {
    return null;
  }

  const campagne: any = await campaigns.findByPk(campaignId, {
    include: [{ model: clientId }],
  });
  if (!campagne) return null;
  const clientIds = campagne.client_ids.map((c: any) => c.client);

  // Requête unique
  const clients = await gamers.findAll({
    where: {
      id: { [Op.in]: clientIds },
    },
  });

  return { campagne, clients };
}

export async function getCampaignEtableId(id: number) {
  if (!id) {
    return null;
  }
  const campagns = await etablissement.findByPk(id, {
    include: [{ model: campaigns, include: [{ model: clientId }] }],
  });
  return campagns;
}

export async function launchCampaign(input: LaunchCampaignInput) {
  const etable: any = await etablissement.findByPk(input.etableId);
  if (!etable) {
    throw new Error("Etablissement not found");
  }
  const roulette = await roulettes.findOne({ where: { store_id: etable.id } });
  if (!roulette) {
    throw new Error("Vous devez créer votre jeu");
  }

  let newCamp: any;
  if (input.type === "email") {
    const htmlContent = createMinimalistEmailTemplate(
      input.content,
      roulette,
      etable
    );
    newCamp = await campaigns.create({
      name: input.name,
      content: htmlContent,
      sent_count: 0,
      type: input.type,
      etablissementId: etable.id,
    });
    const clients: any = await gamers.findAll({
      where: { users: etable.users, id: { [Op.in]: input.client_ids } },
    });

    for (var i = 0; i < clients.length; i++) {
      await clientId.create({
        client: clients[i].id,
        campaignId: newCamp.id,
      });
    }
  } else {
    newCamp = await campaigns.create({
      name: input.name,
      content: input.content,
      sent_count: 0,
      type: input.type,
      etablissementId: etable.id,
    });
    const clients: any = await gamers.findAll({
      where: { users: etable.users, id: { [Op.in]: input.client_ids } },
    });

    for (var i = 0; i < clients.length; i++) {
      await clientId.create({
        client: clients[i].id,
        campaignId: newCamp.id,
      });
    }
  }

  const clients = await gamers.findAll({
    where: { users: etable.users, id: { [Op.in]: input.client_ids } },
  });
  if (!clients.length) {
    throw new Error("No valid clients to send to");
  }

  if (clients.length < input.client_ids.length) {
    throw new Error("Some client_ids do not belong to this commerce");
  }

  if (input.type === "email") {
    const available = etable.quota_email || 0;
    if (available < clients.length) {
      throw new Error(
        `Not enough email credits: ${available} vs needed ${clients.length}`
      );
    }
    await sendEmailsBatch(clients, newCamp, etable);
    await decrementEmailQuota(input.etableId, clients.length);
  } else if (input.type === "sms") {
    const available = etable.quota_sms || 0;
    if (available < clients.length) {
      throw new Error(
        `Not enough email credits: ${available} vs needed ${clients.length}`
      );
    }
    console.log("clients sms", clients);
    await sendSMSBatch(clients, newCamp);

    // 2) Decrement the SMS quota
    await decrementSmsQuota(input.etableId, clients.length);
  }
  const updated = await campaigns.update(
    {
      sent_count: clients.length,
    },
    { where: { id: newCamp.id } }
  );
  return updated;
}

async function decrementEmailQuota(commerceId: number, nb: number) {
  const etable: any = await etablissement.findByPk(commerceId);
  if (!etable) {
    throw new Error("Etablissement not found");
  }
  if (!etable) throw new Error("Etablissemet not found");

  let quotaEmail = etable.quota_email || 0;
  let emailCredits = etable.booster_email || 0;
  let remain = nb;

  // D'abord décrémenter les boosters
  const usedFromCredits = Math.min(emailCredits, remain);
  emailCredits -= usedFromCredits;
  remain -= usedFromCredits;

  // Puis décrémenter le quota
  const usedFromQuota = Math.min(quotaEmail, remain);
  quotaEmail -= usedFromQuota;
  remain -= usedFromQuota;

  await etablissement.update(
    {
      quota_email: quotaEmail,
      booster_email: emailCredits,
    },
    { where: { id: commerceId } }
  );
}

async function decrementSmsQuota(commerceId: number, nb: number) {
  const etable: any = await etablissement.findByPk(commerceId);
  if (!etable) {
    throw new Error("Etablissement not found");
  }
  if (!etable) throw new Error("Commerce not found");

  let quotaSMS = etable.quota_sms || 0;
  let smsCredits = etable.booster_sms || 0;
  let remain = nb;

  // D'abord décrémenter les boosters
  const usedFromCredits = Math.min(smsCredits, remain);
  smsCredits -= usedFromCredits;
  remain -= usedFromCredits;

  // Puis décrémenter le quota
  const usedFromQuota = Math.min(quotaSMS, remain);
  smsCredits -= usedFromQuota;
  remain -= usedFromQuota;

  await etablissement.update(
    {
      quota_sms: quotaSMS,
      booster_sms: smsCredits,
    },
    { where: { id: commerceId } }
  );
}

/**
 * Sends emails in batches using `resend.batch.send()`.
 * Each batch can contain up to 100 emails.
 */
async function sendEmailsBatch(
  clients: any[],
  campaign: any,
  etablissement: any
) {
  // Maximum 100 emails per batch request
  const BATCH_SIZE = 100;

  // Example "from" address (must be verified with Resend)
  const FROM_ADDRESS =
    `${etablissement.nom} <${process.env.RESEND_FROM_ADDRESS_MARKETING}>` || "";

  // Convertir les styles CSS en attributs inline si ce n'est pas déjà fait
  // Dans certains cas, le contenu HTML peut déjà contenir des styles inline
  // mais nous nous assurons d'appliquer l'inlining pour être sûr
  const inlinedHtml = inlineStyles(campaign.content);

  for (let i = 0; i < clients.length; i += BATCH_SIZE) {
    const slice = clients.slice(i, i + BATCH_SIZE);

    const messages = slice.map((c) => ({
      from: FROM_ADDRESS,
      to: [c.email], // can also be a single string, but an array is safer if you might add more recipients
      subject: campaign.name,
      html: inlinedHtml,
      text: campaign.content, // or text: campaign.content, or both
      // cc, bcc, reply_to, etc., if needed
    }));

    // Send up to 100 emails in a single API call
    await resend.batch.send(messages);

    // Optionally, you could log success/failure here
  }
}

export async function inviteClientByEmail(
  email: string,
  commerceId: number,
  templateContent?: string
) {
  // Récupérer les informations du commerce
  const etable: any = await etablissement.findByPk(commerceId);

  if (!etable) throw new Error("Etablissement introuvable");
  const jeux: any = await roulettes.findOne({ where: { store_id: etable.id } });
  // Vérifier si le commerce a assez de crédits email
  const availableCredits =
    (etable.quota_email || 0) + (etable.booster_email || 0);
  if (availableCredits < 1) {
    throw new Error("Crédits email insuffisants pour envoyer l'invitation");
  }

  // Créer le contenu par défaut si non fourni
  const defaultContent = `
      <h2>Invitation à rejoindre ${etable.nom}</h2>
      <p>Bonjour,</p>
      <p>Vous êtes invité(e) à rejoindre notre programme de jeux chez ${etable.nom}.</p>
      <p>Cliquez sur le bouton ci-dessous pour vous inscrire et commencer à gagner des lots !</p>
      <a href="${jeux.url}/join/${commerceId}" class="button">Rejoindre maintenant</a>
    `;

  // Utiliser le contenu personnalisé ou le contenu par défaut
  const content = templateContent || defaultContent;

  // Générer le template HTML complet avec les couleurs du commerce
  const htmlTemplate = createMinimalistEmailTemplate(content, jeux, etable);

  // Envoyer l'email
  const response = await resend.emails.send({
    from: `RushFid <${process.env.RESEND_FROM_ADDRESS}>` || "",
    to: email,
    subject: `Invitation à rejoindre ${etable.nom}`,
    html: htmlTemplate,
  });

  // Décrémenter les crédits email
  await decrementEmailQuota(commerceId, 1);

  return response;
}
/**
 * Sends SMS messages in batches of 100 recipients at a time, using OVH's API.
 *
 * @param clients The array of client objects (each must contain a phone number).
 * @param campaign An object containing .content for the SMS body, etc.
 */
export async function sendSMSBatch(clients: any[], campaign: any) {
  // Number of recipients to send per batch
  const BATCH_SIZE = 100;

  // 1) Get SMS service name(s)
  const serviceNames = await new Promise<string[]>((resolve, reject) => {
    ovhClient.request(
      "GET",
      "/sms",
      (err: any, result: string[] | PromiseLike<string[]>) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
  });

  if (!serviceNames || serviceNames.length === 0) {
    throw new Error("No OVH SMS service found!");
  }

  const serviceName = serviceNames[0]; // or pick a specific one if you have multiple
  console.log("Using OVH SMS service:", serviceName);

  // 2) Collect phone numbers
  //    Adjust how you extract phone if your client schema differs.
  const phoneNumbers = clients.map((c) => `+33${c.tel}`); // or c.users?.phone_number, etc.

  console.log("phone:", phoneNumbers);
  // 3) Slice in chunks of 100
  for (let i = 0; i < phoneNumbers.length; i += BATCH_SIZE) {
    const slice = phoneNumbers.slice(i, i + BATCH_SIZE);

    const payload = {
      message:
        `${campaign.name}\n \n${campaign.content}` || "Hello from OVH SMS!",
      noStopClause: true,
      priority: "high",
      sender: process.env.SENDER_SMS || "",
      receivers: slice,
      tag: campaign.name || campaign.campaign_id,
      // e.g. 'senderForResponse': false,
    };
    // 5) POST /sms/{serviceName}/batches
    await new Promise<void>((resolve, reject) => {
      ovhClient.request(
        "POST",
        `/sms/${serviceName}/jobs`,
        payload,
        (errSend: any, result: any) => {
          if (errSend) {
            console.error("Error sending SMS batch:", errSend);
            console.error("Failed payload:", payload);
            console.log("OVH SMS batch result:", result);
            return reject(errSend);
          }
          console.log("OVH SMS batch result:", result);
          resolve();
        }
      );
    });
  }
}
function createMinimalistEmailTemplate(
  content: string,
  rouletteData: any,
  etable: { logo: string; nom: string }
): string {
  // Extraire les données du visiteur
  const visiteur = extractVisiteurData({ data: rouletteData });

  // Créer un objet commerce basé sur les données de la roulette et du visiteur
  const commerce: CommerceData = {
    name: etable.nom,
    logo_url: etable.logo,
    css: JSON.stringify({
      "primary-color": visiteur.couleur_principale,
      "secondary-color": visiteur.couleur_seondaire,
      "background-color": visiteur.theme.bg,
      "text-color": visiteur.theme.couleur,
    }),
  };

  // Template minimaliste et professionnel
  const template = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${commerce.name}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      line-height: 1.6;
      color: ${visiteur.theme.couleur};
      background-color: #f8f9fa;
    }
    
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: white;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    .header {
      background: linear-gradient(135deg, ${visiteur.couleur_principale}, ${
    visiteur.couleur_seondaire
  });
      padding: 40px 30px;
      text-align: center;
      color: white;
    }
    
    .logo {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      object-fit: cover;
      margin-bottom: 20px;
      border: 3px solid rgba(255, 255, 255, 0.3);
    }
    
    .brand-name {
      font-size: 24px;
      font-weight: 300;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    
    .content {
      padding: 40px 30px;
    }
    
    .cta-button {
      display: inline-block;
      background: ${visiteur.couleur_principale};
      color: white;
      padding: 16px 32px;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      transition: all 0.3s ease;
      margin-top: 24px;
    }
    
    .cta-button:hover {
      background: ${visiteur.couleur_seondaire};
      transform: translateY(-2px);
    }
    
    .divider {
      height: 1px;
      background: linear-gradient(90deg, transparent, #e9ecef, transparent);
      margin: 30px 0;
    }
    
    .footer {
      background: ${visiteur.footer.bg};
      color: ${visiteur.footer.lien};
      padding: 30px;
      text-align: center;
      font-size: 14px;
    }
    
    .footer a {
      color: ${visiteur.footer.lien};
      text-decoration: none;
      font-weight: 500;
    }
    
    .game-info {
      background: #f8f9fa;
      border-left: 4px solid ${visiteur.couleur_principale};
      padding: 20px;
      margin: 20px 0;
      border-radius: 0 6px 6px 0;
    }
    
    .highlight {
      color: ${visiteur.couleur_principale};
      font-weight: 600;
    }
    
    @media (max-width: 600px) {
      .container {
        margin: 0;
        box-shadow: none;
      }
      
      .header, .content, .footer {
        padding: 30px 20px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      ${
        visiteur.theme.image
          ? `<img src="${visiteur.theme.image}" alt="${commerce.name}" class="logo">`
          : ""
      }
      <h1 class="brand-name">${commerce.name}</h1>
    </div>
    
    <div class="content">
      ${content}
      
      <div class="game-info">
        <p><strong>🎯 Jeu disponible :</strong> Roulette de la chance</p>
        <p><strong>💰 Montant minimum :</strong> <span class="highlight">${
          rouletteData.mnt
        }</span></p>
        <p><strong>🎁 Gains disponibles :</strong> <span class="highlight">${
          visiteur.lots.gain
        }%</span></p>
      </div>
      
      <div class="divider"></div>
      
      <p>${rouletteData.message}</p>
      
      <a href="${rouletteData.url}" class="cta-button">
        ${visiteur.bouton_touner.text}
      </a>
    </div>
    
    <div class="footer">
      <p><strong>${commerce.name}</strong></p>
      <p>Propulsé par <a href="https://rushfid.fr">Rushfid</a></p>
    </div>
  </div>
</body>
</html>
  `;

  return template;
}

/**
 * Notifie un utilisateur de sa désinscription d'un programme de fidélité
 * Utilise le style du commerce
 * @param email Email du destinataire
 * @param userName Nom de l'utilisateur
 * @param commerceId ID du commerce
 * @returns Réponse de l'envoi d'email
 */
// export async function sendCommerceUnsubscribeConfirmation(
//   email: string,
//   etableId: number
// ) {
//   // Récupérer les informations du commerce
//   const etable: any = await etablissement.findByPk(input.etableId);
//   if (!etable) {
//     throw new Error("Etablissement not found");
//   }
//   const roulette = await roulettes.findOne({ where: { store_id: etable.id } });
//   if (!roulette) {
//     throw new Error("Vous devez créer votre jeu");
//   }

//   // Vérifier si le commerce a assez de crédits email
//   const availableCredits =
//     (etable.quota_email || 0) + (etable.booster_email || 0);
//   if (availableCredits < 1) {
//     throw new Error("Crédits email insuffisants pour envoyer la confirmation");
//   }

//   // Créer le contenu
//   const content = `
//     <h2>Confirmation de désinscription</h2>
//     <p>Bonjour${etable.nom ? ` ${etable.nom}` : ""},</p>
//     <p>Nous confirmons votre désinscription du programme de fidélité de <strong>${
//       etable.nom.name
//     }</strong>.</p>
//     <p>Nous regrettons de vous voir partir et espérons vous revoir bientôt.</p>
//     <p>Si vous avez des remarques ou suggestions concernant notre programme, n'hésitez pas à nous contacter.</p>
//     <div style="margin-top: 20px;">
//       <p>Vous pouvez à tout moment vous réinscrire à notre programme de fidélité en cliquant sur le bouton ci-dessous :</p>
//     </div>
//     <a href="${
//       process.env.FRONT_URL_CLIENT
//     }/join/${commerceId}" class="button">Rejoindre à nouveau</a>
//   `;

//   // Générer le template HTML avec les couleurs du commerce
//   const htmlTemplate = createMinimalistEmailTemplate(content, commerce);

//   // Envoyer l'email avec le template inline
//   const response = await resend.emails.send({
//     from: `RushFid <${process.env.RESEND_FROM_ADDRESS}>` || "",
//     to: email,
//     subject: `Confirmation de désinscription - ${commerce.name}`,
//     html: htmlTemplate,
//   });

//   // Décrémenter les crédits email
//   await decrementEmailQuota(commerceId, 1);

//   return response;
// }
