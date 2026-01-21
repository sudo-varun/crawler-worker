const dbConfig = require("../config/db.js");

const Sequelize = require("sequelize");
const logger = require("../lib/logger");
const sequelize = new Sequelize(dbConfig.DB, dbConfig.USER, dbConfig.PASSWORD, {
  host: dbConfig.HOST,
  port: dbConfig.PORT,
  dialect: dbConfig.dialect,

  pool: {
    max: dbConfig.pool.max,
    min: dbConfig.pool.min,
    acquire: dbConfig.pool.acquire,
    idle: dbConfig.pool.idle,
  },
});

const db = {};
module.exports = db;

db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.subscriptions = require("./subscription.js")(sequelize, Sequelize);
db.data_sheets = require("./data_sheet.js")(sequelize, Sequelize);
db.reports = require("./report.js")(sequelize, Sequelize);
db.regions = require("./region.js")(sequelize, Sequelize);
db.users = require("./user.js")(sequelize, Sequelize);
db.people_search_sites = require("./people_search_site.js")(sequelize, Sequelize);
db.crawl = require("./crawl.js")(sequelize, Sequelize);
db.crawl_queries = require("./crawl_query.js")(sequelize, Sequelize);
db.crawl_listings = require("./crawl_listing.js")(sequelize, Sequelize);
db.report_listings = require("./report_listing.js")(sequelize, Sequelize);
db.listing_optouts = require("./listing_optout.js")(sequelize, Sequelize);
db.email_confirmations = require("./email_confirmation.js")(sequelize, Sequelize);
db.proxy_performances = require("./proxy_performances.js")(sequelize, Sequelize);
db.proxies = require("./proxy.js")(sequelize, Sequelize);
db.site_proxy_settings = require("./site_proxy_setting.js")(sequelize, Sequelize);
db.optout_verifications = require("./optout_verification.js")(sequelize, Sequelize);
db.operator_metadata = require("./operator_metadata")(sequelize, Sequelize);
db.incoming_phone = require("./incoming_phone")(sequelize, Sequelize);
db.rate_controls = require("./rate_control.js")(sequelize, Sequelize);
db.apify_jobs = require("./apify_job")(sequelize, Sequelize);
db.third_party_accounts = require("./third_party_account")(sequelize, Sequelize);
db.cache_removals = require("./cache_removal")(sequelize, Sequelize);
db.names = require("./name")(sequelize, Sequelize);
db.captcha_metrics = require("./captcha_metric")(sequelize, Sequelize);
db.global_settings = require("./global_setting.js")(sequelize, Sequelize);
db.comment = require("./comment.js")(sequelize, Sequelize);

async function authenticate() {
  try {
    await db.sequelize.authenticate();
    logger.debug("Database connection has been established successfully.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
}

authenticate();
