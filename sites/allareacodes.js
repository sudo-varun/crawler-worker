const BaseSite = require("./base_site");
const _ = require("lodash");
const BrowserPools = require("../enums/browser_pools");

class Allareacodes extends BaseSite {
  is_browser_required(operation, job = null) {
    if (operation == "scrape") {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    if (operation === "scrape") {
      return BrowserPools.BrightData;
    } else {
      return BrowserPools.Playwright;
    }
  }

  async scrape(job, browser) {
    let idx = 1;
    const pageUrl = job.url;

    const page = await browser.newPage(this.proxy);
    try {
      await page.goto("https://www.allareacodes.com/reverse-phone-lookup");
    } catch (e) {
      // let it try to check dom
    }
    let search_input = await page.waitForSelector('input[name="q"]', { timeout: 300000 });
    if (search_input) {
      await page.fill('input[name="q"]', job.phone);
      let search_btn = await page.$('button[type="submit"]');
      if (search_btn) {
        await page.click('button[type="submit"]');
      }
    }

    let results;
    let listings = [];
    try {
      await page.waitForSelector(".col-xs-12.col-sm-6.col-md-8", { timeout: 15000 });
      results = await page.$$(".col-xs-12.col-sm-6.col-md-8");
    } catch (e) {
      results = [];
    }

    if (results && results.length > 0) {
      this.logger.debug("Allareacodes listings found " + results.length);
      try {
        listings = await this.scrape_page(page, pageUrl, idx);
        idx += listings.length;
      } finally {
        await this.db.crawl_listings.saveListings(job, listings);
      }
    } else {
      let h2 = await this.textContent(page, "h2");
      let offer = await page.$(".offers-column .offers-top-box");
      let area_code_map = await this.textContent(page, ".box.npa-map");
      if (offer || area_code_map || (h2 && (h2.match(/No results found/i) || h2.match(/Phone number removed/i)))) {
        await this.save_screenshot(page, "allareacodes-no-results-found.png");
        this.logger.debug("No listings found for " + pageUrl);
      } else {
        await this.save_screenshot(page, "allareacodes-unknown-error.png");
        throw "unknown error";
      }
    }
    job.num_results = idx - 1;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({ where: { crawl_id: job.crawl_id } });
    await job.crawl.save();
  }

  async scrape_page(page, pageUrl, idx) {
    let results = await page.$$(".col-xs-12.col-sm-6.col-md-8");
    let listings = [];

    await Promise.all(
      results.map(async (element) => {
        let parts = await this.textContent(element);
        parts = _.trim(parts.replace(/(Fax Line|Shop|Public Information Office)\n/i, "")).split(/[\n]+/);
        let name = await this.textContent(element, "h2");
        let phone_parts = parts.shift();
        let address_parts = phone_parts;
        phone_parts = phone_parts.match(/\(?\d{3}\)?-? *\d{3}-? *-?\d{4}/);
        let phone;
        if (phone_parts) {
          phone = phone_parts[0].replace(/[^0-9]+/g, "");
        }
        address_parts = address_parts.split(/\(?\d{3}\)?-? *\d{3}-? *-?\d{4}/);
        address_parts = address_parts[1].split(/timezone|carrier/i);
        let address;
        if (address_parts) {
          address = address_parts[0];
        }

        listings.push({
          index: idx,
          url: pageUrl,
          unique_id: phone + "." + idx.toString(),
          name: name,
          phones: phone,
          address: address,
          found_in_last_crawl: true,
        });
        idx = idx + 1;
      }),
    );
    return listings;
  }
}

module.exports = Allareacodes;
