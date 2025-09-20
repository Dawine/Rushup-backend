import { Sequelize } from "sequelize";
import { etabModel } from "../model/etabModel";
import dotenv from "dotenv";
import { usersModel } from "../model/users";
import { gamersModel } from "../model/gamersModel";
import { campaignsModel } from "../model/campaignsModel";
import { Roulette } from "../model/roulettes";
import { CampaignClientModel } from "../model/campaignClientModel";

dotenv.config();

const sequelize = new Sequelize(
  process.env.DB_NAME || "", // nom de la base
  process.env.DB_USER || "", // utilisateur
  process.env.DB_PASSWORD || "", // mot de passe
  {
    host: process.env.HOST || "127.0.0.1",
    dialect: "mysql",
    logging: console.log,
  }
);
const etablissement = etabModel(sequelize);
const users = usersModel(sequelize);
const gamers = gamersModel(sequelize);
const campaigns = campaignsModel(sequelize);
const roulettes = Roulette(sequelize);
const clientId = CampaignClientModel(sequelize);

etablissement.hasMany(campaigns);
campaigns.belongsTo(etablissement);
// campaigns.hasMany(gamers, { foreignKey: "campaignId", onDelete: "CASCADE" });
gamers.belongsTo(campaigns, { foreignKey: "campaignId" });
campaigns.hasMany(clientId, { foreignKey: "campaignId" });
clientId.belongsTo(campaigns);
sequelize
  .authenticate()
  .then((e) => console.log("connexion db success"))
  .catch((e) => console.log("Une erreur est survenue", e));

async function initDB() {
  try {
    await sequelize.sync({ alter: false, force: false });
    console.log("✅ Connexion OK");
  } catch (error) {
    console.error("❌ Erreur connexion :", error);
  }
}

export {
  sequelize,
  initDB,
  etablissement,
  users,
  gamers,
  campaigns,
  roulettes,
  clientId,
};
