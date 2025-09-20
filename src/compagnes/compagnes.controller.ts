import type { Request, Response } from "express";
import {
  LaunchCampaignInput,
  launchCampaign,
  getCampaignById,
  inviteClientByEmail,
  getCampaignEtableId,
} from "./compagnes.service";
import { etablissement } from "../config/db";

export { inviteClientByEmail };

export async function launchCampaignHandler(req: Request, res: Response) {
  try {
    const { etableId, type, name, content, client_ids } =
      req.body as LaunchCampaignInput;
    if (!etableId || !type || !name || !content || !client_ids) {
      return res.status(400).json({ message: "Missing fields" });
    }
    const etable = await etablissement.findByPk(etableId);
    if (!etable) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const campaign = await launchCampaign({
      etableId,
      type,
      name,
      content,
      client_ids,
    });
    console.log("campaign data:", campaign);
    return res.status(200).json({
      status: "success",
      data: campaign,
    });
  } catch (error: any) {
    console.error("launchCampaignHandler error:", error);
    return res.status(500).json({ error: error.message });
  }
}

export async function inviteClientHandler(req: Request, res: Response) {
  try {
    const { email, etableId, template_content } = req.body;

    const etable = await etablissement.findByPk(etableId);
    if (!etable) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if (!email || !etableId) {
      return res
        .status(400)
        .json({ message: "Email et commerce_id sont requis" });
    }

    const result = await inviteClientByEmail(email, etableId, template_content);

    return res.status(200).json({
      status: "success",
      message: "Invitation envoyée avec succès",
      result,
    });
  } catch (error: any) {
    console.error("Erreur inviteClientHandler:", error);

    // Gestion des erreurs spécifiques
    if (error.message.includes("Crédits email insuffisants")) {
      return res.status(402).json({
        error: "Quota insuffisant",
        message: "Crédits email insuffisants pour envoyer l'invitation",
      });
    }

    return res.status(500).json({ error: error.message });
  }
}

export async function getCampaignHandler(req: Request, res: Response) {
  try {
    // @ts-ignore
    const campaignId: any = req.params.id;
    const { etableId } = req.body;

    const etable = await etablissement.findByPk(etableId);
    if (!etable) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const data = await getCampaignById(campaignId);
    return res.json(data);
  } catch (error: any) {
    console.error("Error listCampaignsHandler:", error);
    return res.status(500).json({ error: error.message });
  }
}

export async function getCampaignEtableHandler(req: Request, res: Response) {
  try {
    // @ts-ignore

    const { etableId } = req.body;

    const etable = await etablissement.findByPk(etableId);
    if (!etable) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const data = await getCampaignEtableId(etableId);
    return res.json(data);
  } catch (error: any) {
    console.error("Error listCampaignsHandler:", error);
    return res.status(500).json({ error: error.message });
  }
}
