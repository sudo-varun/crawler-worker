const { Model, DataTypes } = require("sequelize");

class Comment extends Model {}
module.exports = (sequelize, Sequelize) => {
  Comment.init(
    {
      title: {
        type: Sequelize.STRING,
      },
      comment: {
        type: Sequelize.TEXT,
      },
      commentable_type: {
        type: Sequelize.STRING,
      },
      commentable_id: {
        type: Sequelize.INTEGER,
      },
      user_id: {
        type: Sequelize.INTEGER,
      },
      role: {
        type: DataTypes.STRING,
        defaultValue: "comments",
      },
      created_at: {
        type: Sequelize.DATE,
      },
      updated_at: {
        type: Sequelize.DATE,
      },
    },
    {
      sequelize,
      modelName: "comment",
      tableName: "comments",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );
  return Comment;
};
