import { DataTypes, Sequelize } from "sequelize";

export const CampaignClientModel = (sequelize: Sequelize) => {
  return sequelize.define("client_ids", {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    client: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  });
};
