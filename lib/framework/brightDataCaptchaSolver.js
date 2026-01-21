function applyBrightDataSolver(solver, settings, logger, utilities, context) {
  if (!context) {
    return;
  }

  const { CaptchaTypes } = require("./brightDataContext");
  const solverMethods = new Map([
    ['turnstile', { method: 'passCloudflare', type: CaptchaTypes.CloudFlare }],
    ['recaptcha', { method: 'solveRecaptchaV2Token', type: CaptchaTypes.ReCaptcha }],
    ['datadome', { method: 'passDataDome', type: CaptchaTypes.DataDome }],
  ]);

  const waitUntilSolved = async (type, options) => {
    let retries = options?.retries ?? 60;
    const throwException = options?.throwException ?? false;

    try {
      for (let i = 0; i < retries; i++) {
        logger.debug(`trying to solve ${type} for ${i + 1} time`);
        if (!context.hasUnsolved(type)) {
          return true;
        }

        if (context.hasFailed(type)) {
          return false;
        }

        await utilities.sleep(2000);
      }
    } catch (e) {
      logger.debug(e);
    }

    const solved = !context.hasUnsolved(type);

    if (!solved && throwException) {
      throw new Error('Failed to bypass cloudflare');
    }

    return solved;
  }

  for (let [key, value] of solverMethods) {
    if (settings[key] === 'bright-data') {
      solver[value.method] = async (options) => {
        try {
          logger.debug(`Started ${key} solving`);
          const result = await waitUntilSolved(value.type, options);
          logger.debug(`Finished ${key} solving with the result = ${result}`);
          return result;
        } catch (e) {
          logger.debug(`${value.method}: ${e}`);
        }
      }
    }
  }
}

module.exports = { applyBrightDataSolver };