const {Model} = require('sequelize');

class ListingOptout extends Model {
  getParam(key, defaultValue = null) {
    const param = JSON.parse(this.params);
    return param[key] || defaultValue;
  }

  getSite() {
    if (this.report_listing) {
      return this.report_listing.people_search_site;
    }
    return null;
  }

  async getDatasheetDob() {
    if (this.report_listing) {
      const crawlQuery = await this.report_listing.getCrawlQuery();
      const dobString = await crawlQuery.getDatasheetDob();
      return dobString;
    }
    return null;
  }
}

module.exports = (sequelize, Sequelize) => {
  ListingOptout.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    report_listing_id: {
      type: Sequelize.INTEGER
    },
    optout_at: {
      type: Sequelize.TIME
    },
    operator_id: {
      type: Sequelize.INTEGER
    },
    status: {
      type: Sequelize.STRING
    },
    optout_confirmed_at: {
      type: Sequelize.TIME
    },
    type: {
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
    retries: {
      type: Sequelize.INTEGER
    },
    last_error: {
      type: Sequelize.STRING
    },
  }, {
    sequelize,
    modelName: 'listing_optout',
    tableName: 'listing_optouts',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  ListingOptout.belongsTo(sequelize.models.report_listing, {foreignKey: 'report_listing_id'});

  return ListingOptout;
};
