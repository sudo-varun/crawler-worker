const {Model} = require('sequelize');
const _ = require('lodash');

class RateControl extends Model {
}

module.exports = (sequelize, Sequelize) => {
  RateControl.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    name: {
      type: Sequelize.STRING
    },
    last_run: {
      type: Sequelize.TIME
    },
    tokens: {
      type: Sequelize.INTEGER,
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'rate_control',
    tableName: 'rate_controls',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return RateControl;
};
