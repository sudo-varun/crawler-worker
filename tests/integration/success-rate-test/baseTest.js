const SequelizeMock = require("sequelize-mock");
require("dotenv").config();
const logger = require("../../../lib/logger");
const ServiceProvider = require("../../../services/serviceProvider");
const BaseWorker = require("../../../workers/base_worker");
const setProxy = require("./model-mocks/setProxy");
const { createProxySettingsMock } = require("./model-mocks");
const printReport = require("./printReport");
const PackageService = require("../../../services/package-services/packageService");

class BaseTest {
  constructor(testConfig, options = {}) {
    this.dbMock = new SequelizeMock();
    this.retries = options.retries || 1;
    this.parallel_exec = options.parallel || false;
    this.site = testConfig["site"];
    this.optoutUrl = testConfig["optout_url"];
  }

  async getChalk() {
    const chalk = (await import("chalk")).default;
    return chalk;
  }

  async queueProxySettings(db, proxyConfig) {
    const proxConfig = setProxy(proxyConfig.name, proxyConfig.browser);
    db.site_proxy_settings.$queueResult(db.site_proxy_settings.build(proxConfig));
  }

  async setupDatabase() {
    this.db = {
      site_proxy_settings: createProxySettingsMock(this.dbMock),
      proxy_performances: {
        save_proxy_metrics: async () => {},
      },
    };
    ServiceProvider.getDatabase = () => this.db;
    BaseWorker.getDbClient = () => this.db;
    BaseWorker.prototype.updateVisibilityTimeout = () => null;
    await this.queueProxySettings(this.db, this.testConfig.proxy);
  }

  async processTestCase(testCase) {
    this.enqueueJob(testCase);
    const result = { url: testCase.url, success: false };
    const chalk = await this.getChalk();

    const message = { MessageId: 1 };
    this.job = await this.getJob();

    this.worker.addFacadeToJob(this.job, message);
    this.worker.sqs = {
      sendMessage: async () => {},
    };

    if (testCase.input) {
      PackageService.prototype.generateInput = async () => testCase.input;
    }

    try {
      const success = await this.worker.processMessage(this.job, message, this.logger);
      result.success = success;
      result.error = null;
    } catch (error) {
      logger.error(chalk.red(`ERROR: ${testCase.url} - ${error.message}`));
      result.error = error.message;
    }

    return result;
  }

  async runTests() {
    await this.setupDatabase();

    let results = [];

    if (this.parallel_exec) {
      results = await Promise.all(
        this.testConfig.cases.flatMap((testCase) =>
          Array.from({ length: this.retries }, () => this.processTestCase(testCase)),
        ),
      );
    } else {
      for (const testCase of this.testConfig.cases) {
        for (let i = 0; i < this.retries; i++) {
          const result = await this.processTestCase(testCase);
          results.push(result);
        }
      }
    }

    await printReport(results, this.testConfig, this.logger);

    return results;
  }
}

module.exports = BaseTest;
