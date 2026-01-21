const BaseSite = require("./base_site");
const { sleep } = require("../lib/utils");
const logger = require("../lib/logger");
const url = require("url");
const _ = require("lodash");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");

class Intelius extends BaseSite {
  is_browser_required(operation, job = null) {
    if (operation == 'optout') {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return 'playwright';
  }

  async optout(job, browser) {
    let listing = job.report_listing
    let optout_url = job.getParam('url');
    const queryObject = url.parse(optout_url, true).query;
    const uniq_id = queryObject['pid']
    if (!uniq_id) {
      this.optout_success = true;
      return true;
    }
    optout_url = optout_url.replace(/&pid=.*$/, '').replace(/&emailAddress=[^&]+/, '')

    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    let results = [];
    let transaction_id;
    let order;
    results = await page.$$('.person');
    if (results && results.length > 0) {
      await Promise.all(results.map(async (element) => {
        let id = await element.getAttribute('data-person-id');
        if (uniq_id === id) {
          transaction_id = await element.getAttribute('data-transaction-id');
          order = await element.getAttribute('data-lexis-order');
        }
      }));

      let url = optout_url.replace("/results/?", "/submit?").replace("/results?", "/submit?") + "&pid=" + uniq_id + "&transaction_id=" + transaction_id + "&index=" + order
      await page.goto(url).catch(() => {});
      await page.waitForSelector('input[name=email]', {timeout: 30000});
      const email_field = await page.$("input[name=email]");
        if (email_field) {
          await page.fill('input[name=email]', job.getParam('email') || 'something@mailinator.com');
          if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
            this.logger.debug("captcha success, submitting");
            await page.click('button.button-green');
            await page.waitForSelector('.email-sent strong', {timeout: 30000});
            const msg = await this.textContent(page, '.email-sent strong');
            if (msg && msg.match(/Your email has been sent!/i)) {
              this.logger.debug("optout success, triggering email confirmation");
              (await this.db.email_confirmations.findAll({where: {report_listing_id: job.report_listing_id}})).forEach(async (oldConfirm) => {
                oldConfirm.status = 'replaced';
                await oldConfirm.save();
              });
              let confirm = await this.db.email_confirmations.create({
                report_listing_id: job.report_listing_id,
                people_search_site_id: listing.people_search_site_id,
                email: job.getParam('email'),
                subject: 'CONFIRMATION REQUIRED: Please Complete Your Intelius Request',
                link_pattern: 'intelius.com/c/',
                success_pattern: 'Complete!',
                browser: true,
                status: 'pending',
                operator_id: listing.operator_id,
                email_provider: job.getParam('email_provider')
              });
              await new RubyEmailConfirmWorker().sendMessage(confirm.id, 0);
              this.optout_success = true;
              return true;
            } else {
              this.logger.debug("Intelius: Success message not found");
              return false;
            }
          } else {
            this.logger.debug("Intelius: Recaptcha fail");
            return false;
          }
        } else {
          this.logger.debug("Intelius: Email field not found");
          return false;
        }
    } else {
      this.logger.debug("Intelius: No results found");
      return false;
    }
  }
}

module.exports = Intelius;
