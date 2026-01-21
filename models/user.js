const {Model, Op} = require('sequelize');
const _ = require('lodash');
const logger = require("../lib/logger");
var context = require('cls-hooked').getNamespace('context');

class User extends Model {
}


module.exports = (sequelize, Sequelize) => {
  User.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    email: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    region_id: {
      type: Sequelize.INTEGER,
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'user',
    tableName: 'users',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  User.belongsTo(sequelize.models.region, {foreignKey: 'region_id'});

  return User;
};
