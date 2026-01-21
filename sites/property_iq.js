const BaseSite = require("./base_site");
const BrowserPool = require("../enums/browser_pools");
const { sleep } = require("../lib/utils");
const JobStatuses = require("../enums/job_statuses");
const fetch = require("node-fetch");

class PropertyIQ extends BaseSite {
  is_browser_required(operation, job) {
    return true;
  }

  preferred_pool(operation) {
    return BrowserPool.BrightData;
  }

  async scrape(job, browser) {
    const url = new URL(job.url);
    const queryParams = new URLSearchParams(url.search);

    const address = queryParams.get("address");
    const addressParts = address.split(", ").reverse();
    const city = addressParts[1];
    const street = addressParts[addressParts.length - 1];
    const page = await browser.newPage();
    await page.goto("https://www.propertyiq.com");

    const optionClicked = await this.goToListingPage(page, city, street, address);
    if (!optionClicked) {
      this.logger.error("No option present");
      return false;
    }
    await sleep(30);
    const listingUrl = page.url();

    // Split the listing URL to get the page ID
    const pageId = listingUrl
      .split("/")
      .pop()
      .replace(/\?(\S+)/, "");
    const listings = [];
    let idx = 1;
    const peopleLis = await page.$$("#sales-records-position .grid.-mt-2");
    this.logger.info(`Found ${peopleLis.length} listings`);
    try {
      if (peopleLis.length > 0) {
        for (const peopleLi of peopleLis) {
          // Get the name from the element with class '.po3'
          const nameDivs = await peopleLi.$$('div [data-type="name"]');
          let name;
          if (nameDivs.length == 2) {
            name = await this.textContent(page, nameDivs[1]);
          } else {
            name = await this.textContent(page, nameDivs[0]);
          }
          name = name.replace(/buyer|individual\(s\)/gi, "").trim();
          const uniqueId = pageId + name.replace(/\s/g, "");

          const listing = {
            url: listingUrl,
            unique_id: uniqueId,
            name: name,
            address: address,
          };
          listings.push(listing);
          idx++;
        }
      } else {
        console.error("No listings found");
      }
    } catch (error) {
      console.error("Error in scraping listings");
      console.error(error);
    } finally {
      await this.db.crawl_listings.saveListings(job, listings);
    }

    job.num_results = idx - 1;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({
      where: { crawl_id: job.crawl_id },
    });

    await job.crawl.save();
  }

  async optout(job, browser) {
    const listingUrl = job.getParam("url");
    const email = job.getParam("email");
    this.logger.debug(listingUrl);
    this.logger.debug("Opting out of PropertyIQ with email", email);
    const page = await browser.newPage();
    await page.goto(listingUrl);

    await sleep(10);

    const pageLoaded = await page.waitForSelector("h1.h1-title", { timeout: 60000 }).catch(() => null);

    if (!pageLoaded && !(await this.isPageNotFound(page))) {
      this.logger.error("Page not loaded");
      return false;
    }

    const listings = await page.$$("#sales-records-position .grid.-mt-2");

    this.logger.info("listings length: " + listings.length);

    if (!listings.length) {
      console.error("No listings found optout");
      this.optout_success = true;
      return true;
    }

    try {
      // Find the 'Opt Out' button using the title attribute
      const optOutBtn = await page.$('a[title="Remove My Info"]');

      // Click the 'Opt Out' button
      await optOutBtn.click();

      // Wait for 20 seconds
      await page.waitForTimeout(20000);

      // Enter the email in the input field with class '.form-input'
      await page.fill(".form-input", email);

      // Click the button with the title attribute 'Change Address'
      const confirmOptOutBtn = await page.$('button[title="Change Address"]');
      await confirmOptOutBtn.click();
      // Wait for 20 seconds
      await page.waitForTimeout(20000);

      this.logger.info("waiting for success text");

      // Get the text content of the <h2> element
      const successText = await page.$eval("h2", (el) => el.textContent).catch(() => null);

      if (successText && /success/i.test(successText)) {
        this.logger.info("Success");
        // const confirm = await this.db.email_confirmations.create({
        //   report_listing_id: job.report_listing_id,
        //   people_search_site_id: job.report_listing.people_search_site_id,
        //   email: job.getParam("email"),
        //   subject: "Action required to process your opt-out request",
        //   link_pattern: "regex:lu\\/lnk\\/\\S+\\/2",
        //   success_pattern: "success",
        //   browser: true,
        //   status: JobStatuses.Pending,
        //   operator_id: job.operator_id,
        //   email_provider: job.getParam("email_provider"),
        // });
        // this.optout_success = true;
        // await confirm.schedule_email_sqs_job();
        return true;
      }

      return false;
    } catch (error) {
      this.logger.info("Error in optout");
      this.logger.info(error);
      return false;
    }
  }

  async verify_optout(job, browser) {
    const listingUrl = job.report_listing.url;
    const page = await browser.newPage();
    await page.goto(listingUrl);

    await sleep(10);

    const pageLoaded = await page.waitForSelector("h1.h1-title", { timeout: 60000 }).catch(() => null);
    if (!pageLoaded && !(await this.isPageNotFound(page))) {
      this.logger.error("Page not loaded");
      return false;
    }

    const listings = await page.$$("#sales-records-position .grid.-mt-2");

    return !listings.length;
  }

  async goToListingPage(page, city, street, address) {
    const searchInput = await page.waitForSelector("#property-search").catch(() => null);
    if (!searchInput) {
      throw new Error("Could not find search input");
    }

    const apt = street.split(" ")[0];
    await sleep(10);
    const token = await page.evaluate(() => localStorage.getItem("headerTolken"));
    const tokenObject = JSON.parse(token);
    const tolken = tokenObject["tolken"];
    this.logger.debug("https://www.propertyiq.com/api/autocomplete?query=" + street + "&tolken=" + tolken);
    const addresses = await page
      .evaluate(
        async (data) => {
          const { street, tolken } = data;
          const res = await fetch("https://www.propertyiq.com/api/autocomplete?query=" + street + "&tolken=" + tolken);
          return await res.json();
        },
        { street, tolken },
      )
      .catch(() => []);
    this.logger.debug(`Found ${addresses.length} addresses`);
    let optionFound = false,
      redirectTo = "";
    for (let add of addresses) {
      const text = add["name"];
      if (text === address) {
        optionFound = true;
        this.logger.debug(`Going to option with ${text}`);
        redirectTo = add["url"];
        break;
      } else if (text.includes(street) && text.includes(city)) {
        optionFound = true;
        this.logger.debug(`Going to option with ${text}`);
        redirectTo = add["url"];
        break;
      }
    }
    if (!optionFound) {
      const fullAddresses = await page
        .evaluate(
          async (data) => {
            const { street, city, tolken } = data;
            const res = await fetch(
              "https://www.propertyiq.com/api/autocomplete?query=" + street + " " + city + "&tolken=" + tolken,
            );
            return await res.json();
          },
          { street, city, tolken },
        )
        .catch(() => []);
      this.logger.debug(`Found ${fullAddresses.length} options`);
      for (let fullAdd of fullAddresses) {
        const text = fullAdd["name"];
        if (text === address) {
          optionFound = true;
          this.logger.debug(`Going to option with ${text}`);
          redirectTo = fullAdd["url"];
          break;
        } else if (text.includes(apt) && text.includes(city)) {
          optionFound = true;
          this.logger.debug(`Going to option with ${text}`);
          redirectTo = fullAdd["url"];
          break;
        }
      }
    }
    if (!redirectTo.includes("http")) {
      redirectTo = "https://www.propertyiq.com" + redirectTo;
    }
    await page.goto(redirectTo);
    return optionFound;
  }

  async isPageNotFound(page) {
    const text = await this.textContent(page, ".text-center");
    if (text?.includes("404 - Page Not Found")) {
      return true;
    }
  }
}

module.exports = PropertyIQ;
