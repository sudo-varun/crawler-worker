const BaseTest = require("./baseTest");
const OptoutSiteWorker = require("../../../workers/optout_site_worker");
const { createListingOptoutMock } = require("./model-mocks");

class OptoutTest extends BaseTest {
  constructor(testConfig, options = {}) {
    super(testConfig, options);
    this.testConfig = testConfig["optout"];
    this.worker = new OptoutSiteWorker();
    this.logger = this.worker.logger;
    this.logger.level = options.logLevel || "error";
    this.retries = 1;
  }

  async setupDatabase() {
    await super.setupDatabase();
    this.db["listing_optouts"] = createListingOptoutMock(this.dbMock, this.site, this.optoutUrl);
  }

  enqueueJob(testCase) {
    this.db.listing_optouts.$queueResult(
      this.db.listing_optouts.build({
        id: 1,
        report_lisitng_id: 1,
        status: "pending",
        last_error: null,
        params: JSON.stringify(testCase.params),
        retries: 0,
        type: "auto",
        dob: null,
      }),
    );
  }

  getJob() {
    return this.db.listing_optouts.findByPk(1);
  }
}

module.exports = OptoutTest;
