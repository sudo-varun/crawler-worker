const { StatusCodes } = require("http-status-codes");
const WrappedCrawlQuery = require("../wrappers/wrapped_crawl_query");
const BaseSite = require("./base_site");
const Operations = require("../enums/operations");
const BrowserPools = require("../enums/browser_pools");
const Browsers = require("../enums/browsers");
const {sleep} = require("../lib/utils");
const SiteHandlerError = require("../exceptions/siteHandlerError");
const BASE_URL = 'https://www.zoominfo.com';

const TIMEOUT_PAGE = 300000;
const TIMEOUT_SUMMARY = 30000;
const TIMEOUT_OPTOUT_PAGE = 180000;
const TIMEOUT_VERIFY_OPTOUT_PAGE = 180000;

const SELECTOR_FOR_SUMMARY = 'table.page_table';
const SELECTOR_FOR_SUMMARY_ROWS = SELECTOR_FOR_SUMMARY + ' > tbody > tr';
const SELECTOR_FOR_URL = 'td[data-column="Contact Name"]';
const SELECTOR_FOR_ADDRESS = 'td[data-column="Location"]';
const SELECTOR_FOR_COMPANY = '[data-column="Company Name"]';
const SELECTOR_FOR_PAGINATION = 'a.paginationLink';

const SELECTOR_FOR_NOT_FOUND = 'img.img-404';

const SELECTOR_OPTOUT_FOR_URL = 'input#profileurl';
const SELECTOR_OPTOUT_FOR_EMAIL = 'input#email';
const SELECTOR_OPTOUT_FOR_LINKEDIN = 'input#linkedinurl'
const SELECTOR_OPTOUT_FOR_REMOVE_CHECKBOX = 'input#remove';
const SELECTOR_OPTOUT_FOR_SUBMIT = 'input[type="submit"]';
const SELECTOR_OPTOUT_FOR_THANK_YOU = 'main.thank-you';

const SELECTOR_VERIFY_OPTOUT = 'h1#person-name';

const ReenterJobForNextPageError = 'delay';

const ADDRESS_FIELDS = {
  COUNTRY: 0,
  PROVINCE: 1,
  CITY: 2
};

const COUNTRY_USA = 'United States';

class ZoomInfo extends BaseSite {
  logConsoleForOptout = false;

  preferred_pool(operation) {
    if(operation === Operations.Scrape) {
        return BrowserPools.BrightData;
    }
    return BrowserPools.Playwright;
  }
  
  browser_type(operation, job) {
    return Browsers.Firefox;
  }

  is_browser_required(operation, job = null) {
    if (operation === Operations.Scrape) {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  async scrape(job, browser) {
    const page = await browser.newPage(this.proxy);
    const crawlQuery = new WrappedCrawlQuery(job, (message) => this.logger.debug(`WrappedCrawlQuery: ${message}`));

    const result = await this.tryOpenUrl(page, crawlQuery.pageUrl, TIMEOUT_PAGE);
    if (!result.statusCode) {
      result.statusCode = await this.tryToProcessLoaded(page, result, SELECTOR_FOR_SUMMARY_ROWS, TIMEOUT_SUMMARY, StatusCodes.OK);
      if (result.statusCode !== StatusCodes.OK) {
        result.statusCode = await this.tryToProcessLoaded(page, result, SELECTOR_FOR_NOT_FOUND, TIMEOUT_SUMMARY, StatusCodes.GONE);
      }


      if (result.statusCode === StatusCodes.REQUEST_TIMEOUT && result.error) {
        throw result.error;
      }

    }
    switch(result.statusCode) {
      case StatusCodes.OK: {
        await this.processOkStatus(page, crawlQuery);
        return;
      }
      case StatusCodes.GONE: {
        await this.processNothingFound(page, crawlQuery);
        return;
      }
      case StatusCodes.FORBIDDEN: {
        await this.bypassAntiBot(page, crawlQuery);
        return;
      }
      case StatusCodes.NOT_FOUND: {
        await this.processNothingFound(page, crawlQuery);
        return;
      }
      default: {
        throw new SiteHandlerError(this.constructor.name, this.scrape.name, `Unexpected Http status code [${result.statusCode}]`);
      }
    }
  }

  async bypassAntiBot(page, query) {
    throw new SiteHandlerError(this.constructor.name, this.scrape.name, "Captcha wasn't solved");    
  }

  async processOkStatus(page, query) {
    const listings = await this.collectListings(page);
    const nextPageUrl = await this.getNextPageUrl(page);
    this.logger.error("listings to save: ")
    this.logger.error(listings)
    await this.db.crawl_listings.saveListings(query.crawlQuery, listings);

    this.logger.debug(JSON.stringify({
      crawlQueryId: query.id,
      justCollected: listings.length,
      beforeCollected: query.num_results,
      nextPageUrl: nextPageUrl,
      comment: 'saved crawl listings'
    }));
    
    const totalCount = query.num_results + listings.length;
    if (totalCount >= this.maxListingsNumber || !nextPageUrl) {
      await query.update(null, totalCount);
      return;
    }

    await query.update(nextPageUrl, totalCount);
    throw ReenterJobForNextPageError;
  }

  async getNextPageUrl(page) {
    const {ContentHelper} = await import('@Abine/utils')
    let anchors = await page.$$(SELECTOR_FOR_PAGINATION);
    if (!anchors || anchors.length === 0) {
      return null;
    }

    const currentPageNumber = Number(await this.textContent(page, 'p.paginationLink'));

    const nextPages = (await Promise.all(anchors.map(async(a) => { 
      return {
        url: await page.evaluate(el => el.href, a),
        pageNumber: Number(await ContentHelper.getTextContent(page, {selector: a}))
      }}))).filter(l => l.pageNumber === currentPageNumber + 1);

    if (!nextPages || nextPages.length === 0) {
      return null;
    }
    
    return nextPages[0]['url'];
  }

  async processNothingFound(page, query) {
    this.logger.debug("No listings found for " + query.pageUrl);
    
    query.update(null);
  }

  async collectListings(page) {
    await page.waitForSelector(SELECTOR_FOR_SUMMARY_ROWS, { timeout: TIMEOUT_SUMMARY });
    let rows = await page.$$(SELECTOR_FOR_SUMMARY_ROWS);

    const results = await Promise.all(rows.map(async (row) => await this.processOneRow(row)));
    return results.filter(Boolean);
  }

  async processOneRow(row)
  {
    let url = await row.$eval(SELECTOR_FOR_URL + ' a', el => el.href);
    const name = await row.$eval(SELECTOR_FOR_URL, (el) => el.textContent);
    if (url && url.match(/com\/p\//i)) {

      const company = await row.$eval(SELECTOR_FOR_COMPANY, (el) => el.textContent);
      const addressToParse = await row.$eval(SELECTOR_FOR_ADDRESS, (el) => el.textContent);
      const address = this.parseAddress(addressToParse);
      const result = {
        url: url,
        name: name,
        unique_id: /[^/]*$/.exec(url)[0],
        found_in_last_crawl: true
      };

      if (company) {
        result.others = company
      }

      if (address.province && address.country === COUNTRY_USA) {
        result.address = `${address.city}, ${address.stateCode}`
      }
      return result;
    }

    return null;
  }

  parseAddress(address) {
    const result = {};
    const addressItems = address.split(',');

    if (addressItems.length === 3) {
      result.country = addressItems[ADDRESS_FIELDS.COUNTRY].trim();
      result.province = addressItems[ADDRESS_FIELDS.PROVINCE].trim();
      result.city = addressItems[ADDRESS_FIELDS.CITY].trim();

      if (result.country === COUNTRY_USA) {
        result.stateCode = this.get_state_code(result.province);
        result.value = `${result.city}, ${result.stateCode}`;
      } else {
        result.value = result.province ? 
          `${result.city}, ${result.province} ${result.country}` :
          `${result.city}, ${result.country}`;
      }
    } else {
      this.logger.error('Unexpected Location format');
      result.value = address;
    }

    return result;
  }

  async loadOptoutPage(page) {
    const optoutUrl = this.site.optout_url;

    const result = await this.tryOpenUrl(page, optoutUrl, TIMEOUT_OPTOUT_PAGE);

    if (!result.statusCode) {
      return await this.tryToProcessLoaded(page, result, SELECTOR_OPTOUT_FOR_URL, TIMEOUT_OPTOUT_PAGE);
    }

    return result.statusCode;
  }

  async tryToProcessLoaded(page, result, selector, timeout, status = StatusCodes.OK) {
    try {
      await page.waitForSelector(selector, { timeout: timeout });
    } catch(e) {
      this.logger.warn(`Waited for selector ${selector} - failed (${e})`);
      return StatusCodes.REQUEST_TIMEOUT;
    }

    this.logger.warn(`Waited for selector ${selector} - succeeded`);

    return status;
}

  notifyUi(error) {
    this.logger.error(error);
  }

  async optout(optoutJob, browser) {
    const page = await browser.newPage(this.proxy);
    await page.exposeFunction('logError', this.logger.error);

    if (this.logConsoleForOptout) {
      page.on('console', (...args) => {
        this.notifyUi(args[0]);
      });
    }

    const statusCode = await this.loadOptoutPage(page);

    switch(statusCode) {
      case StatusCodes.OK: {
        return await this.fillTheOptoutPage(page, optoutJob);
      }
      case StatusCodes.REQUEST_TIMEOUT: {
        return false;
      }
    }
  }

  async confirmOptoutSucceeded(page) {
    const msg = await this.textContent(page, SELECTOR_OPTOUT_FOR_THANK_YOU);
    
    return !!(msg && msg.match(/Your request has been received/));
  }

  async fillTheOptoutPage(page, optoutJob) {
    const url = optoutJob.getParam('url');
    const email = optoutJob.getParam('email');
    const linkedin = optoutJob.getParam('linkedin');

    this.logger.warn(`Filling ${SELECTOR_OPTOUT_FOR_URL} with ${url}`);
    await page.locator(SELECTOR_OPTOUT_FOR_URL).fill(url);
    await sleep(1);

    this.logger.warn(`Filling ${SELECTOR_OPTOUT_FOR_EMAIL} with ${email}`);
    await page.locator(SELECTOR_OPTOUT_FOR_EMAIL).fill(email);
    await sleep(2);

    if (linkedin) {
      this.logger.warn(`Filling ${SELECTOR_OPTOUT_FOR_LINKEDIN} with ${linkedin}`);
      await page.locator(SELECTOR_OPTOUT_FOR_LINKEDIN).fill(linkedin);
      await sleep(3);
    }
        
    this.logger.warn(`Checking ${SELECTOR_OPTOUT_FOR_REMOVE_CHECKBOX}`);
    await page.locator(SELECTOR_OPTOUT_FOR_REMOVE_CHECKBOX).check();
    await sleep(1);

    if (await this.captchaSolver.solveRecaptchaV2Token(page, '.g-recaptcha')) {
      this.logger.debug("captcha success, submitting");
      await page.click(SELECTOR_OPTOUT_FOR_SUBMIT);

      await sleep(3);

      this.optout_success = await this.confirmOptoutSucceeded(page);

      return this.optout_success;
    }

    this.logger.debug("Captcha solve failed");
    return false;
}

  async verify_optout(job, browser) {
    const url = job.report_listing.url;
    
    const page = await browser.newPage(this.proxy);

    const result = await this.tryOpenUrl(page, url, TIMEOUT_VERIFY_OPTOUT_PAGE);
    
    if (!result.statusCode) {
      const status = await this.tryToProcessLoaded(page, result, SELECTOR_VERIFY_OPTOUT, TIMEOUT_VERIFY_OPTOUT_PAGE);
      if (status != StatusCodes.OK && result.error) {
        return false;
      }
    }

    try {
      const nameHeader = await page.locator(SELECTOR_VERIFY_OPTOUT);
      const count = await nameHeader.count();
      return count === 0;
    } catch(e) {
      this.logger.debug(e);
      return false;
    }
  }
} 

module.exports = ZoomInfo;
