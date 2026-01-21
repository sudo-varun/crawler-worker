const {sleep} = require("../utils");
const axios = require("axios");
const qs = require("qs");
const logger = require("../logger");

class CapmonsterSolver {
  async getHCaptchaToken(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using Capmonster " + site_key + " " + url)
    try {
      let res = (await axios.post('https://api.capmonster.cloud/createTask', JSON.stringify({
        clientKey: process.env.CAPMONSTER_KEY, 
        task: {
          type: 'HCaptchaTaskProxyless',
          websiteURL: url,
          websiteKey: site_key
        }
      }))).data;

      _logger.debug("Capmonster start response ", res)
      if (res && res.errorId == 0 && res.taskId) {
        let task_id = res.taskId;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.post('https://api.capmonster.cloud/getTaskResult', JSON.stringify({
            clientKey: process.env.CAPMONSTER_KEY,
            taskId: task_id
          }))).data;
          _logger.debug("Capmonster poll", task_id, "response ", res);
          if (res && res.errorId == 0) {
            if (res.status == 'ready') {
              return res.solution.gRecaptchaResponse;
            } else if(res.status == 'processing') {
              delay = 10;
              retries = retries - 1;
            } 
          } else {
            _logger.debug("Capmonster error", res.errorCode);
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in Capmonster ", e.message);
    }

    return null;
  }

  async getCloudflareTurnstileToken(site_key, url, _logger = logger) {
    _logger.debug("Solving captcha using Capmonster " + site_key + " " + url)
    try {
      let res = (await axios.post('https://api.capmonster.cloud/createTask', JSON.stringify({
        clientKey: process.env.CAPMONSTER_KEY, 
        task: {
          type: 'TurnstileTaskProxyless',
          websiteURL: url,
          websiteKey: site_key
        }
      }))).data;

      _logger.debug("Capmonster start response ", res)
      if (res && res.errorId == 0 && res.taskId) {
        let task_id = res.taskId;
        let delay = 25, retries = 20;
        while (retries > 0) {
          await sleep(delay);
          res = (await axios.post('https://api.capmonster.cloud/getTaskResult', JSON.stringify({
            clientKey: process.env.CAPMONSTER_KEY,
            taskId: task_id
          }))).data;
          _logger.debug("Capmonster poll", task_id, "response ", res);
          if (res && res.errorId == 0) {
            if (res.status == 'ready') {
              return res.solution.token;
            } else if(res.status == 'processing') {
              delay = 10;
              retries = retries - 1;
            } 
          } else {
            _logger.debug("Capmonster error", res.errorCode);
            break;
          }
        }
      }
    } catch (e) {
      _logger.debug("Exception in Capmonster ", e.message);
    }

    return null;
  }


}

module.exports = CapmonsterSolver;
