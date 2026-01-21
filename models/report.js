const {Model} = require('sequelize');

class Report extends Model {
}

module.exports = (sequelize, Sequelize) => {
  Report.init({
    id: {
      autoIncrement: true,
      type: Sequelize.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    subscription_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    number: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    operator_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    status: {
      type: Sequelize.STRING(255),
      allowNull: true
    },
    due_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    assigned_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    completed_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    comments: {
      type: Sequelize.STRING(255),
      allowNull: true
    },
    pdf: {
      type: Sequelize.STRING(255),
      allowNull: true
    },
    is_final: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    is_company: {
      type: Sequelize.BOOLEAN,
      allowNull: true
    },
    is_adhoc: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    is_first: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    skipped: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    delay_in_report: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    time_taken: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    num_listings: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    num_optouts: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    priority: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    migrated: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    price: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    review_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    rerun_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    reviewer_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    rerun_flag: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    sent_at: {
      type: Sequelize.DATE,
      allowNull: true
    },
    pending_action_comment: {
      type: Sequelize.TEXT,
      allowNull: true
    },
    pending_action_type: {
      type: Sequelize.STRING(255),
      allowNull: true
    },
    review_comment: {
      type: Sequelize.TEXT,
      allowNull: true
    },
    review_flag: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    review_reason: {
      type: Sequelize.TEXT,
      allowNull: true
    },
    original_operator_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    },
    is_vip: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    mail_type: {
      type: Sequelize.STRING(255),
      allowNull: true
    },
    auto_optout: {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: 0
    },
    advisor_time: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    reviewer_time: {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    plan_id: {
      type: Sequelize.INTEGER,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'report',
    tableName: 'reports',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  Report.belongsTo(sequelize.models.subscription, {foreignKey: 'subscription_id'});

  return Report;
};
