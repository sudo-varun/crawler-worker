const logger = require("../logger");
const moment = require("moment");
const JobStatuses = require("../../enums/job_statuses");
const BaseCacheRemover = require("./base_cache_remover");

const REMOVE_OUTDATED_CONTENT_URL = 'https://www.bing.com/webmasters/tools/contentremoval';

class BingCacheRemover extends BaseCacheRemover {

  async remove(job) {
    if (job.retries > 3) {
      await this.failed(job, this.RETRIES_EXCEEDED);
      return true;
    }
    await this.init();

    job.third_party_account_id = this.account.id;
    job.retries += 1;
    await job.save();

    try {
      await this.browser.login(logger);
    } catch (e) {
      return await this.process_login_error(e, job);
    }

    await this.page.goto(REMOVE_OUTDATED_CONTENT_URL);

    await this.loginToBing();

    await this.page.type('div.urlInput input[type="text"]', job.url);
    await this.page.click('div.submitButton button');

    await this.page.waitForSelector('.warningMsg, .errorMsg, div.submitButton button span.ms-Button-textContainer:text("Submit")', {timeout: 20000});

    let err;
    try {err = await this.page.$eval('.warningMsg, .errorMsg', (el) => el.innerText);} catch(e) {}
    if (err && err.match(/still works/i)) {
      this.logger.debug("filling 'text on page'", job.text_on_page);
      await this.page.type('div.textInput input[type="text"]', job.text_on_page);
      await this.page.click('div.submitButton button');

      let errorSelector = '.warningMsg, .errorMsg, div[role="alert"] p span';
      await this.page.waitForSelector(errorSelector + ', div.submitButton button span.ms-Button-textContainer:text("Submit")', {timeout: 20000});

      try {
        let err = await this.page.$eval(errorSelector, (el) => el.innerText);
        if (err && err.match(/entered text does not appear/i)) {
          await this.failed(job, "page still works and text not found in cache");
          return true;
        }
        if (err && err.match(/already being processed/i)) {
          return await this.already_submitted(job);
        }

        if (err) {
          await this.failed(job, err);
          return true;
        }
      } catch (e) {
        // ignore error
      }
    }

    await this.submitted(job, 1);
    return true;
  }

  async verify(job) {
    if (job.retries > 3) {
      // go back to submitted as they can retry verify if they want
      job.status = JobStatuses.Submitted;
      job.last_error = "retries exceeded";
      await job.save();
      this.logger.debug(job.last_error);
      return true;
    }
    await this.init();

    job.retries += 1;
    await job.save();

    if (job.third_party_account_id !== this.account.id) {
      await this.browser.close();
      this.page = this.browser.page;
      await this.browser.switchLoginAccount(job.third_party_account_id);
    }

    try {
      await this.browser.login(logger);
    } catch (e) {
      return await this.process_login_error(e, job);
    }

    try {await this.page.goto(REMOVE_OUTDATED_CONTENT_URL);} catch(e){/*ignore exception*/}

    await this.loginToBing();


    let text = await this.page.$$eval('.detailsListRow', (els) => els.map((el) => el.innerText));

    let data = text.map((s) => s.split("\n"));
    let listing = data.find((obj) => obj[1].includes(job.url));

    if (!listing) {
      // they remove older listings from the list, assume it as success
      job.status = JobStatuses.Done;
      job.last_error = 'not found in cache removal list';
      return true;
    }
    this.logger.debug(listing);

    let stop;
    switch (listing[3]) {
      case 'Processing':
        job.status = JobStatuses.Submitted;
        job.last_error = 'still pending removal';
        stop = true;
        job.verify_on = moment().add(1, "days").format("YYYY-MM-DD");
        break;
      case 'Completed':
        job.status = JobStatuses.Done;
        job.last_error = null;
        stop = true;
        break;
      default:
        job.status = JobStatuses.Failed;
        job.last_error = 'unknown status '+listing[3];
        stop = true;
    }
    await job.save();
    if (job.last_error) {
      this.logger.debug(job.last_error);
    }
    return stop;
  }

  async loginToBing() {
    if (await this.page.$('div.signInBox')) {
      // click on google login
      let googleLink = (await this.page.$$eval('div.signInBox a', (els) => els.map((el) => el.href))).find((link) => link.includes('google'));
      await this.page.goto(googleLink);

      try {
        await this.page.waitForSelector('div[data-authuser], div.urlInput input[type="text"]', {timeout: 10000});

        // require only on first use of google login in bing
        if (await this.page.$('div[data-authuser]')) {
          await this.page.click('div[data-authuser]');
        }
      } catch(e) {}
    }
    await this.page.waitForSelector('div.urlInput input[type="text"]', {timeout: 30000});
  }
}

BingCacheRemover.instance = new BingCacheRemover();

module.exports = BingCacheRemover;
