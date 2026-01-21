const { sleep } = require("../utils");
const axios = require("axios");
const qs = require("qs");
const logger = require("../logger");

class CaptchasIoSolver {
  async getRecaptchaV2Token(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using CaptchasIo " + site_key + " " + url);
    try {
      let res = (
        await axios.post(
          "https://api.captchas.io/in.php",
          qs.stringify({
            key: process.env.CAPTCHAS_IO_KEY,
            method: "userrecaptcha",
            googlekey: site_key,
            pageurl: url,
            json: 1,
          }),
        )
      ).data;

      _logger.debug("CaptchasIo start response ", res);
      if (res && res.status == 1 && res.request) {
        let task_id = res.request;
        let delay = 25,
          retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (
            await axios.get(
              "https://api.captchas.io/res.php?" +
                qs.stringify({
                  key: process.env.CAPTCHAS_IO_KEY,
                  action: "get",
                  id: task_id,
                  json: 1,
                }),
            )
          ).data;
          _logger.debug("CaptchasIo poll", task_id, "response ", res);
          if (res && res.status == 1) {
            if (res.request) {
              return res.request;
            } else {
              // let it retry again
              retries = retries - 1;
              continue;
            }
          }
          if (res && res.request == "CAPCHA_NOT_READY") {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      } else {
        _logger.debug("CaptchasIo failed ", res);
      }
    } catch (e) {
      _logger.debug("Exception in CaptchasIo ", e.message);
    }

    return null;
  }

  async getHCaptchaToken(site_key, url, _logger = logger) {
    _logger.debug("Solving hcaptcha using CaptchasIo " + site_key + " " + url);
    try {
      let res = (
        await axios.post(
          "https://api.captchas.io/in.php",
          qs.stringify({
            key: process.env.CAPTCHAS_IO_KEY,
            method: "hcaptcha",
            sitekey: site_key,
            pageurl: url,
            json: 1,
          }),
        )
      ).data;

      _logger.debug("hcaptcha CaptchasIo start response ", res);
      if (res && res.status == 1 && res.request) {
        let task_id = res.request;
        let delay = 25,
          retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (
            await axios.get(
              "https://api.captchas.io/res.php?" +
                qs.stringify({
                  key: process.env.CAPTCHAS_IO_KEY,
                  action: "get",
                  id: task_id,
                  json: 1,
                }),
            )
          ).data;
          _logger.debug("hcaptcha CaptchasIo poll", task_id, "response ", res);
          if (res && res.status == 1) {
            if (res.request) {
              return res.request;
            } else {
              // let it retry again
              retries = retries - 1;
              continue;
            }
          }
          if (res && res.request == "CAPCHA_NOT_READY") {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in hcaptcha CaptchasIo ", e.message);
    }

    return null;
  }
  async getCloudflareTurnstileToken(site_key, url, _logger = logger) {
    _logger.debug("Solving Turnstile captcha using CaptchasIo " + site_key + " " + url);
    try {
      let res = (
        await axios.post(
          "https://api.captchas.io/in.php",
          qs.stringify({
            key: process.env.CAPTCHAS_IO_KEY,
            method: "TurnstileTaskProxyless",
            sitekey: site_key,
            pageurl: url,
            json: 1,
          }),
        )
      ).data;

      _logger.debug("Turnstile CaptchasIo start response ", res);
      if (res && res.status == 1 && res.request) {
        let task_id = res.request;
        let delay = 25,
          retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (
            await axios.get(
              "https://api.captchas.io/res.php?" +
                qs.stringify({
                  key: process.env.CAPTCHAS_IO_KEY,
                  action: "get",
                  id: task_id,
                  json: 1,
                }),
            )
          ).data;
          _logger.debug("Turnstile CaptchasIo poll", task_id, "response ", res);
          if (res && res.status == 1) {
            if (res.request) {
              return res.request;
            } else {
              // let it retry again
              retries = retries - 1;
              continue;
            }
          }
          if (res && res.request == "CAPCHA_NOT_READY") {
            delay = 10;
            retries = retries - 1;
          } else {
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in Turnstile CaptchasIo ", e.message);
    }
  }
}

module.exports = CaptchasIoSolver;
