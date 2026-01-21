const {sleep} = require("../utils");
const axios = require("axios");
const qs = require("qs");
const logger = require("../logger");

class AzCaptchaSolver {
  async getRecaptchaV2Token(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using AzCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('http://azcaptcha.com/in.php', qs.stringify({
        key: process.env.AZCAPTCHA_KEY, method: 'userrecaptcha',
        googlekey: site_key, pageurl: url, json: 1
      }))).data;

      _logger.debug("AzCaptcha start response ", res)
      if (res && res.status == 1 && res.request) {
        let task_id = res.request;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.get('http://azcaptcha.com/res.php?' + qs.stringify({
            key: process.env.AZCAPTCHA_KEY, action: 'get',
            id: task_id, json: 1
          }))).data;
          _logger.debug("AzCaptcha poll", task_id, "response ", res);
          if (res && res.status == 1) {
            return res.request;
          }
          if (res && res.request == 'CAPCHA_NOT_READY') {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in AzCaptcha ", e.message);
    }

    return null;
  }

  async getHCaptchaToken(site_key, url, _logger = logger) {
    _logger.debug("Solving hcaptcha using AzCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('http://azcaptcha.com/in.php', qs.stringify({
        key: process.env.AZCAPTCHA_KEY, method: 'hcaptcha',
        sitekey: site_key, pageurl: url, json: 1
      }))).data;

      _logger.debug("hcaptcha AzCaptcha start response ", res)
      if (res && res.status == 1 && res.request) {
        let task_id = res.request;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.get('http://azcaptcha.com/res.php?' + qs.stringify({
            key: process.env.AZCAPTCHA_KEY, action: 'get',
            id: task_id, json: 1
          }))).data;
          _logger.debug("hcaptcha AzCaptcha poll", task_id, "response ", res);
          if (res && res.status == 1) {
            return res.request;
          }
          if (res && res.request == 'CAPCHA_NOT_READY') {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in AzCaptcha ", e.message);
    }

    return null;
  }
}

module.exports = AzCaptchaSolver;
