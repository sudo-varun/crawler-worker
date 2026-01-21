const {Model} = require('sequelize');

class DataSheet extends Model {
}

module.exports = (sequelize, Sequelize) => {
  DataSheet.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    subscription_id: {
      type: Sequelize.INTEGER
    },
    dob: {
      type: Sequelize.DATE
    },
    gender: {
      type: Sequelize.STRING
    },
    id_proof: {
      type: Sequelize.STRING
    },
    skip_id: {
      type: Sequelize.BOOLEAN
    },
    comments: {
      type: Sequelize.STRING
    },
    status: {
      type: Sequelize.STRING
    },
    is_company: {
      type: Sequelize.BOOLEAN
    },
    legacy_address: {
      type: Sequelize.STRING
    },
    legacy_name: {
      type: Sequelize.STRING
    },
    migration_issue: {
      type: Sequelize.BOOLEAN
    },
    is_more_info_requested: {
      type: Sequelize.BOOLEAN
    },
    more_info_notes: {
      type: Sequelize.STRING
    },
    more_info_requested_by: {
      type: Sequelize.INTEGER
    },
    more_info_requested_on: {
      type: Sequelize.TIME
    },
    optouts_email: {
      type: Sequelize.STRING
    },
    id_step_visible: {
      type: Sequelize.BOOLEAN
    },
    id_step_visible: {
      type: Sequelize.BOOLEAN
    },
    has_archived_id_proof: {
      type: Sequelize.BOOLEAN
    },
    cannot_continue: {
      type: Sequelize.BOOLEAN
    },
    parent_id: {
      type: Sequelize.INTEGER
    },
    instant_coverage_id: {
      type: Sequelize.INTEGER
    },
    is_age: {
      type: Sequelize.BOOLEAN
    },
    paid_instant_coverage: {
      type: Sequelize.BOOLEAN
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'data_sheet',
    tableName: 'data_sheets',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  DataSheet.belongsTo(sequelize.models.subscription, {foreignKey: 'subscription_id'});

  return DataSheet;
};
