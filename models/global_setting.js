const { DataTypes, Model } = require("sequelize");

class GlobalSetting extends Model {}

module.exports = (sequelize, Sequelize) => {
  GlobalSetting.init(
    {
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.STRING,
      },
      type: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      encrypted_value: {
        type: Sequelize.TEXT,
      },
      encrypted_value_iv: {
        type: Sequelize.TEXT,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: "global_setting",
      tableName: "global_settings",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  return GlobalSetting;
};
