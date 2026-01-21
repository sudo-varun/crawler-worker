const {sleep} = require("../utils");
const axios = require("axios");
const qs = require('qs');
const logger = require("../logger");

class DeathByCaptchaSolver {
  async getRecaptchaV2Token(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using DeathByCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('http://api.dbcapi.me/api/captcha', qs.stringify({
        authtoken: process.env.DBC_TOKEN, type: 4,
        token_params: JSON.stringify({
          googlekey: site_key,
          pageurl: url
        })
      }))).data;

      _logger.debug("DeathByCaptcha start response ", res)
      if (res && res.status == 0) {
        let task_id = res.captcha;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.get('http://api.dbcapi.me/api/captcha/' + task_id + '?' + qs.stringify({authtoken: process.env.DBC_TOKEN}))).data;
          _logger.debug("DeathByCaptcha poll", task_id, "response ", res);
          if (res && res.status == 0 && res.is_correct && res.text) {
            return res.text;
          } else {
            delay = 10;
            retries = retries - 1;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in DeathByCaptcha ", e.message);
    }

    return null;
  }

  async getHCaptchaToken(site_key, url, _logger = logger) {
    _logger.debug("Solving hcaptcha using DeathByCaptcha " + site_key + " " + url)
    try {
      let res = (await axios.post('http://api.dbcapi.me/api/captcha', qs.stringify({
        authtoken: process.env.DBC_TOKEN, type: 7,
        token_params: JSON.stringify({
          googlekey: site_key,
          pageurl: url
        })
      }))).data;

      _logger.debug("hcaptcha DeathByCaptcha start response ", res)
      if (res && res.status == 0) {
        let task_id = res.captcha;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.get('http://api.dbcapi.me/api/captcha/' + task_id + '?' + qs.stringify({authtoken: process.env.DBC_TOKEN}))).data;
          _logger.debug("hcaptcha DeathByCaptcha poll", task_id, "response ", res);
          if (res && res.status == 0 && res.is_correct && res.text) {
            return res.text;
          } else {
            delay = 10;
            retries = retries - 1;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in hcaptcha DeathByCaptcha ", e.message);
    }

    return null;
  }
}

module.exports = DeathByCaptchaSolver;
