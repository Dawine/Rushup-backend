import { DataTypes, Sequelize } from "sequelize";

export const CampaignsGamersModel = (sequelize: Sequelize) => {
  return sequelize.define("campaigns_gamers", {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  });
};
