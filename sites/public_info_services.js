const BaseSite = require("./base_site");
const { sleep, STATE_MAP } = require("../lib/utils");
const Browsers = require("../enums/browsers");
const BrowserPools = require("../enums/browser_pools");
const captcha_solver = require("../lib/captcha_solver");
class PublicInfoServices extends BaseSite {
  is_browser_required(operation, job = null) {
    return true;
  }

  preferred_pool(operation) {
    return BrowserPools.BrightData;
  }

  browser_type(operation, job) {
    return Browsers.Firefox;
  }

  SiteName = "Public Info Services";

  async scrape(job, browser) {
    let pageUrl = job.url;
    let idx = 1;
    let extractedListings = [];
    try {
      let results = await this.get_results_by_page_url(pageUrl, browser, job.id);
      if (results && results.length > 0) {
        [extractedListings, idx] = await this.extract_listings(results, idx, pageUrl);
        this.logger.debug("Extracted " + extractedListings.length + " listings");
      } else {
        this.logger.debug("No listings found");
      }
    } catch (e) {
      this.logger.debug(e);
      throw e;
    } finally {
      this.logger.debug("Extracted " + extractedListings.length + " in total");
      await this.db.crawl_listings.saveListings(job, extractedListings);
    }
    job.num_results = idx - 1;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({
      where: { crawl_id: job.crawl_id },
    });
    await job.crawl.save();
  }

  async optout(job, browser) {
    const url = job.getParam("url");
    this.logger.debug(this.SiteName + ": optout: " + url);
    const results = await this.get_results_by_page_url(url, browser);
    const uniqueId = job.getParam("unique_id");
    const email = job.getParam("email");
    this.logger.debug("email: " + email);
    if (results && results.length > 0) {
      for (let result of results) {
        const id = (await result.$eval("button", (el) => el.getAttribute("onclick"))).match(
          /[A-Z0-9]{4}-[A-Z0-9]{4}/,
        )[0];
        if (uniqueId === id) {
          const optoutBtn = await result.$("button");
          await optoutBtn.click();
          await sleep(2);
          await this.page.fill("#email-address", email);
          const labels = await this.page.$$("label");
          await labels[1].click();

          const captcha = await this.page.waitForSelector(".g-recaptcha").catch(() => null);
          if (captcha) {
            let captcha_solved = false,
              retries = 2;
            const utilities = await this.utilitiesBuilderService.build("scrape");
            const captchaSolver = await utilities.getCaptchaSolver(this.page, this.logger);
            while (retries > 0 && !captcha_solved) {
              if (await captchaSolver.solveRecaptchaV2Token(this.page, ".g-recaptcha", this.logger)) {
                await sleep(2);
                captcha_solved = true;
              } else {
                this.logger.debug("Could not solve recaptcha");
                retries--;
              }
            }
            if (captcha_solved) {
              await sleep(2);
              this.logger.debug("clicking submit");
              await (await this.page.waitForSelector("#continue-button")).click();
            } else {
              this.logger.debug("Could not solve recaptcha");
              throw "could not solve recaptcha";
            }
          }
          await sleep(2);
          this.logger.debug("clicked submit");
          await sleep(10);
          const successMessage = await this.page
            .evaluate((selector) => document.querySelector(selector).textContent, ".shell-alt h1")
            .catch((e) => {
              this.logger.debug("error getting success message");
              this.logger.debug(e);
            });
          this.logger.debug("success message: ");
          this.logger.debug(successMessage);
          if (successMessage.match(/submitted/i)) {
            try {
              await this.emailConfirmationService.schedule(job, this.getEmailConfirmationOptions(job));
              this.optout_success = true;
              return true;
            } catch (e) {
              this.logger.debug("error scheduling email confirmation");
              this.logger.debug(e);
            }
          } else {
            this.logger.debug("Could not optout");
            throw "could not optout";
          }
          break;
        }
      }
    }
  }

  async get_results_by_page_url(url, browser) {
    const firstName = this.get_field_from_query_string(url, "first_name");
    const lastName = this.get_field_from_query_string(url, "last_name");
    const city = this.get_field_from_query_string(url, "city");
    const state = this.get_field_from_query_string(url, "state") ?? "";
    let age = this.get_field_from_query_string(url, "age");

    this.page = await browser.newPage(this.proxy);
    try {
      await this.page.goto(this.getSiteDomain());
    } catch (e) {
      // let it try to check dom
    }

    try {
      const { ContentHelper } = await import("@Abine/utils");

      const CfTurnstileCaptcha = "#challenge-stage";
      const tunstileTimeout = 300 * 1000;
      const loadTimeout = 60000;

      const client = await this.page.target().createCDPSession();

      if (await ContentHelper.hasElement(this.page, CfTurnstileCaptcha, loadTimeout)) {
        const { status } = await client.send("Captcha.solve", { detectTimeout: tunstileTimeout });
        console.debug(`Captcha solve status: ${status}`);
        if (status === "solve_failed") {
          return { success: false, error: "Failed to solve captcha" };
        }
      }

      await this.page.waitForSelector("#age", { timeout: loadTimeout });

      //Handling split test done by site
      try {
        const firstNameSelectors = [
          ".form__row:first-child .form__field",
          '[placeholder="First Name"]',
          "#first-name",
          "#-first-name",
          "#first-name-",
        ];
        const lastNameSelectors = [
          ".form__row:nth-child(2) .form__field",
          '[placeholder="Last Name"]',
          "#last-name",
          "#-last-name",
          "#last-name-",
        ];

        for (const firstNameSelector of firstNameSelectors) {
          const firstNameExists = await this.page.$(firstNameSelector);
          if (firstNameExists) {
            await this.page.fill(firstNameSelector, firstName);
            break;
          }
        }

        for (const lastNameSelector of lastNameSelectors) {
          const lastNameExists = await this.page.$(lastNameSelector);
          if (lastNameExists) {
            await this.page.fill(lastNameSelector, lastName);
            break;
          }
        }
      } catch (e) {
        this.logger.debug("The input is not there");
      }

      try {
        this.logger.debug("selecting age: " + age);
        if (Number(age) < 18 || Number(age) > 105) {
          age = null;
        }
        if (age) {
          await this.page.selectOption("#age", age);
        } else {
          await this.page.selectOption("#age", "35");
        }
        if (state) {
          let stateValue = STATE_MAP[state];
          const stateSelected = await this.page.selectOption("#states", stateValue).catch(() => false);
          if (stateSelected.length === 0) return [];
          this.logger.debug("selected state: " + stateValue);
        }
        await sleep(2);
        const captcha = await this.page.waitForSelector(".g-recaptcha").catch(() => null);
        this.logger.debug("solving captcha");
        const utilities = await this.utilitiesBuilderService.build("scrape");
        const captchaSolver = await utilities.getCaptchaSolver(this.page, this.logger);
        if (captcha) {
          if (await captchaSolver.solveRecaptchaV2Token(this.page, ".g-recaptcha", this.logger)) {
            await sleep(2);
          } else {
            this.logger.debug(this.SiteName + " could not solve recaptcha");
            throw "could not solve recaptcha";
          }
        }
        this.logger.debug("submitting form");
        const searchBtn = await this.page.waitForSelector("#submit-button");
        await searchBtn.click();
        await sleep(10);
        let noResults = await this.page
          .evaluate((selector) => document.querySelector(selector).textContent, ".multi-header")
          .catch(() => null);
        try {
          if (noResults && noResults.includes("unable to find any results")) {
            return [];
          }
        } catch (e) {
          this.logger.debug("error in no results");
        }
        const searchPageText = await this.page
          .evaluate((selector) => document.querySelector(selector).textContent, ".shell-alt h1")
          .catch(() => null);
        if (searchPageText && searchPageText.match(/search/i)) {
          throw "Didn't search";
        } else if (searchPageText && searchPageText.match(/select/i)) {
          //do nothing and move forward
        } else {
          throw "Something went wrong";
        }

        if (city) {
          this.logger.debug("filling city", city);
          await this.page.fill("#narrow-city", city);
          if (await captchaSolver.solveRecaptchaV2Token(this.page, ".g-recaptcha", this.logger)) {
            await sleep(2);
          } else {
            this.logger.debug(this.SiteName + " could not solve recaptcha");
            throw "could not solve recaptcha";
          }
          const updateResultsBtn = await this.page.waitForSelector("#updateResults");
          await updateResultsBtn.evaluate((el) => el.click());
          await sleep(10);
        }
        noResults = await this.page
          .evaluate((selector) => document.querySelector(selector).textContent, ".multi-header")
          .catch(() => null);
        try {
          if (noResults && noResults.includes("unable to find any results")) {
            return [];
          }
        } catch (e) {
          this.logger.debug("error in no results");
        }
        return await this.page.$$(".result-item");
      } catch (e) {
        this.logger.debug("error in search form");
        throw e;
      }
    } catch (e) {
      this.logger.debug(this.SiteName + ": could not load search form");
      throw e;
    }
  }

  async verify_optout(job, browser) {
    let listing_url = job.report_listing.url;
    let unique_id = job.report_listing.unique_id;
    let results = await this.get_results_by_page_url(listing_url, browser);

    if (results && results.length === 0) {
      return true;
    } else {
      let found = false;
      await Promise.all(
        results.map(async (element) => {
          const id = (await element.$eval("button", (el) => el.getAttribute("onclick"))).match(
            /[A-Z0-9]{4}-[A-Z0-9]{4}/,
          )[0];
          if (id === unique_id) {
            found = true;
          }
        }),
      );
      return !found;
    }
  }

  async extract_listings(results, idx, pageUrl) {
    this.logger.debug(this.SiteName + " listings found " + results.length);
    let listings = [];
    try {
      await Promise.all(
        results.map(async (element) => {
          let name = (await this.textContent(element, "h2")).trim();
          let age = null,
            cities = [],
            relatives = [],
            aliases = [];
          const ageElement = (await element.$$("p"))[0];
          const ageText = await this.page.evaluate((el) => el.textContent, ageElement);

          if (ageText.match(/age/i)) {
            age = ageText.match(/\d+/)[0];
          }
          const infoDivs = await element.$$(".result-container");
          for (const infoDiv of infoDivs) {
            const textContent = await this.textContent(infoDiv, infoDiv);

            if (textContent.match(/location/i)) {
              const citiesEls = await infoDiv.$$("li");
              for (const cityEl of citiesEls) {
                let cityText = await this.textContent(cityEl, cityEl);
                cityText = cityText
                  .split(" ")
                  .map((word) => (word.length > 2 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
                  .join(" ");
                cities.push(cityText);
              }
            } else if (textContent.match(/relatives/i)) {
              const relativesEls = await infoDiv.$$("li");
              for (const relativeEl of relativesEls) {
                relatives.push(await this.textContent(relativeEl, relativeEl));
              }
            }
          }
          const id = (await element.$eval("button", (el) => el.getAttribute("onclick"))).match(
            /[A-Z0-9]{4}-[A-Z0-9]{4}/,
          );
          const uniqueId = id[0];

          cities = Array.from(new Set(cities));
          relatives = Array.from(new Set(relatives));
          const listing = {
            index: idx,
            url: pageUrl,
            unique_id: uniqueId,
            name: name.replace(/\b\w+/g, (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase()),
            age: age,
            relatives: relatives.join("\n"),
            address: cities.shift(),
            cities: cities.join("\n"),
            found_in_last_crawl: true,
          };
          this.logger.debug(listing);
          listings.push(listing);
          idx = idx + 1;
        }),
      );
    } catch (e) {
      this.logger.error("Error while scraping listings: " + e);
    }
    return [listings, idx];
  }

  getSiteDomain() {
    return "https://www.publicinfoservices.com/help-center/search-for-your-data";
  }

  getEmailConfirmationOptions(optoutJob) {
    return {
      email: optoutJob.getParam("email"),
      subject: "Remove Public Data Record",
      link_pattern: "/help-center/verify-token",
      success_pattern: "verification complete",
      email_provider: "ironvest",
    };
  }
  async hasElement(selector, timeout = 30000) {
    try {
      await this.page.waitForSelector(selector, timeout);
    } catch (e) {
      return false;
    }

    return true;
  }
}

module.exports = PublicInfoServices;
