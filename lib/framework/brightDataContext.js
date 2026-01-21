const CaptchaTypes = Object.freeze({
  CloudFlare: "cf_challenge",
  ReCaptcha: "usercaptcha",
  HCaptcha: "hcaptcha",
  DataDome: "new_geetest_captcha",
});

const CaptchaEvents = new Map([
  ["Captcha.solveFinished", (context) => { return async (params) => await context.captchaSolved(params) }],
  ["Captcha.solveFailed", (context) => { return async (params) => await context.captchaFailed(params) }],
  ["Captcha.detected", (context) => { return async (params) => await context.captchaDetected(params) }],
]);

class BrightDataContext {
  constructor(logger) {
    this.logger = logger;
    this.events = [];
    this.unsolved = {};
    this.failed = {};

    Object.keys(CaptchaTypes).forEach((key) => {
      this.unsolved[CaptchaTypes[key]] = [];
      this.failed[CaptchaTypes[key]] = [];
    });
    this.failed['undefined'] = [];
  }

  async captchaSolved(params) {
    this.logger.debug(`captchaSolved: ${JSON.stringify(params)}`);
    this.unsolved[params.type].pop();
    this.events.push({ type: 'solved', params });
  }

  async captchaFailed(params) {
    this.logger.debug(`captchaFailed: ${JSON.stringify(params)}`);
    let type = params.error.split('_')[2];
    if (type === 'cf') {
      type = CaptchaTypes.CloudFlare;
    }

    if (!this.failed[type]) {
      this.failed['undefined'].push(params);
    } else {
      this.failed[type].push(params);
    }

    this.events.push({ type: 'failed', params });
  }

  async captchaDetected(params) {
    this.logger.debug(`captchaDetected: ${JSON.stringify(params)}`);
    if (!this.unsolved[params.type]) {
      this.unsolved[params.type] = [];
    }
    this.unsolved[params.type].push(params);
    this.events.push({ type: 'detected', params });
  };

  hasUnsolved(type) {
   return this.unsolved[type]?.length > 0;
  }

  hasFailed(type) {
    return this.failed[type]?.length > 0 || this.failed['undefined']?.length > 0;
  }

  static async create(page, logger) {
    const context = new BrightDataContext(logger);
    await this.initClient(context, page);
    page.brightDataContext = context;

    return context;
  }

  static async initClient(context, page) {
    const client = await page.target().createCDPSession();

		client.on('Captcha.solveFinished', context.captchaSolved.bind(context));
		client.on('Captcha.solveFailed', context.captchaFailed.bind(context));
		client.on("Captcha.detected", context.captchaDetected.bind(context));

    context.client = client;
  }

  async off() {
		this.client.removeAllListeners('Captcha.solveFinished');
		this.client.removeAllListeners('Captcha.solveFailed');
		this.client.removeAllListeners('Captcha.detected');
  }
}

module.exports = { BrightDataContext, CaptchaTypes, CaptchaEvents };