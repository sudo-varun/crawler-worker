const { sleep, random_in_range } = require("../lib/utils");
const BaseSite = require("./base_site");
const url = require("url");
const crypto = require('crypto');
const BrowserPools = require("../enums/browser_pools");
const Operations = require("../enums/operations");
const SiteHandlerError = require("../exceptions/siteHandlerError");

const TIMEOUT_OPTOUT = 200000;
const ALL_STATES = 'all';

const filterByUniqueId = (record, context) => record.unique_id === context.uniqueId;

class PrivateRecords extends BaseSite {
  constructor(site, logger, services) {
    super(site, logger, services, { timeoutConfirmation: 60000 });
  }

  is_browser_required(operation, job = null) {
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  #firstNameSelector = 'input[id="firstName-bottom"]';
  #lastNameSelector = 'input[id="lastName-bottom"]';
  #citySelector = 'input[id="city-bottom"]';
  #stateSelector = '#state-bottom';
  #submitSelector = '#bottomModifySearch button.btn-primary';
  #notSureButtonSelector = "//button[contains(text(), 'not sure.')]";
  #specifyLocationSelector = 'div[id="reSearch cityState"] .btn-primary';
  #pleaseRefineText = 'Please refine your search';
  #notFound = 'We were unable to find any search results for';

  #searchParams = new Map([
    ['first_name', { selector: this.#firstNameSelector }],
    ['last_name', { selector: this.#lastNameSelector }],
    ['city', { selector: this.#citySelector }],
    ['state', { selector: this.#stateSelector, combo: true }]
  ]);

  async #fillSearchForm(page, params) {
    for (let [paramName, options] of this.#searchParams) {
      const param = params[paramName];
      if (param) {
        if (options.combo === true) {
          await page.selectOption(options.selector, param);      
        } else {
          await page.locator(options.selector).fill(param);
        }

        await sleep(random_in_range(1, 3));
      }
    }
  }

  async #specifyLocation(page, city, state) {
    try {
      await page.waitForSelector(this.#specifyLocationSelector, { timeout: 15000 });
      if (city && state) {
        await (await page.locator(this.#specifyLocationSelector)).click();
      } else {
        await (await page.locator(this.#notSureButtonSelector)).click();
      }
    } catch (error) {
      this.logger.debug('No city/state question');
    }
  }

  async #specifyAge(page) {
    try {
      await page.waitForSelector('h4[id="retryQuestion-age"]', { timeout: 15000 }); //'.btn-default'
      await (await page.locator(this.#notSureButtonSelector)).click();
    } catch (error) {
      this.logger.debug('No age question');
    }
  }

  async navigate_to_results_page(page, params, operation) {
    await page.waitForSelector(this.#firstNameSelector, {timeout: 120000});

    await page.locator('#spinner-wrapper').waitFor({ state: 'hidden' });

    if (!params['city'] && !params['state']) {
      params['state'] = ALL_STATES;
    }

    await this.#fillSearchForm(page, params);

    const button = (await page.locator(this.#submitSelector)).first();

    if (await button.isDisabled()) {
      throw new SiteHandlerError(this.constructor.name, operation, 'Search button is disabled');
    }
    
    await button.click();

    await this.#specifyLocation(page, params['city'], params['state']);

    await this.#specifyAge(page);
  }

  async extract_listing(element, idx, url) {
    const name = await this.textContent(element.locator('h3'));
    const age = (await this.textContent(element.locator('h4')) || '').trim().split(': ')[1];
    let relatives = (await this.textContent(element.locator('div:nth-of-type(2)')));

    if (relatives) {
      relatives = relatives.split(': ')[1].replace(/See Less -/, '').trim().split(',  ');
    } else {
      relatives = [];
    }

    let cities = (await this.textContent(element.locator('div:nth-of-type(3)')));

    if (cities) {
      cities = cities.split(': ')[1].replace(/See Less -/, '').trim().split(',  ');
    } else {
      cities = []
    }

    const address = cities.shift() || '';
    const hashStr = name.trim() + (age || '').toString() + address + relatives.sort().join('') + cities.sort().join('');
    const id = crypto.createHash('sha1').update(hashStr.replace(/\s+/g, '').toLowerCase()).digest('hex');

    return {
      index: idx,
      url: url,
      unique_id: id,
      name: name,
      age: age ?? null,
      address: address,
      relatives: relatives.join("\n"),
      cities: cities.join("\n"),
      found_in_last_crawl: true,
    }

  }

  async  *iterateLocator(locator, start = 0) {
    for (let index = start; index < await locator.count(); index++) {
      yield locator.nth(index)
    }
  }

  fixVerifyLink(link) {
    const fixedLink = link.replace(/&amp;/g, '&');
    const url = (new URL(fixedLink)).searchParams.get('url');
    if (!url) {
      this.logger.error(`${PrivateRecords.name}.fixVerifyLink:  No url for confirmation! ${link}`);

      return fixedLink;
    }  

    return url;
  }

  async goto(searchUrl, page, operation) {
    const params = url.parse(searchUrl, true).query;

    await sleep(2);
    await page.goto(searchUrl, {
      timeout: TIMEOUT_OPTOUT,
    });

    await this.navigate_to_results_page(page, params, operation);

    await sleep(30);

    if (await this.#hasRefineWarning(page)) {
      if (operation === Operations.Scrape) {
        return { refineRequested: true };
      }

      throw new SiteHandlerError(this.constructor.name, operation, `Search must be refined for ${searchUrl}!`);
    }

    return { refineRequested: false };
  }

  async #hasRefineWarning(page) {
    const refineWarning = await page.getByText(this.#pleaseRefineText);

    if (await refineWarning.count() > 0) {
      this.logger.debug(await refineWarning.innerHTML());
    
      if (await refineWarning.isVisible()) {
        return true;
      }
    }

    return false;
  }

  async scrape(job, browser) {
    const url = job.url;
    const page = await browser.newPage(this.proxy);

    const result = await this.goto(url, page, Operations.Scrape);

    if (result.refineRequested) {
      job.num_results = 0;
    } else {
      let context = { url, results: [] };
      const listings = (await this.#walkThroughResults(page, context)).map((item) => item.listing);
    
      this.logger.debug(`${this.constructor.name}.${Operations.Scrape} for url ${url} found ${listings.length}`);
      if (listings.length > 0) {
        await job.saveListings(this.db, listings);

        this.logger.debug(`${this.constructor.name}.${Operations.Scrape} for url ${url} saved ${listings.length} lisitngs`);
      }

      job.num_results = listings.length;
    }

    job.save();
  }

  async optout(job, browser) {
    const url = job.getParam('url');
    const id = job.getParam('id');
    const page = await browser.newPage(this.proxy);

    await this.goto(url, page, Operations.Optout);

    let context = { uniqueId: id, url, results: [] };
    const results = await this.#walkThroughResults(page, context, filterByUniqueId);

    const found = results.length === 1 ? results[0] : null;

    if (!found) {
      this.logger.debug(`Listing was already removed ${url}, id: ${id}`);
      this.optout_success = true;
      return true;
    }

    return await this.doActualOptout(page, job, found.listing, found.element);
  }

  async doActualOptout(page, job, listing, element) {
    this.logger.debug('Found correct listing to remove');

    await element.locator('#selectPersonButton').click();
    try {
      await page.waitForSelector('#emailAddress', { timeout: 20000 });
      await page.locator('#emailAddress').fill(job.getParam('email'));
      await page.locator('#fullName').fill(listing.name);
      await page.locator('#address').fill(listing.address);
      await page.locator('#phoneNumber').fill('5417543010');

      await sleep(30);

      try {
        const utilities = await this.getUtilities(Operations.Optout);
        const captchaSolver = await utilities.getCaptchaSolver(page, this.logger);

        await page.waitForSelector('#recaptcha', { timeout: 100000 });
        let captcha = await page.$('#recaptcha');
        if (captcha) {
          if (await captchaSolver.solveRecaptchaV2Token({cssSelector: '#recaptcha'})) {
            await sleep(10);
          } else {
            this.logger.debug("Private Records: Captcha failed");

            return false;
          }
        } else {
          this.logger.debug('No #recaptcha');
        }
      } catch (error) { this.logger.debug('error: ', error) }

      await page.locator('.content-wrapper .btn-primary').click();
      await sleep(10);

      const message = await this.textContent(page, '.content-box');

      if (message && message.match(/Confirmation email sent./)) {

        await this.emailConfirmationService.schedule(job, this.getEmailConfirmationOptions(job));
        
        this.logger.debug('Private records Opt-out success');
        this.optout_success = true;
        return true;
      } else {
        this.logger.debug("Could not find confirm message")
        return false;
      }

    } catch (error) {
      this.logger.debug("Could not find email field");
      return false;
    }
  }

  async verify_optout(job, browser) {
    const url = job.url;
    const page = await browser.newPage(this.proxy);

    await this.goto(url, page, Operations.Verify);

    let context = { uniqueId: job.optoutId, url, results: [] };
    const results = await this.#walkThroughResults(page, context, filterByUniqueId);

    const listing = results.length === 1 ? results[0] : null;

    return !listing;
  }

  async #walkThroughResults(page, context, filter) {
    const notFound = await page.getByText(this.#notFound);

    if (await notFound.count() > 0) {
      this.logger.debug(await notFound.innerHTML());
    
      if (await notFound.isVisible()) {
        return [];
      }
    }

    let loadMore = await this.#getLoadMoreButton(page);
    context = await this.#lookupRecord(page, context, filter);
    while (!context.done && loadMore) {
      await loadMore.click();
      loadMore = await this.#getLoadMoreButton(page);
      context = await this.#lookupRecord(page, context, filter);
    }

    return context.results;
  }

  async #getResults(page) {
    const result = {};

    await page.waitForSelector('.result', { timeout: 10000 });
    return page.locator('.result');
  }

  async #lookupRecord(page, context, filter) {
    let results = await this.#getResults(page);

    if (!results) {
      context.done = true;
      context.found = false;
      return context;
    }

    let idx = 0;
    for await (const locator of this.iterateLocator(results, context.results.length)) {
      const moreButtons = await locator.locator('.more');
      for await (const more of this.iterateLocator(moreButtons)) {
        await more.click();
      }
      const listing = await this.extract_listing(locator, idx++, context.url);

      if (!filter) {
        context.results.push({ listing, element: locator });
        continue;
      }

      if (filter(listing, context)) {
        context.results.push({ listing, element: locator });
        context.done = true;
        context.found = true;
        return context;
      }
    }

    context.done = false;
    return context;
  }

  async #getLoadMoreButton(page) {
    const locator = await page.locator("a.btn.btn-success");
    return (await locator.count()) > 0 ? locator.first() : null;
  }

  getEmailConfirmationOptions(optoutJob) {
    return { 
      email: optoutJob.getParam('email'),
      subject: 'OptOut Request Confirmation',
      link_pattern: '/mail/click',
      success_pattern: 'Opt-out Confirmed.',
      email_provider: optoutJob.getParam('email_provider')
    }
  } 
}

module.exports = PrivateRecords;