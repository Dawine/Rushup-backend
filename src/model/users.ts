import { DataTypes, Sequelize } from "sequelize";

export const usersModel = (sequelize: Sequelize) => {
  return sequelize.define(
    "users",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      prenom: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      date: {
        type: DataTypes.DATE,
        field: "date", // 🔑 dit à Sequelize de bien prendre la colonne `date`
      },
      numero: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      entreprise: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      fonction: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      secteur: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      adresse: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      postal: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      pays: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      token: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      valide: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      date_blocage: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      verifie: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
    },
    {
      timestamps: false,
      tableName: "users", // 🔥 force la table existante
      freezeTableName: true,
    }
  );
};
