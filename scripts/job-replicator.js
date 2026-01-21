const dotenv = require("dotenv").config();
const log4js = require("log4js");
const { Sequelize, QueryTypes } = require("sequelize");
const { program, Option } = require("commander");

log4js.configure({
  appenders: {out: {type: "stdout", layout: {type: "colored"}}},
  categories: {default: {appenders: ["out"], level: "info"}}
});
const logger = log4js.getLogger();

/**
 * 
 */
class DatabaseController {
  /**
   * 
   * @param {Sequelize} db 
   * @param {log4js.Logger} logger 
   */
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  /**
   * 
   * @param {Object} conf 
   * @returns {Sequelize}
   */
  static async connect(conf) {
    const sequelize = new Sequelize(
      conf.name,
      conf.username,
      conf.password,
      {
        host: conf.host, 
        port: conf.port,
        dialect: conf.dialect,
        logging: msg => logger.debug(msg)
      });
  
    try {
      await sequelize.authenticate();
      logger.info(`connected to db ${conf.host}/${conf.name}`);
      return sequelize;
    } catch (err) {
      logger.error(err.stack);
      logger.debug(conf);
    }
    return null;
  }

  /**
   * 
   * @param {String} tableName 
   * @param {Object} params 
   * @param {Number} limit 
   * @returns {Object[]}
   */
  async fetchRows(tableName, params, limit = 25) {
    try {
      const queryParams = [];
      for (const column of Object.keys(params)) {
        queryParams.push(`${column} = :${column}`);
      }
      const sql = `SELECT * FROM ${tableName} WHERE ${queryParams.join(' AND ')} LIMIT ${limit}`;
      // this.logger.debug(sql);
      const results = await this.db.query(sql, {
        replacements: params,
        type: QueryTypes.SELECT
      });
      return results;
    } catch (err) {
      this.logger.error(err.stack);
    }
    return [];
  }

  /**
   * 
   * @param {String} tableName 
   * @param {Object} params 
   * @returns {Object}
   */
  async fetchRow(tableName, params) {
    try {
      const results = await this.fetchRows(tableName, params, 1);
      return results?.pop();
    } catch (err) {
      this.logger.error(err.stack);
    }
    return null;
  }

  /**
   * 
   * @param {String} tableName 
   * @param {Object} data 
   * @param {Transaction} transaction 
   * @returns {Number[]}
   */
  async insertRow(tableName, data, transaction) {
    try {
      delete data.id;
      if (this.now && data.updated_at) {
        data.updated_at = this.now;
      }
      const queryColumns = Object.keys(data).map(item => `\`${item}\``);
      const queryValues = [];
      for (const column of Object.keys(data)) {
        queryValues.push(`:${column}`);
      }
      const sql = `INSERT INTO ${tableName} (${queryColumns.join(", ")}) VALUES (${queryValues.join(",")})`;
      const result = await this.db.query(sql, {
        replacements: data,
        type: QueryTypes.INSERT,
        transaction: transaction
      });
      this.logger.debug(result);
      return result;
    } catch (err) {
      this.logger.error(err.message);
      this.logger.error(err.stack);
      if (err.errors) {
        this.logger.error(err.errors);
      }
      this.logger.debug(data);
    }
    return [null, 0];
  }

  /**
   * 
   * @param {String} tableName 
   * @param {Object[]} dataRows 
   * @param {Transaction} transaction 
   * @returns {Number[]}
   */
  async insertRows(tableName, dataRows, transaction) {
    try {
      if (!dataRows.length) {
        return [null, 0];
      }
      delete dataRows[0].id;
      const queryColumns = Object.keys(dataRows[0]);
      const values = [];
      const replacements = [];
      for (const data of dataRows) {
        const vals = [];
        if (this.now && data.updated_at) {
          data.updated_at = this.now;
        }
        for (const col of queryColumns) {
          vals.push('?');
          replacements.push(data[col]);
        }
        values.push(`(${vals.join(',')})`);
      }

      const sql = `INSERT INTO ${tableName} (${queryColumns.join(", ")}) VALUES ${values.join(', ')}`;
      const result = await this.db.query(sql, {
        replacements: replacements,
        type: QueryTypes.INSERT,
        transaction: transaction
      });
      this.logger.debug(result);
      return result;
    } catch (err) {
      this.logger.error(err.stack);
      this.logger.warn(dataRows);
    }
    return [null, 0];
  }

  /**
   * 
   * @param {String} tableName 
   * @param {Object} data 
   * @param {Number} rowId 
   * @param {Transaction} transaction 
   * @returns {Number[]}
   */
  async updateRow(tableName, data, rowId, transaction) {
    try {
      delete data.id;
      if (this.now && data.updated_at) {
        data.updated_at = this.now;
      }
      const updateColumns = [];
      for (const column of Object.keys(data)) {
        updateColumns.push(`${column} = :${column}`);
      }
      const sql = `UPDATE ${tableName} SET ${updateColumns.join(", ")} WHERE id = ${rowId}`;
      const result = await this.db.query(sql, {
        replacements: data,
        type: QueryTypes.UPDATE,
        transaction: transaction
      });
      this.logger.debug(result);
      return result;
    } catch (err) {
      this.logger.error(err.message);
      this.logger.error(err.stack);
      this.logger.debug(data);
    }
    return [null, 0];
  }

}


/**
 * 
 */
class JobReplicator {

  /**
   * 
   * @param {log4js.Logger} logger 
   * @param {DatabaseController} srcDB 
   * @param {DatabaseController} destDB
   */
  constructor(logger, srcDB, destDB) {
    this.logger = logger;
    this.srcDB = srcDB;
    this.destDB = destDB;
  }

  datasheetTables = ["names", "ages", "addresses", "phones", "emails"];

  /**
   * copy data from tables:
   * - crawl_queries
   * - crawls
   * - datasheet
   * @param {Number} jobId 
   * @param {Object} options
   * @returns {Number}
   */
  async run(jobId, options) {
    try {
      const jobData = await this.export(jobId, options.jobType);

      if (!jobData) {
        throw new Error("no job data to import");
      }

      const result = await this.import(jobData, options.jobType);

      if (!result) {
        this.logger.warn("failed to copy job");
      } else {
        this.logger.info(`Your new ${options.jobType} job id is: ${result}`);
      }
        
      return result;
    } catch (err) {
      this.logger.error(err.stack);
    }
    return null;
  }

  /**
   * 
   * @param {Number} jobId 
   * @param {String} jobType
   * @returns {Object}
   */
  async export(jobId, jobType = "crawl") {
    try {
      const result = {};
      
      let peopleSearchSiteId = -1;
      let datasheetId = -1;
      let subscriptionId = -1;

      if (jobType === "crawl") {
        result.crawlQuery = await this.srcDB.fetchRow("crawl_queries", {id: jobId});
        if (!result.crawlQuery) {
          throw new Error(`invalid job ${jobId}`);
        }
        this.logger.debug(result.crawlQuery);
  
        result.crawl = await this.srcDB.fetchRow("crawls", {id: result.crawlQuery.crawl_id});
        if (!result.crawl) {
          throw new Error(`crawl not found ${result.crawlQuery.crawl_id}`);
        }
        // this.logger.debug(result.crawl);
  
        peopleSearchSiteId = result.crawlQuery.people_search_site_id;
        datasheetId = result.crawl.datasheet_id;

        result.datasheet = await this.srcDB.fetchRow("data_sheets", {id: datasheetId});
        if (!result.datasheet) {
          throw new Error(`data sheet not found ${result.crawl.datasheet_id}`);
        }

        for (const datasheetTable of this.datasheetTables) {
          result[`datasheet_${datasheetTable}`] = await this.srcDB.fetchRows(datasheetTable, {data_sheet_id: datasheetId});
        }

        subscriptionId = result.datasheet?.subscription_id;

        // assume reports and subscriptions are one-to-one
        result.report = await this.srcDB.fetchRow("reports", {subscription_id: subscriptionId});
        
        
      } else if (jobType === "optout") {
        result.listingOptout = await this.srcDB.fetchRow("listing_optouts", {id: jobId});
        if (!result.listingOptout) {
          throw new Error(`invalid jobId ${jobId} ${jobType}`);
        }
        this.logger.debug(result.listingOptout);

        result.reportListing = await this.srcDB.fetchRow("report_listings", {id: result.listingOptout.report_listing_id});
        result.report = await this.srcDB.fetchRow("reports", {id: result.reportListing.report_id});
        result.crawlListing = await this.srcDB.fetchRow("crawl_listings", {id: result.reportListing.crawl_listing_id});
        
        result._crawl = await this.export(result.crawlListing.crawl_query_id, "crawl");

        peopleSearchSiteId = result.reportListing.people_search_site_id;
        subscriptionId = result.report.subscription_id;

      } else if (jobType === "verify") {
        result.optoutVerification = await this.srcDB.fetchRow("optout_verifications", {id: jobId});
        result._optout = await this.export(result.optoutVerification.listing_optout_id, "optout");

        result.report = result._optout.report;
        peopleSearchSiteId = result._optout.reportListing.people_search_site_id;
        subscriptionId = result._optout.report.subscription_id;

      } else {
        throw new Error(`unknown job type ${jobType}`);
      }

      result.peopleSearchSite = await this.srcDB.fetchRow("people_search_sites", {id: peopleSearchSiteId});
      result.subscription = await this.srcDB.fetchRow("subscriptions", {id: subscriptionId});
      result.order = await this.srcDB.fetchRow("orders", {id: result.subscription.order_id});
      result.plan = await this.srcDB.fetchRow("plans", {id: result.order.plan_id});
      result.user = await this.srcDB.fetchRow("users", {id: result.subscription.user_id});
      result.operator = await this.srcDB.fetchRow("users", {id: result.report.operator_id});

      return result;
    } catch (err) {
      this.logger.error(err.message);
      this.logger.error(err.stack);
    }
    return null;
  }

  /**
   * 
   * @param {Object} data 
   * @param {String} jobType
   * @returns {Number}
   */
  async import(data, jobType = "crawl") {
    try {
      const result = this.destDB.db.transaction(async (transaction) => {

        this.destDB.now = new Date().toISOString().slice(0, 19).replace("Y", "");

        let planId = 1;
        if (data.plan) {
          const plan = await this.destDB.fetchRow("plans", {code: data.plan.code});
          if (plan) {
            this.logger.debug(`found plan ${plan.id} with code ${data.plan.code}`);
            planId = plan.id;
          } else {
            [planId] = await this.destDB.insertRow("plans", data.plan, transaction);
            this.logger.info(`inserted plan ${planId}`);
          }
        }

        let peopleSearchSiteId = data.peopleSearchSite?.id;
        if (data.peopleSearchSite) {
          const peopleSearchSite = await this.destDB.fetchRow("people_search_sites", {domain: data.peopleSearchSite.domain});
          if (peopleSearchSite) {
            this.logger.debug(`found people search site ${peopleSearchSite.id} for domain ${data.peopleSearchSite.domain}`);
            peopleSearchSiteId = peopleSearchSite.id;
          } else {
            [peopleSearchSiteId] = await this.destDB.insertRow("people_search_sites", data.peopleSearchSite);
            this.logger.info(`inserted new people search ${peopleSearchSiteId} site for ${data.peopleSearchSite.domain}`);
          }
        }

        let userId = data.order.user_id;
        if (data.user) {
          const user = await this.destDB.fetchRow("users", {uid: data.user.uid});
          if (user) {
            this.logger.debug(`found user ${user.id} for uid ${data.user.uid}`);
            userId = user.id;
          } else {
            [userId] = await this.destDB.insertRow("users", data.user);
            this.logger.info(`inserted new user ${userId} for uid ${data.user.uid}`);
          }
        }

        let operatorId = data.operator?.id;
        if (data.operator) {
          const user = await this.destDB.fetchRow("users", {uid: data.operator.uid});
          if (user) {
            this.logger.debug(`found operator ${user.id} for uid ${data.operator.uid}`);
            operatorId = user.id;
          } else {
            [operatorId] = await this.destDB.insertRow("users", data.operator);
            this.logger.debug(`inserted new operator ${operatorId} for uid ${data.operator.uid}`);
          }
        }

        data.order.plan_id = planId;
        data.order.user_id = userId;
        const [orderId] = await this.destDB.insertRow("orders", data.order, transaction);
        if (!orderId) {
          throw new Error("failed to insert order");
        }
        this.logger.info(`inserted order ${orderId}`);

        data.subscription.order_id = orderId;
        data.subscription.user_id = userId;
        const [subscriptionId] = await this.destDB.insertRow("subscriptions", data.subscription, transaction);
        this.logger.info(`inserted subscription ${subscriptionId}`);

        data.report.subscription_id = subscriptionId;
        data.report.plan_id = planId;
        data.report.operator_id = operatorId;
        data.report.reviewer_id = null;
        data.report.original_operator_id = null;
        const [reportId] = await this.destDB.insertRow("reports", data.report, transaction);
        this.logger.info(`inserted report ${reportId}`);

        if (jobType === "crawl") {
          data.datasheet.subscription_id = subscriptionId;
          const [datasheetId] = await this.destDB.insertRow("data_sheets", data.datasheet, transaction);
          if (!datasheetId) {
            throw new Error("failed to insert datasheet");
          }
          this.logger.info(`inserted datasheet ${datasheetId}`);
  
          data.crawl.datasheet_id = datasheetId;
          data.crawl.operator_id = operatorId;
          const [crawlId] = await this.destDB.insertRow("crawls", data.crawl, transaction);
          this.logger.info(`inserted crawl ${crawlId}`);
  
          data.crawlQuery.crawl_id = crawlId;
          data.crawlQuery.people_search_site_id = peopleSearchSiteId;
          const [crawlQueryId] = await this.destDB.insertRow("crawl_queries", data.crawlQuery, transaction);
          if (!crawlQueryId) {
            throw new Error("failed to create crawl query");
          }
          this.logger.info(`inserted crawl query ${crawlQueryId}`);
  
          for (const datasheetTable of this.datasheetTables) {
            const datakey = `datasheet_${datasheetTable}`;
            if (data[datakey]) {
              const datasheetData = data[datakey].map(row => { return {...row, data_sheet_id: datasheetId} });
              const [ , rowsInserted] = await this.destDB.insertRows(datasheetTable, datasheetData, transaction);
              this.logger.info(`inserted ${rowsInserted} rows to ${datasheetTable}`);
            }
          }
  
          return crawlQueryId;

        } else if (jobType === "optout") {
          
          data.reportListing.report_id = reportId;
          data.reportListing.people_search_site_id = peopleSearchSiteId;
          data.reportListing.operator_id = operatorId;
          // data.reportListing.crawl_listing_id = crawlListingId;
          const [reportListingId] = await this.destDB.insertRow("report_listings", data.reportListing, transaction);
          if (!reportListingId) {
            throw new Error("failed to create report listing");
          }
          this.logger.info(`inserted report listing ${reportListingId}`);
          
          // FIXME insert crawl query data, linked to the crawl listing
          data.crawlListing.report_listing_id = reportListingId;
          data.crawlListing.people_search_site_id = peopleSearchSiteId;
          const [crawlListingId] = await this.destDB.insertRow("crawl_listings", data.crawlListing, transaction);
          if (!crawlListingId) {
            throw new Error("failed to create crawl listing");
          }
          this.logger.info(`inserted crawl listing ${crawlListingId}`);

          // update report listing, report_listings and crawl_listings link to each other??
          await this.destDB.updateRow("report_listings", {crawl_listing_id: crawlListingId}, reportListingId, transaction);

          data.listingOptout.report_listing_id = reportListingId;
          data.listingOptout.operator_id = operatorId;
          const [listingOptoutId] = await this.destDB.insertRow("listing_optouts", data.listingOptout, transaction);
          this.logger.info(`created listing optout ${listingOptoutId}`);

          return listingOptoutId;

        } else if (jobType === "verify") {
          data._optout.reportListing.report_id = reportId;
          data._optout.reportListing.people_search_site_id = peopleSearchSiteId;
          data._optout.reportListing.operator_id = operatorId;
          const [reportListingId] = await this.destDB.insertRow("report_listings", data._optout.reportListing, transaction);
          if (!reportListingId) {
            throw new Error("failed to create report listing");
          }
          this.logger.info(`inserted report listing ${reportListingId}`);

          data._optout.listingOptout.report_listing_id = reportListingId;
          data._optout.listingOptout.operator_id = operatorId;
          const [listingOptoutId] = await this.destDB.insertRow("listing_optouts", data._optout.listingOptout, transaction);
          this.logger.info(`inserted listing optout ${listingOptoutId}`);

          data.optoutVerification.listing_optout_id = listingOptoutId;
          const [optoutVerificationId] = await this.destDB.insertRow("optout_verifications", data.optoutVerification, transaction);
          if (!optoutVerificationId) {
            throw new Error("failed to create optout verification");
          }
          this.logger.info(`inserted optout verification ${optoutVerificationId}`);

          return optoutVerificationId;

        } else {
          throw new Error(`unknown job type ${jobType}`);
        }
      });

      return result;
      
    } catch (err) {
      this.logger.error(err.message);
      this.logger.error(err.stack);
    }

    return null;
  }
}

/**
 * 
 * @param {Number} jobId 
 * @param {Object} options 
 */
const main = async (jobId, options) => {
  
  logger.debug(options);

  if (options.logLevel) {
    logger.level = options.logLevel;
  }

  if (dotenv.error) {
    logger.warn(dotenv.error);
  }

  logger.info(`copying ${options.jobType} job ${jobId} from test db`);

  const srcDB = await DatabaseController.connect({
    host: process.env.TEST_DB_HOST,
    port: process.env.TEST_DB_PORT || 3306,
    name: process.env.TEST_DB_NAME || 'deleteme_platform',
    username: process.env.TEST_DB_USERNAME,
    password: process.env.TEST_DB_PASSWORD,
    dialect: process.env.TEST_DB_DIALECT || 'mysql'
  });

  if (!srcDB) {
    throw new Error("failed to connect to source database");
  }

  const destDB = await DatabaseController.connect({
    host: process.env.DEST_DB_HOST,
    port: process.env.DEST_DB_PORT || 3306,
    name: process.env.DEST_DB_NAME || 'deleteme_platform',
    username: process.env.DEST_DB_USERNAME,
    password: process.env.DEST_DB_PASSWORD,
    dialect: process.env.DEST_DB_DIALECT || 'mysql'
  });

  if (!destDB) {
    throw new Error("failed to connect to destination database");
  }

  const replicator = new JobReplicator(
    logger, 
    new DatabaseController(srcDB, logger), 
    new DatabaseController(destDB, logger));
  await replicator.run(jobId, options);

  await srcDB.close();
  await destDB.close();
};

const requiredEnvironmentVars = [
  "TEST_DB_HOST",
  "TEST_DB_USERNAME",
  "TEST_DB_PASSWORD",
  "DEST_DB_HOST",
  "DEST_DB_USERNAME",
  "DEST_DB_PASSWORD"
];

program
  .name("job-replicator")
  .description(`CLI tool to copy jobs from test database\nRequired Environment Variables:\n* ${requiredEnvironmentVars.join("\n* ")}`)
  .argument("<integer>", "job id")
  .addOption(new Option("-t, --job-type <type>", "type of job to copy", "crawl").choices(["crawl", "optout", "verify"]).default("crawl"))
  .addOption(new Option("-l, --log-level <level>", "set log level").choices(["fatal", "error", "info", "debug", "trace"]).default("info"))
  .action(main);
program.parse();