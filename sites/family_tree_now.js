const BaseSite = require("./base_site");
const { sleep } = require("../lib/utils");
const _ = require("lodash");
const moment = require("moment");
const Browsers = require("../enums/browsers");
const BrowserPools = require("../enums/browser_pools");

class FamilyTreeNow extends BaseSite {
  preferred_pool(operation) {
    if (operation == "scrape") {
      return BrowserPools.BrightData;
    } else if (operation == "optout") {
      return "playwright";
    } else {
      return super.preferred_pool(operation);
    }
  }

  browser_type() {
    return Browsers.Firefox;
  }

  is_browser_required(operation, job = null) {
    if (operation == "scrape") {
      // try unblocker with 1st and 3rd attempt
      if (job.retries == 1 || job.retries == 3) {
        return false;
      }
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  async scrape(job, browser) {
    let idx = 1;
    let pageUrl = job.next_page_url || job.url;

    if (job.next_page_url) {
      idx = job.num_results + 1;
    }

    const page = await browser.newPage(this.proxy);

    try {
      await page.goto(pageUrl, { timeout: 60000 });
    } catch (e) {
      this.logger.debug("error opening page:" + e);
    }

    await this.tryIfTurnstileCaptcha(page);

    await this.hcaptcha_human_test(page);
    let listings = [];
    let results;
    try {
      await page.waitForSelector("#summaryResults > tbody > tr > td", { timeout: 10000 });
      results = await page.$$("#summaryResults > tbody > tr > td");
    } catch (e) {
      results = [];
    }
    if (results && results.length > 0) {
      this.logger.debug("** num results found " + results.length);
      try {
        listings = await this.scrape_page(page, pageUrl, idx);
        idx += listings.length;
      } finally {
        await this.db.crawl_listings.saveListings(job, listings);
      }

      let curPageUrl = pageUrl;
      pageUrl = null;
      if (idx <= 100) {
        let next_page = await this.textContent(page, "#btnNextPage");
        if (next_page && next_page.match(/Next Page/i)) {
          let page_index = this.get_field_from_query_string(curPageUrl, "page");
          let nextPageUrl = curPageUrl.replace("&page=" + page_index, "&page=" + (parseInt(page_index) + 1));
          if (nextPageUrl != curPageUrl && parseInt(page_index) < 10) {
            pageUrl = nextPageUrl;
            job.next_page_url = pageUrl;
            job.num_results = idx - 1;
            await job.save();
            throw "delay"; // cannot process job in same browser.  let it go back to queue.
          }
        }
      }
      job.next_page_url = null;
      job.num_results = idx - 1;
      await job.save();
    } else {
      let msg = await this.textContent(page, ".panel-body > h3, .panel-body.bg-danger");
      if (msg && msg.match(/No records found|We couldn't find any exact matches/i)) {
        this.logger.debug("No listings found for " + pageUrl);
      }

      job.next_page_url = null;
      job.num_results = idx - 1;
      await job.save();
    }

    job.num_results = idx - 1;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({ where: { crawl_id: job.crawl_id } });
    await job.crawl.save();
  }

  /**
   * This function solves the turnstile type captchas if it exist on the page
   * @param {*} page
   * @returns {{ success: boolean, error: string }}
   **/
  async tryIfTurnstileCaptcha(page) {
    try {
      const CfTurnstileCaptcha = "#challenge-stage";
      const tunstileTimeout = 300 * 1000;
      const loadTimeout = 60000;

      const client = await page.target().createCDPSession();
      const { ContentHelper } = await import("@Abine/utils");

      if (await ContentHelper.hasElement(page, CfTurnstileCaptcha, loadTimeout)) {
        const { status } = await client.send("Captcha.solve", { detectTimeout: tunstileTimeout });
        console.debug(`Captcha solve status: ${status}`);
        if (status === "solve_failed") throw "Failed to solve captcha";
      }
    } catch (error) {
      this.logger.debug("error solving capcha: ", error);
      return { success: false, error: "Failed to solve captcha" };
    }

    this.logger.debug("successfully solved turnstile captcha");
    return { success: true };
  }

  async optout(job, browser) {
    let optout_url = this.site.optout_url;
    let url = job.getParam("url");
    const page = await browser.newPage(this.proxy);
    await page.route("**/*", async (route) => {
      try {
        const response = await route.fetch();
        const body = await response.text();
        route.fulfill({
          response,
          body,
          headers: {
            ...response.headers(),
            "Content-Security-Policy": "",
            // 'access-control-allow-credentials': 'true'
          },
        });
      } catch (e) {
        this.logger.debug("Intercept error", e);
      }
    });

    await page.goto(optout_url).catch(() => {});

    if (url.match(/comhttp/)) {
      url = "http" + url.split("comhttp").pop();
    }
    await page.waitForLoadState("domcontentloaded");

    this.logger.debug("domcontentloaded");

    await this.wait_for_cloudflare(page);
    const iframe = await page.$(".hcaptcha-box iframe");
    const captchaIframe = await iframe?.getAttribute("src");

    if (/challenges\.cloudflare/.test(captchaIframe)) {
      this.logger.debug("Cloudflare Turnstile captcha detected");
      const sitekey = captchaIframe.split("/").reverse()[2];
      try {
        if (await this.captchaSolver.solveCloudflareTurnstileToken(page, sitekey)) {
          this.logger.debug("Cloudflare Turnstile success, submitting");
        } else {
          throw new Error("Cloudflare Turnstile Failed");
        }
      } catch (e) {
        throw new Error("Cloudflare Turnstile Failed");
      }
    }

    await this.hcaptcha_human_test(page);

    // if there is no bot test, then start doing optout
    await page.waitForSelector("button[type=submit]", { timeout: 60000 });
    let button = await page.$("button[type=submit]");
    if (button) {
      await page.fill("#Email", job.getParam("email") || "something@mailinator.com");

      if (await this.captchaSolver.solveHCaptchaToken(page)) {
        this.logger.debug("captcha success, submitting");
        await page.click("button[type=submit]");
        // if human test captcha
        let body = await this.textContent(page, "body");
        if (body && body.match(/Human test, sorry for the inconvenience/i)) {
          await this.captchaSolver.solveHCaptchaToken(page);
          await sleep(10);
        }

        // visit listing page
        // const email = job.getParam('email');
        // const firstName ='Shaun'
        // const lastName = 'Rowan'
        // const cookies = await page.context().cookies();
        // await page.fill('#First', firstName);
        // await page.fill('#Last', lastName);
        // await page.waitForSelector(".search-button", {timeout: 60000});
        // const searchButton = await page.$('.search-button');
        // if (searchButton) {
        //   await page.click('.search-button');
        // }
        // // const browserContext = await browser.browser.browser.newContext();
        // // this.logger.debug("browserContext", browserContext);
        // // await browserContext.addCookies(cookies)
        //await page.waitForLoadState('networkidle', {timeout: 300000})

        //  await page.context.addCookies(cookies);
        await page.goto(url).catch(() => {});
        await page.waitForLoadState("networkidle", { timeout: 300000 });
        await this.hcaptcha_human_test(page);

        await page.waitForSelector(".btn-danger", { timeout: 60000 });
        let button = await page.$(".btn-danger");
        if (button) {
          await page.click(".btn-danger");

          await page.waitForSelector(".body-content > h4", { timeout: 30000 });
          const msg = await this.textContent(page, ".body-content > h4");
          if (msg && msg.match(/We have sent an email to/i)) {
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
              subject: "Please complete your optout request",
              link_pattern: "/processoptoutrequest/",
              success_pattern:
                "Your optout request is being processed. Please allow up to 72 hours for your record to be removed",
              browser: true,
              status: "pending",
              operator_id: job.report_listing.operator_id,
              email_provider: job.getParam("email_provider"),
            });
            // they expect confirm email link to be clicked from same browser
            if (await this.email_confirm_in_same_browser(page, confirm)) {
              this.optout_success = true;
              return true;
            }
          }
        } else {
          this.logger.debug("...........FamilyTreeNow: Success msg not found!!");
        }
      } else {
        this.logger.debug("Captcha solve failed");
      }
    }
    return false;
  }

  async verify_optout(job, browser) {
    const listing_url = job.report_listing.url;
    const page = await browser.newPage(this.proxy);
    await page.goto(listing_url).catch(() => {});

    await page.waitForSelector(".panel-body > h3", { timeout: 30000 });
    const msg = await this.textContent(page, ".panel-body > h3");
    if (msg && msg.match(/no records found/i)) {
      return true;
    } else {
      return false;
    }
  }

  async scrape_page(page, pageUrl, idx) {
    await page.waitForSelector("#summaryResults > tbody > tr > td", { timeout: 10000 });
    let results = await page.$$("#summaryResults > tbody > tr > td");
    let listings = [];
    await Promise.all(
      results.map(async (element) => {
        let type = await this.textContent(
          element,
          ".row > div:nth-child(1) > div:nth-child(2) > span.small.text-uppercase",
        );
        if (!type || ["census records", "public member trees", "death records"].includes(type.toLowerCase())) {
          return;
        }
        let anchor = await element.$(".row a.summary-detail-link");
        let url;
        if (anchor) {
          url = await page.evaluate((el) => el.getAttribute("href"), anchor);
          if (url && !url.match(/http[s]?/i)) {
            url = "https://www.familytreenow.com" + url;
          }
        }
        let permaLink = await page.evaluate((el) => {
          return el.getAttribute("data-perma-link");
        }, anchor);
        if (!url || !permaLink) {
          return;
        }
        let id = permaLink.split("/").pop();
        if (!id) return;
        let full_name = "";
        let age = "";
        let addresses = [];
        let relatives = [];
        let born = "";
        let fields = await element.$$(".row > div:nth-child(2) > table > tbody > tr");
        await Promise.all(
          fields.map(async (row) => {
            let text = await this.textContent(page, row);
            if (!text) return;
            if (text.match(/name:/i)) {
              full_name = _.trim(text.replace(/NAME:[\s]+/i, ""));
            } else if (text.match(/age:/i)) {
              age = _.trim(text.replace(/age:/i, "").replace(/deceased \([^)]+\)/i, ""));
            } else if (text.match(/born:/i)) {
              born = moment(_.trim(text.replace(/born:/i, "")).replace(/age:|unknown \([^)]+\)/i, "")).format(
                "MM/YYYY",
              );
              if (!born || !born.match(/[0-9]+\/[0-9]+/)) born = "";
            } else if (text.match(/lives in:/i)) {
              addresses.push(_.trim(text).replace(/lives in:[\s]+/i, ""));
            } else if (text.match(/lived:/i)) {
              let places = text
                .replace(/LIVED:[\s]*/i, "")
                .replace(/([^,])[\s,]+([A-Z][A-Z])$/, "$1 $2")
                .split(",")
                .map((val) => _.trim(val))
                .filter((val) => val != "" && !val.match(/\.$/))
                .map((val) => val.replace(/([^,])[\s,]+([A-Z][A-Z])$/g, "$1, $2"));
              addresses = addresses.concat(places);
            } else if (text.match(/residence:/i)) {
              let arr = text.replace(/RESIDENCE:[\s]*/i, "").split(",");
              let city, state_name, state_code;
              if (arr[0]) {
                city = _.trim(arr[0].replace(/\([^)]+\)/, ""));
              }
              if (arr[1]) {
                state_name = _.trim(arr[1]);
              }
              if (state_name) {
                state_code = this.get_state_code(state_name);
                if (state_name == state_code) {
                  state_code = this.get_state_code(city);
                }
                if (city == state_code) {
                  addresses.push(city + ", " + state_name);
                } else {
                  addresses.push(state_name + ", " + state_code);
                }
              } else {
                addresses.push(city + ", " + state_code);
              }
            } else if (text.match(/related:/i)) {
              relatives = text
                .replace(/RELATED:[\s]*/i, "")
                .split(",")
                .map((val) => _.trim(val))
                .filter((val) => val && !val.match(/\.$/));
            }
          }),
        );

        let dob = [age];
        if (born) {
          dob.push(born);
        }

        addresses = _.uniq(addresses);

        listings.push({
          index: idx,
          url: url,
          unique_id: id,
          name: full_name,
          address: addresses.shift(),
          cities: addresses.join("\n"),
          relatives: _.uniq(relatives).join("\n"),
          age: _.trim(dob.join("\n")),
          found_in_last_crawl: true,
        });
        idx = idx + 1;
      }),
    );
    return listings;
  }

  async hcaptcha_human_test(page, do_not_solve = false) {
    await page.waitForSelector("body", { timeout: 20000 });

    let msg = await this.textContent(page, "body");
    let count = 0;

    while (!do_not_solve && count < 1 && msg && msg.match(/Human test/i)) {
      if (await this.captchaSolver.solveHCaptchaToken(page, undefined, undefined, 2)) {
        await page.click("button[type=submit]");
        await sleep(10);
      }
      msg = await this.textContent(page, "body");
      count = count + 1;
    }
    if (msg && msg.match(/Human test/i)) {
      throw "Could not solve Hcaptcha";
    }
  }
}

module.exports = FamilyTreeNow;
