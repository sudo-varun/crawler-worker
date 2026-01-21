const {Model} = require('sequelize');

class PeopleSearchSite extends Model {
}

module.exports = (sequelize, Sequelize) => {
  PeopleSearchSite.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    name: {
      type: Sequelize.STRING
    },
    domain: {
      type: Sequelize.STRING
    },
    icon: {
      type: Sequelize.STRING
    },
    active: {
      type: Sequelize.BOOLEAN
    },
    crawling_enabled: {
      type: Sequelize.BOOLEAN
    },
    crawling_paused: {
      type: Sequelize.BOOLEAN
    },
    auto_email_confirmation: {
      type: Sequelize.BOOLEAN
    },
    optout_paused: {
      type: Sequelize.BOOLEAN
    },
    url: {
      type: Sequelize.STRING
    },
    optout_url: {
      type: Sequelize.STRING
    },
    order: {
      type: Sequelize.INTEGER
    },
    parent_id: {
      type: Sequelize.INTEGER
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'people_search_site',
    tableName: 'people_search_sites',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return PeopleSearchSite;
};
