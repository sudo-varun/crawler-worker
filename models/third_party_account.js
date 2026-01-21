const {Model} = require('sequelize');

class ThirdPartyAccount extends Model {
  get country() {
    return this.user?.region?.code ?? null;
  }
}

module.exports = (sequelize, Sequelize) => {
  ThirdPartyAccount.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    type: {
      type: Sequelize.STRING
    },
    email: {
      type: Sequelize.STRING
    },
    password: {
      type: Sequelize.STRING
    },
    active: {
      type: Sequelize.BOOLEAN
    },
    user_id: {
      type: Sequelize.INTEGER
    },
    last_failure_at: {
      type: Sequelize.TIME
    },
    num_success: {
      type: Sequelize.INTEGER
    },
    last_success_at: {
      type: Sequelize.TIME
    },
    num_failures: {
      type: Sequelize.INTEGER
    },
    last_error: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    },
  }, {
    sequelize,
    modelName: 'third_party_account',
    tableName: 'third_party_accounts',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  ThirdPartyAccount.belongsTo(sequelize.models.user, {foreignKey: 'user_id'});

  return ThirdPartyAccount;
};
