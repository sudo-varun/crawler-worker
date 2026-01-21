const { Model } = require("sequelize");

class OperatorMetadata extends Model {}

module.exports = (sequelize, Sequelize) => {
  OperatorMetadata.init(
    {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
      },
      blur_user_id: {
        type: Sequelize.INTEGER,
      },
      blur_auth_token: {
        type: Sequelize.STRING,
      },
      removals_email: {
        type: Sequelize.STRING,
      },
      removals_password: {
        type: Sequelize.STRING,
      },
      email_confirmation_ids: {
        type: Sequelize.TEXT,
      },
      name: {
        type: Sequelize.STRING,
      },
      hide_datasheet: {
        type: Sequelize.BOOLEAN,
      },
      picture_approved: {
        type: Sequelize.BOOLEAN,
      },
      email: {
        type: Sequelize.STRING,
      },
      removals_email_checked_at: {
        type: Sequelize.DATE,
      },
    },
    {
      sequelize,
      timestamps: false,
      modelName: "operator_metadata",
      tableName: "operator_metadata",
    },
  );

  OperatorMetadata.getOrCreate = async (operator_id) => {
    let metadata = await OperatorMetadata.findOne({
      where: { user_id: operator_id },
    });
    if (!metadata) {
      try {
        metadata = await OperatorMetadata.create({ user_id: operator_id });
      } catch (e) {
        console.log(e);
      }
    }
    return metadata;
  };

  return OperatorMetadata;
};
