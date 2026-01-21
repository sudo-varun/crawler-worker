const {Model} = require('sequelize');

class CacheRemoval extends Model {
  getParam(key, defaultValue = null) {
    const param = JSON.parse(this.params);
    return param[key] || defaultValue;
  }
  getSite() {
    return this.people_search_site;
    return null;
  }
}

module.exports = (sequelize, Sequelize) => {
  CacheRemoval.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    type: {
      type: Sequelize.STRING
    },
    report_listing_id: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    advisor_id: {
      type: Sequelize.INTEGER
    },
    url: {
      type: Sequelize.STRING
    },
    text_on_page: {
      type: Sequelize.STRING
    },
    retries: {
      type: Sequelize.INTEGER
    },
    attempts: {
      type: Sequelize.INTEGER
    },
    status: {
      type: Sequelize.STRING
    },
    third_party_account_id: {
      type: Sequelize.INTEGER
    },
    submitted_at: {
      type: Sequelize.TIME
    },
    verify_on: {
      type: Sequelize.TIME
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
    params: {
      type: Sequelize.TEXT
    },
  }, {
    sequelize,
    modelName: 'cache_removal',
    tableName: 'cache_removals',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  CacheRemoval.belongsTo(sequelize.models.report_listing, {foreignKey: 'report_listing_id'});
  CacheRemoval.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});
  CacheRemoval.belongsTo(sequelize.models.third_party_account, {foreignKey: 'third_party_account_id'});

  return CacheRemoval;
};
