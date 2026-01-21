const {sleep} = require("../utils");
const axios = require("axios");
const logger = require("../logger");
var context = require('cls-hooked').getNamespace('context');

class AntiCaptchaSolver {
  async getRecaptchaV2Token(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using AntiCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('https://api.anti-captcha.com/createTask',{
        clientKey: process.env.ANTI_CAPTCHA_KEY,
        task: {
          type: "NoCaptchaTaskProxyless",
          websiteKey: site_key, websiteURL: url
        }
      })).data;

      _logger.debug("AntiCaptcha start response ", res)
      if (res && res.errorId == '0') {
        let task_id = res.taskId;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.post('https://api.anti-captcha.com/getTaskResult?', {
            clientKey: process.env.ANTI_CAPTCHA_KEY,
            taskId: task_id
          })).data;
          _logger.debug("AntiCaptcha poll", task_id, "response", res);
          if (res && res.status == 'ready') {
            return res.solution.gRecaptchaResponse
          }
          if (res && res.status == 'processing') {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in AntiCaptcha ", e.message);
    }

    return null;
  }

  async getHCaptchaToken(site_key, url, _logger = logger) {
    _logger.debug("Solving hcaptcha using AntiCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('https://api.anti-captcha.com/createTask',{
        clientKey: process.env.ANTI_CAPTCHA_KEY,
        task: {
          type: "HCaptchaTaskProxyless",
          websiteKey: site_key, websiteURL: url
        }
      })).data;

      _logger.debug("hcaptcha AntiCaptcha start response ", res)
      if (res && res.errorId == '0') {
        let task_id = res.taskId;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.post('https://api.anti-captcha.com/getTaskResult?', {
            clientKey: process.env.ANTI_CAPTCHA_KEY,
            taskId: task_id
          })).data;
          _logger.debug("hcaptcha AntiCaptcha poll", task_id, "response", res);
          if (res && res.status == 'ready') {
            return res.solution.gRecaptchaResponse
          }
          if (res && res.status == 'processing') {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in hcaptcha AntiCaptcha ", e.message);
    }

    return null;
  }
}

module.exports = AntiCaptchaSolver;
