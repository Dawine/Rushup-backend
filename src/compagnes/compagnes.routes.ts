import { Router } from "express";
import {
  launchCampaignHandler,
  getCampaignHandler,
  inviteClientHandler,
  getCampaignEtableHandler,
} from "./compagnes.controller";

const router = Router();
router.get("/details/:id", getCampaignHandler);
router.post("/launch", launchCampaignHandler);
router.post("/invite", inviteClientHandler);
router.get("/etableCampagn", getCampaignEtableHandler);

export default router;
