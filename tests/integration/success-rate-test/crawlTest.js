const BaseTest = require("./baseTest");
const CrawlSiteWorker = require("../../../workers/crawl_site_worker");
const { createCrawlQueryMock } = require("./model-mocks");

class CrawlTest extends BaseTest {
  constructor(testConfig, options = {}) {
    super(testConfig, options);
    this.testConfig = testConfig["scrape"];
    this.worker = new CrawlSiteWorker();
  }

  async setupDatabase() {
    await super.setupDatabase();
    this.db["crawl_queries"] = createCrawlQueryMock(this.dbMock, this.site);
  }

  enqueueJob(testCase) {
    this.db.crawl_queries.$queueResult(
      this.db.crawl_queries.build({
        id: 1,
        url: testCase.url,
        people_search_site_id: 1,
        num_results: 0,
        last_error: null,
        crawl_id: 1,
        status: "pending",
        retries: 0,
        testContext: true,
      }),
    );
  }

  getJob() {
    return this.db.crawl_queries.findByPk(1);
  }
}

module.exports = CrawlTest;
