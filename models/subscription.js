const {Model} = require('sequelize');

class Subscription extends Model {
}

module.exports = (sequelize, Sequelize) => {
  Subscription.init({
    id: {
      autoIncrement: true,
      type: Sequelize.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    order_id: {
      type: Sequelize.INTEGER,
      allowNull: false
    },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    reports_done: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    last_report_due_date: {
      type: Sequelize.DATE,
      allowNull: true
    },
    next_report_due_date: {
      type: Sequelize.DATE,
      allowNull: true
    },
    is_company: {
      type: Sequelize.BOOLEAN,
      allowNull: true
    },
    status: {
      type: Sequelize.STRING(255),
      allowNull: true,
      defaultValue: "active"
    },
    activated_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    ends_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    canceled_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    expires_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    expired_renewal: {
      type: Sequelize.BOOLEAN,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'subscription',
    tableName: 'subscriptions',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return Subscription;
};
