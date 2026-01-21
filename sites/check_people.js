const Browsers = require("../enums/browsers");
const BrowserPools = require("../enums/browser_pools");
const Operations = require("../enums/operations");
const BaseSite = require("./base_site");
const { trim, uniq, filter, compact } = require("lodash");
const { sleep } = require("../lib/utils");

const BASE_URL = "https://checkpeople.com/";
const TIMEOUT_PAGE = 180000;

class CheckPeople extends BaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  browser_type(operation, job) {
    return Browsers.Firefox;
  }

  is_browser_required(operation, job = null) {
    if (operation == Operations.Scrape) {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  async extract_elements(element) {
    if (!element) return [];
    return await element.evaluate((el) => {
      if (el.getElementsByTagName("span").length === 0) {
        return el.innerHTML.split("<br>").map((item) => item.trim());
      }
    });
  }

  async extract_listing(page, element, index) {
    const name = trim(
      await this.textContent(element, ".tz-person-card__header-title")
    );

    const url = await page.url();
    
    const age =
      parseInt(
        await this.textContent(element, ".tz-person-card__age-amount")
      ) || null;

    const akas = await element.$(
      ".tz-person-card__info--alias > .tz-person-card__list"
    );
    const aliases = filter(
      uniq(await this.extract_elements(akas)),
      (aka) => aka !== name
    );

    const addressElement = await element.$(".tz-person-card__header-subtext");
    const address = trim(
      await addressElement.evaluate((el) => el.innerText)
    ).replace(/in /, "");

    const addresses = await element.$(
      ".tz-person-card__info--address > .tz-person-card__list"
    );
    const cities = filter(
      uniq(await this.extract_elements(addresses)),
      (add) => add.replace(/\s/g, "") !== address.replace(/\s/g, "")
    );

    const relativesElement = await element.$(
      ".tz-person-card__info--relative > .tz-person-card__list"
    );
    const relatives = uniq(await this.extract_elements(relativesElement));
    const listingUrl = await element.$("a.tz-person-card__header-text");
    const unique_id = (
      await listingUrl.evaluate((el) => el.getAttribute("href"))
    ).split("/")[3];

    return {
      index,
      url,
      unique_id,
      name,
      age,
      aliases: aliases.join("\n"),
      relatives: relatives.join("\n"),
      address,
      cities: cities.join("\n"),
      found_in_last_crawl: true,
    };
  }

  async saveListings(job, listings) {
    job.num_results = listings.length;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({
      where: { crawl_id: job.crawl_id },
    });
    await job.crawl.save();
  }

  async scrape(job, browser) {
    const page = await this.gotoListingsPage(browser, job.url);
    const listings = [];

    if (page) {
      await page.waitForSelector(".cp-optout__records");

      const results = await page.$$(".tz-person-card");

      await Promise.all(
        results.map(async (element, index) => {
          listings.push(await this.extract_listing(page, element, index));
        })
      );

      await this.db.crawl_listings.saveListings(job, listings);
      await this.saveListings(job, listings);
      this.logger.debug("Checkpeople Scrape success");
    } else {
      this.logger.debug("Listings not found");
      await this.saveListings(job, listings);
    }
  }

  async isListingFound(page, elementHash) {
    const results = await page.$$(".tz-person-card");

    const listings = await Promise.all(
      results.map(async (element, index) => {
        const listing = await this.extract_listing(page, element, index);
        this.logger.debug("page listing id" + listing.unique_id)
        this.logger.debug("element Hash" + elementHash)
        if (listing.unique_id === elementHash) {
          return element;
        }
      })
    );

    const listing = compact(listings);

    if (listing.length > 0) {
      return listing[0];
    }

    return false;
  }

  async gotoListingsPage(browser, url) {
    const page = await browser.newPage(this.proxy);

    page.on("domcontentloaded", async () => {
      page.addScriptTag({
        path: "./lib/captcha_solver/hcaptcha/interceptor.js",
      });
    });

    await page
      .goto(`${BASE_URL}do-not-sell-info/`, { timeout: TIMEOUT_PAGE })
      .catch((e) => {
        if (e.message.match(/NS_ERROR_PROXY_CONNECTION_REFUSED/)) {
          throw new Error("The proxy server is refusing connections");
        } else if (e.message.match(/Timeout/)) {
          throw new Error("Timeout error");
        }
      });

    let state = this.get_field_from_query_string(url, "state");
    const firstName = this.get_field_from_query_string(url, "firstName");
    const city = this.get_field_from_query_string(url, "city");
    const lastName = this.get_field_from_query_string(url, "lastName");
    if (state && state.length > 2) {
      state = this.get_state_code(state);
    }

    try {
      await page.waitForSelector("#first_name", { timeout: TIMEOUT_PAGE });
      await page.locator("#first_name").fill(firstName);
      await page.locator("#last_name").fill(lastName);
      await page.locator("#city").fill(city || "");
      await page.locator("#state").selectOption(state);
      await this.wait_for_hcaptcha(page, 20, "#hcap-script");

      let token = await this.captchaSolver.solveCloudflareHCaptchaToken(
        page,
        "#hcap-script"
      );
      if (token) {
        await page.click("form > button");
        return page;
      } else {
        throw new Error("Could not solve the first captcha");
      }
    } catch (error) {
      throw new Error(`Error while navigating to the listings page: ${error}`);
    }
  }

  async optout(job, browser) {
    const listing = job.report_listing;
    const url = listing.url;

    const page = await this.gotoListingsPage(browser, url);

    if (page) {
      const listing = job.report_listing;
      const url = listing.url;
      const email = job.getParam("email");
      const elementHash = listing.unique_id;
      const firstName = this.get_field_from_query_string(url, "firstName");
      const lastName = this.get_field_from_query_string(url, "lastName");

      try {
        await page.waitForSelector(".cp-optout__records");
        await page.addScriptTag({
          path: "./lib/captcha_solver/hcaptcha/interceptor.js",
        });

        const element = await this.isListingFound(page, elementHash);
        if (element) {
          this.logger.debug("Listing found");
          await sleep(2);

          const removeBtn = await element.$(
            ".tz-person-card__button-hold--content > button"
          );
          await removeBtn.click();

          await page.locator("#requestor_email").fill(email);
          await page.locator("#requestor_first_name").fill(firstName);
          await page.locator("#requestor_last_name").fill(lastName);

          const emailClass = await page
            .locator("#requestor_email")
            .getAttribute("class");

          if (String(emailClass).includes("--invalid")) {
            let domain = String(email).split(".");
            throw new Error(
              `top-level domain '.${domain[domain.length - 1]
              }' is not allowed for optout`
            );
          }

          const token = await this.captchaSolver.solveCloudflareHCaptchaToken(
            page,
            "#hcap-script"
          );

          if (token) {
            this.logger.debug("Clicking last remove button");
            await page.click("form > div > button");

            if (await page.locator(".cp-optout__confirmation--true")) {
              this.logger.debug("Optout success");
              (
                await this.db.email_confirmations.findAll({
                  where: { report_listing_id: job.report_listing_id },
                })
              ).forEach(async (oldConfirm) => {
                oldConfirm.status = "replaced";
                await oldConfirm.save();
              });

              let confirm = await this.db.email_confirmations.create({
                report_listing_id: job.report_listing_id,
                people_search_site_id: listing.people_search_site_id,
                email,
                subject: "CheckPeople Opt Out Request Confirmation",
                link_pattern: "do-not-sell-info",
                success_pattern: "This opt-out request has been confirmed",
                browser: true,
                operator_id: listing.operator_id,
                email_provider: job.getParam('email_provider')
              });
              await confirm.schedule_email_sqs_job();
              this.optout_success = true;
              return true;
            } else {
              throw new Error("Optout failed");
            }
          } else {
            throw new Error("Could not solve the second captcha");
          }
        } else {
          throw new Error("Listing was not found");
        }
      } catch (error) {
        throw new Error(`Error in results page: ${error}`);
      }
    } else {
      return false;
    }
  }

  async verify_optout(job, browser) {
    const listing = job.report_listing;
    const url = listing.url;
    const page = await this.gotoListingsPage(browser, url);

    if (page) {
      const providerId = job.report_listing.unique_id;
      try {
        await page.waitForSelector(".cp-optout__records");
        await page.addScriptTag({
          path: "./lib/captcha_solver/hcaptcha/interceptor.js",
        });

        if (await this.isListingFound(page, providerId)) {
          return false;
        }

        return true;
      } catch (error) {
        this.logger.debug(`Optout verification is failed: ${error}`);
        return false;
      }
    } else {
      this.logger.debug("Verification failed");
      return false;
    }
  }
}

module.exports = CheckPeople;
