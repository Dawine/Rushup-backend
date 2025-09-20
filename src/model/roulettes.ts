import { DataTypes, Sequelize } from "sequelize";

export const Roulette = (sequelize: Sequelize) => {
  return sequelize.define(
    "roulettes",
    {
      id_roulette: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      details: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      reseau: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      participation: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      temps: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      visiteur: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      parties: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      gains: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      initpartie: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      initgain: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      store_id: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
      },
      valide: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      url: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      message: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "Participez à notre jeu et tentez de gagner un cadeau !	",
      },
      mnt: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "10€",
      },
      taille: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 120,
      },
    },
    { modelName: "roulettes", tableName: "roulettes", timestamps: false }
  );
};
