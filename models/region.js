const {Model} = require('sequelize');
const _ = require('lodash');

class Region extends Model {
}


module.exports = (sequelize, Sequelize) => {
  Region.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    name: {
      type: Sequelize.STRING
    },
    code: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    },
    timezone: {
      type: Sequelize.STRING
    },
  }, {
    sequelize,
    modelName: 'region',
    tableName: 'regions',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return Region;
};
