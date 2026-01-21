const logger = require("../logger");
const moment = require("moment");
const JobStatuses = require("../../enums/job_statuses");
const { sleep } = require("../utils");
const BaseCacheRemover = require("./base_cache_remover");

const REMOVE_OUTDATED_CONTENT_URL = "https://search.google.com/search-console/remove-outdated-content";

class GoogleCacheRemover extends BaseCacheRemover {
  /**
   *
   * @param job
   * @return {Promise<boolean>}
   */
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
    const newRequestButton = await this.page.waitForSelector('button span:text("New request")');

    await newRequestButton.click();
    await this.page.waitForSelector('input[placeholder="Enter page URL"]');

    await this.page.type('input[placeholder="Enter page URL"]', job.url);
    await this.page.click('button span:text("Submit")');

    let status,
      retries = 5;
    while (!status && retries-- > 0) {
      try {
        status = await this.page.$eval("aside div[role=status]", (el) => el.innerText);
      } catch (e) {}
      await sleep(0.5);
    }
    if (status) {
      this.logger.debug("status", status);
      if (status.match(/already submitted/i)) {
        return await this.already_submitted(job);
      }
    }

    try {
      if (await this.page.$('div[role="alertdialog"] div:text("Invalid page URL")')) {
        await this.failed(job, "invalid page url");
        return true;
      }
    } catch (e) {}

    try {
      if (await this.page.$('div[role="dialog"] h2:text("This page still exists")')) {
        this.logger.debug("filling 'text on page'", job.text_on_page);
        await this.page.type('div[role="dialog"] label input[type=text]', job.text_on_page);

        await this.page.click('button span:text("Submit request")');
      }
    } catch (e) {}

    try {
      await this.page.waitForSelector('div[role="alertdialog"] div:text("Your request has been submitted")');
    } catch (e) {}
    await this.submitted(job, 2);
    return true;
  }

  /**
   * @param job
   * @return {Promise<boolean>}
   */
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

    await this.page.goto(REMOVE_OUTDATED_CONTENT_URL);
    await this.page.waitForSelector('button span:text("New request")');

    let script = await this.page.$$eval("script", (els) => els.map((el) => el.innerText));

    script = script.filter((s) => s.includes("AF_initDataCallback(")).pop();
    this.logger.debug(script);

    script = script.replace(/^AF_initDataCallback\(|\);$/g, "");
    let response = await this.page.evaluate("a = " + script);
    let data = response.data;
    let listing = data[0].find((obj) => obj[1][0].includes(job.url));

    if (!listing) {
      // they remove older listings from the list, assume it as success
      job.status = JobStatuses.Done;
      job.last_error = "not found in cache removal list";
      return true;
    }

    let stop = false;
    switch (listing[5]) {
      case 1:
        job.status = JobStatuses.Submitted;
        job.last_error = "still pending removal";
        stop = true;
        job.verify_on = moment().add(3, "days").format("YYYY-MM-DD");
        break;
      case 2:
        job.status = JobStatuses.Failed;
        job.last_error = "cache removal denied";
        stop = true;
        break;
      case 3:
        job.status = JobStatuses.Failed;
        job.last_error = "cache removal canceled";
        stop = true;
        break;
      case 4:
        job.status = JobStatuses.Done;
        job.last_error = "cache removal expired";
        stop = true;
        break;
      case 5:
        job.status = JobStatuses.Done;
        job.last_error = null;
        stop = true;
        break;
      default:
        job.last_error = "unknown status " + listing[5];
    }
    await job.save();
    if (job.last_error) {
      this.logger.debug(job.last_error);
    }
    return stop;
  }
}

GoogleCacheRemover.instance = new GoogleCacheRemover();

module.exports = GoogleCacheRemover;
