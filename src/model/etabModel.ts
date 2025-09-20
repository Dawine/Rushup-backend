import { DataTypes, Sequelize } from "sequelize";

export const etabModel = (sequelize: Sequelize) => {
  return sequelize.define(
    "etablissement",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom: {
        type: DataTypes.STRING,
      },
      adresse: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      telephone: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      site: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      visible: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      date: {
        type: DataTypes.DATE,
        field: "date", // 🔑 dit à Sequelize de bien prendre la colonne `date`
      },
      logo: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      virtuel: {
        type: DataTypes.STRING,
        defaultValue: "0",
        allowNull: false,
      },
      slug: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      booster_sms: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      booster_email: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      quota_sms: {
        type: DataTypes.INTEGER,
        defaultValue: 25,
        allowNull: false,
      },
      quota_email: {
        type: DataTypes.INTEGER,
        defaultValue: 25,
        allowNull: false,
      },
      stripe_customer_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      stripe_subscription_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      plan: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      subscription_status: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      current_period_end: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      users: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      timestamps: false,
      tableName: "etablissement", // 🔥 force la table existante
      freezeTableName: true,
    }
  );
};
