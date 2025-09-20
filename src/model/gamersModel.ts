import { DataTypes, Sequelize } from "sequelize";

export const gamersModel = (sequelize: Sequelize) => {
  return sequelize.define(
    "gamers",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      game: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      tel: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      resultat: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      expire: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      reseau: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      etablissement: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      etat: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      date: {
        type: DataTypes.DATE,
        allowNull: false,
        field: "date",
      },
      users: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      delai: {
        type: DataTypes.STRING,
        defaultValue: "10",
        allowNull: true,
      },
    },
    {
      timestamps: false,
      tableName: "gamers",
      freezeTableName: true,
    }
  );
};
