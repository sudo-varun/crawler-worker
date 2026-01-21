const {Model} = require('sequelize');

class CrawlQuery extends Model {
  getSite() {
    return this.people_search_site;
  }
  async getDatasheetNames() {

    const crawl = await this.getCrawl()

    const dataSheet = await crawl.getData_sheet();


    const names = await dataSheet.getNames()

    return names.map((name) => (name.first_name + " " + name.last_name).toLowerCase()).filter(Boolean);
  }
  async getDatasheetDob() {
    const crawl = await this.getCrawl()
    const dataSheet = await crawl.getData_sheet();
    const dobString = await dataSheet.dob;
    return dobString
  }
}

module.exports = (sequelize, Sequelize) => {
  CrawlQuery.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    crawl_id: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    url: {
      type: Sequelize.STRING
    },
    status: {
      type: Sequelize.STRING
    },
    retries: {
      type: Sequelize.INTEGER
    },
    num_results: {
      type: Sequelize.INTEGER
    },
    name: {
      type: Sequelize.STRING
    },
    address: {
      type: Sequelize.STRING
    },
    age: {
      type: Sequelize.INTEGER
    },
    phone: {
      type: Sequelize.STRING
    },
    params: {
      type: Sequelize.STRING
    },
    next_page_url: {
      type: Sequelize.STRING
    },
    debug: {
      type: Sequelize.STRING
    },
    time_taken: {
      type: Sequelize.INTEGER
    },
    recent_crawl: {
      type: Sequelize.BOOLEAN
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    },
    last_error: {
      type: Sequelize.STRING
    },
  }, {
    sequelize,
    modelName: 'crawl_query',
    tableName: 'crawl_queries',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  CrawlQuery.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});
  CrawlQuery.belongsTo(sequelize.models.crawl, {foreignKey: 'crawl_id'});

  return CrawlQuery;
};
