/**
 * @class CaptchaMetricsService
 * @description Service for captcha metrics, save data in database
 * @exports CaptchaMetricsService
 */
class CaptchaMetricsService {
  /**
   * @constructor
   * @param db
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Save captcha metrics
   * @param {string} status
   * @param {string} domain
   * @param {string} provider
   * @param {string} captcha_type
   * @returns {Promise<void>}
   */
  async #saveCaptchaMetrics(status, domain, provider, captcha_type) {
    await this.db.captcha_metrics.save_captcha_metrics(status, domain, provider, captcha_type);
  }

  /**
   * Save captcha metrics success
   * @param {object} data
   * @param {string} data.domain
   * @param {string} data.provider
   * @param {string} data.captcha_type
   * @returns {Promise<void>}
   */
  async captureSuccess(data) {
    await this.#saveCaptchaMetrics('success', data.domain, data.provider, data.captcha_type);
  }

  /**
   * Save captcha metrics failure
   * @param {object} data
   * @param {string} data.domain
   * @param {string} data.provider
   * @param {string} data.captcha_type
   * @returns {Promise<void>}
   */
  async captureFailed(data) {
    await this.#saveCaptchaMetrics('failure', data.domain, data.provider, data.captcha_type);
  }
}
module.exports = CaptchaMetricsService;
