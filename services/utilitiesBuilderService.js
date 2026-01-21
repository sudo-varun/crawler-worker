const fs = require("fs");
const Storage = require("../lib/storage");
const { sleep } = require("../lib/utils");
const { applyBrightDataSolver } = require("../lib/framework/brightDataCaptchaSolver");

class UtilitiesBuilderService {
  BrightData = 'bright-data';
  CaptchaTypes = ['turnstile', 'hcaptcha', 'recaptcha', 'datadome'];

  constructor(site, logger, services, options = { screenshots: false }) {
    this.site = site;
    this.logger = logger;
    this.emailService = services.emailService;
    this.packageService = services.packageService;
    this.memcachedService = services.memcachedService;
    this.captchaMetricsService = services.captchaMetricsService;
    this.dbService = services.db;
    this.options = options;
    this.path = this.options?.path ?? (process.env.PATH_SCREENSHOT ?? '/tmp/screenshots');
  }

  async build(operation) {
    const { Utilities } = await this.packageService.getRootPackageByName('common');
    const { CaptchaSolver } = await this.packageService.getRootPackageByName("captcha-solvers");
    const { GoogleSearch } = await this.packageService.getRootPackageByName('utils');
    const storage = new Storage();

    let utilities = new Utilities(this.getSaveScreenshot(),
      storage.pushData.bind(storage),
      async (msec) => { await sleep(msec / 1000) },
      storage.setValue.bind(storage));

    utilities.storage = storage;
    utilities.getValue = storage.getValue.bind(storage);

    utilities.getCaptchaSolver = (page, logger) => { return new CaptchaSolver(page, logger, utilities, { ReCaptchaV2: { solver: 'CapmonsterSolver' } }); };
    utilities.getCaptchaSolver.bind(utilities);
    utilities.path = this.path;

    const memcachedService = this.memcachedService;
    const dbService = this.dbService;
    const services = {
      memcachedService, dbService
    }
    utilities.captchaMetricsService = this.captchaMetricsService;
    utilities.getGoogleSearch = (page, logger) => { return new GoogleSearch(page, logger, services); };

    await this.applyConfig(utilities, operation);

    return utilities;
  }

  async applyConfig(utilities, operation) {
    const solverSettings = await this.getSolverSettings(operation);

    if (!solverSettings) {
      return;
    }

    const { CaptchaSolver } = await this.packageService.getRootPackageByName("captcha-solvers");
    utilities.getCaptchaSolver = (page, logger) => {
      let solver = { page, logger, utilities };
      if (solverSettings.onlyBrightData !== true) {
        solver = new CaptchaSolver(page, logger, utilities, { ReCaptchaV2: { solver: 'CapmonsterSolver' } });
        solver.passDataDome = async (options) => true;
        solver.passCloudflare = async (options) => true;
      }

      applyBrightDataSolver(solver, solverSettings, logger, utilities, page.brightDataContext);

      return solver;
    };
    utilities.getCaptchaSolver.bind(utilities);
  }

  async getSolverSettings(operation) {
    const config = await this.packageService.getOperationConfig({ name: this.site.name, operation });
    const settings = config?.captchaSolver ?? null;

    if (!settings) {
      return null;
    }

    let result;
    if (typeof settings === 'string') {
      result = {};
      this.CaptchaTypes.forEach(type => {
        result[type] = settings;
      });
    } else {
      result = settings;
    }

    result.onlyBrightData = !this.CaptchaTypes.find(type => result[type] !== this.BrightData);

    return result;
  }

  getSaveScreenshot() {
    if (!this.options || !this.options.screenshots) {
      return async (page, filename) => { };
    }

    const screenshotEmails = process.env.SCREENSHOTS_EMAILS ? JSON.parse(process.env.SCREENSHOTS_EMAILS) : {};

    const emails = screenshotEmails[this.site.name.toLowerCase().replace(/\s/g, '')];

    if (emails && this.emailService) {
      const sendScreenshot = async (page, filename) => {
        await this.emailService.sendScreenshot(page, filename, emails);
      };

      return sendScreenshot.bind(this);
    }

    return this.save_screenshot.bind(this);
  }

  async save_screenshot(page, filename) {
    if (!fs.existsSync(this.path)) {
      fs.mkdirSync(this.path);
    }

    await page.screenshot({ path: this.path + '/' + filename, type: 'jpeg' });
  }
}

module.exports = UtilitiesBuilderService;
