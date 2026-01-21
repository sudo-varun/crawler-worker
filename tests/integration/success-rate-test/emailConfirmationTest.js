const BaseTest = require("./baseTest");
const EmailConfirmWorker = require("../../../workers/email_confirm_worker");
const { createEmailConfirmationMock } = require("./model-mocks");

class EmailConfirmationTest extends BaseTest {
  constructor(testConfig, options = {}) {
    super(testConfig, options);
    this.testConfig = testConfig["emailconfirm"];
    this.worker = new EmailConfirmWorker();
    this.retries = 1;
  }

  async setupDatabase() {
    await super.setupDatabase();
    this.db["email_confirmations"] = createEmailConfirmationMock(this.dbMock, this.site);
  }

  enqueueJob(testCase) {
    this.db.email_confirmations.$queueResult(
      this.db.email_confirmations.build({
        id: 1,
        people_search_site_id: 1,
        num_results: 0,
        last_error: null,
        crawl_id: 1,
        status: "pending",
        retries: 0,
        testContext: true,
        verify_link: testCase.url,
        email: "test@deleteme.com",
        subject: "Information control",
        link_pattern: "/confirm_request",
        success_pattern: "Your information control request has been confirmed|Request is already confirmed",
        browser: true,
      }),
    );
  }

  getJob() {
    return this.db.email_confirmations.findByPk(1);
  }
}

module.exports = EmailConfirmationTest;
