const {Model} = require('sequelize');

class ReportListing extends Model {
  async getCrawlQuery() {
    if (this.crawl_listing_id) {
      const crawlListing = await this.getCrawl_listing();
      const crawlQuery = await crawlListing.getCrawl_query();
      return crawlQuery;
    }
    return null;
  }
}

module.exports = (sequelize, Sequelize) => {
  ReportListing.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    report_id: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    operator_id: {
      type: Sequelize.INTEGER
    },
    status: {
      type: Sequelize.STRING
    },
    found: {
      type: Sequelize.BOOLEAN
    },
    url: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    },
    name: {
      type: Sequelize.STRING
    },
    comments: {
      type: Sequelize.STRING
    },
    unique_id: {
      type: Sequelize.STRING
    },
    crawl_listing_id: {
      type: Sequelize.INTEGER
    }
  }, {
    sequelize,
    modelName: 'report_listing',
    tableName: 'report_listings',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  ReportListing.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});
  ReportListing.belongsTo(sequelize.models.report, {foreignKey: 'report_id'});
  ReportListing.belongsTo(sequelize.models.crawl_listing, {foreignKey: 'crawl_listing_id'});

  return ReportListing;
};
