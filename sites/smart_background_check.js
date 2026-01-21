const BaseSite = require("./base_site");
const { sleep, USER_AGENTS } = require("../lib/utils");
const logger = require("../lib/logger");
const _ = require("lodash");

class SmartBackGroundCheck extends BaseSite {
  is_browser_required(operation, job = null) {
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return "playwright";
  }

  async optout(job, browser) {
    let url = job.report_listing.url;
    let optout_url = this.site.optout_url;

    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    let email_field = await page.waitForSelector("#email", {
      timeout: 10000,
    });

    if (email_field) {
      await page.fill("#email", job.getParam("email") || "something@mailinator.com");
      let agree;
      try {
        agree = await page.$("#accept_terms");
      } catch (e) {}
      if (agree) {
        try {
          await page.evaluate(() => (document.querySelector("#accept_terms").checked = true));
        } catch (e) {}
        if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
          await sleep(2);
          let button = await page.$(".btn-primary");
          if (button) {
            await page.click(".btn-primary");
            await page.waitForSelector(".form-row h2", { timeout: 30000 });
            const success_msg = await this.textContent(page, ".form-row h2");
            if (success_msg && success_msg.match(/Opt-Out Process/i)) {
              await page.goto(url);
              let not_found_msg;
              try {
                not_found_msg = await page.waitForSelector("body", { timeout: 10000 });
              } catch (e) {}
              if (not_found_msg) {
                not_found_msg = await this.textContent(page, not_found_msg);
                if (not_found_msg.match(/0 Results Found/i)) {
                  this.optout_success = true;
                  return true;
                }
              }
              let remove_button;
              try {
                remove_button = await page.waitForSelector(".btn-warning, #optoutbox .btn-primary", { timeout: 10000 });
              } catch (e) {}
              if (remove_button) {
                this.logger.debug("Smartbackgroundcheck: remove button found");
                try {
                  await remove_button.click();
                } catch (e) {
                  if (e.message.match(/Node is either not clickable/i)) {
                    this.logger.debug("Remove button not found");
                  }
                }
                await sleep(10);
                let confirm_msg;
                try {
                  confirm_msg = await page.waitForSelector("body", { timeout: 30000 });
                } catch (e) {}
                if (confirm_msg) {
                  confirm_msg = await this.textContent(page, confirm_msg);
                  if (confirm_msg.match(/Opt-Out Confirmation Sent/i) || confirm_msg.match(/Q29uZmxpY3QgIA==/i)) {
                    this.logger.debug("optout success, triggering email confirmation");

                    (
                      await this.db.email_confirmations.findAll({ where: { report_listing_id: job.report_listing_id } })
                    ).forEach(async (oldConfirm) => {
                      oldConfirm.status = "replaced";
                      await oldConfirm.save();
                    });

                    let confirm = await this.db.email_confirmations.create({
                      report_listing_id: job.report_listing_id,
                      people_search_site_id: job.report_listing.people_search_site_id,
                      email: job.getParam("email"),
                      subject: "Opt out request for SmartBackgroundChecks",
                      link_pattern: "/removal/",
                      success_pattern: "Voucher-redeemed-successfully.|Removal-link-has-already-been-used.",
                      browser: true,
                      status: "pending",
                      operator_id: job.report_listing.operator_id,
                      email_provider: job.getParam("email_provider"),
                    });

                    await confirm.schedule_email_sqs_job();
                    this.optout_success = true;
                    return true;
                  }
                } else {
                  throw "Remove button found, but confirm message missing";
                }
              }
            } else {
              this.logger.debug("Smartbackgroundcheck: form success message not found");
              return false;
            }
          } else {
            this.logger.debug("Smartbackgroundcheck: submit button not found");
            return false;
          }
        } else {
          this.logger.debug("Smartbackgroundcheck: could not solve recaptcha");
          return false;
        }
      }
    } else {
      this.logger.debug("Smartbackgroundcheck: Could not load email field");
      return false;
    }
  }
}

module.exports = SmartBackGroundCheck;
