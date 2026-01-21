const BaseSite = require("./base_site");
const {sleep} = require("../lib/utils");
const _ = require("lodash");

class IdTrue extends BaseSite {
  is_browser_required(operation, job = null) {
    return true;
  }

  preferred_pool(operation) {
    if (operation == 'optout') {
      return 'playwright';
    } else {
      return super.preferred_pool(operation);
    }
  }

  async scrape(job, browser) {
    let idx = 1;
    let pageUrl = job.url
    let base_url = pageUrl.replace(/(?<=[a-z])\/.+$/i, '')

    const page = await browser.newPage(this.proxy);

    try {await page.goto(pageUrl, {timeout: 2000}).catch(() => {});}catch(e){}
    await sleep(5);
    let cur_page_url = await page.url();
    if (cur_page_url == 'chrome-error://chromewebdata/') {
      try {await page.goto('https://www.idtrue.com/optout/index.php', {timeout: 5000}).catch(() => {});}catch(e){}
    }

    try{await page.waitForSelector('#first', {timeout: 10000});} catch(e) {}

    // clear fields
    await page.evaluate(() => document.getElementById('first').value='');
    await page.evaluate(() => document.getElementById('last').value='');

    await page.fill('#first', this.get_field_from_query_string(pageUrl, 'first'));
    await page.fill('#last', this.get_field_from_query_string(pageUrl, 'last'));
    await page.evaluate((el, val) => el.value = val, await page.$('#state'), this.get_field_from_query_string(pageUrl, 'state'));
    let state_dropdown = await page.$('#state');

    if (!state_dropdown) {
      throw "State dropdown not found";
    }
    let invalid_state = await page.evaluate(el => !el.value || el.value == 'State', state_dropdown);
    if (invalid_state) {
      this.logger.debug("State is Invalid " + pageUrl);
      return true;
    }

    let captcha = await page.$('.g-recaptcha');
    if (captcha) {
      if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
        await sleep(5)
        try {
          await page.click('.btn-success');
        } catch (e) {
        }
        await page.waitForSelector('#first', {hidden: true});
      } else {
        throw "Captcha Failed";
      }
    }

    let results = [];
    try {
      await page.waitForSelector('table tr', {timeout: 30000});
      await sleep(5);
      results = await page.$$("table tr")
      results.shift(); // remove table header
    } catch(e){ results = []; }

    if (results && results.length > 0) {
      this.logger.debug("id true listings found " + results.length)
      let listings = [];
      try {
        await Promise.all(results.map(async (element) => {
          let url = await element.$eval('.btn-success', el => el.href);
          if (!url.match(/^http/)) {
            url = base_url + url;
          }
          let id = this.get_field_from_query_string(url, 'optoutid');
          let name = (await this.textContent(element, 'td:nth-of-type(1) > div > a')).replace(/[\s]+/g, ' ').trim();
          let age = null, cities = [], relatives = [], aliases = [];
          try {
            age = (await this.textContent(element, 'td:nth-of-type(3) > div')).replace(/[\s]+/g, ' ').replace(/[^0-9]/, '');
          } catch (e) {
          }
          let divs = await element.$$('td:nth-of-type(2) > div');
          cities = _.uniq(await Promise.all(divs.map(async (el) => {
            return (await page.evaluate(el => el.innerText, el)).replace(/[\s]+/g, ' ').trim();
          })));
          divs = await element.$$('td:nth-of-type(4) > div');
          relatives = _.uniq(await Promise.all(divs.map(async (el) => {
            return (await page.evaluate(el => el.innerText, el)).replace(/[\s]+/g, ' ').trim();
          })));
          divs = await element.$$('td:nth-of-type(1) > div');
          aliases = _.uniq(await Promise.all(divs.map(async (el) => {
            return (await page.evaluate(el => el.innerText, el)).replace(/[\s]+/g, ' ').trim();
          })));
          aliases.shift(); // remove main name from aliases
          listings.push({
            index: idx,
            url: url + '&resultUrl=' + encodeURIComponent(pageUrl),
            unique_id: id,
            name: name,
            age: age,
            aliases: aliases.join("\n"),
            relatives: relatives.join("\n"),
            address: cities.shift(),
            cities: cities.join("\n"),
            found_in_last_crawl: true
          });
          idx = idx + 1
        }));
      } finally {
        await this.db.crawl_listings.saveListings(job, listings);
      }
    } else {
      let error = await this.textContent(page, 'h4');
      let success = await page.$(".alert-success"); // sometimes, they return wrong count but they would not have any data
      if (success || (error && error.match(/There were 0 records found for/i))) {
        this.logger.debug("No listings found for " + pageUrl);
      } else {
        throw "unknown error";
      }
    }

    job.num_results = idx - 1
    await job.save()
    job.crawl.num_results = await this.db.crawl_listings.count({where: {crawl_id: job.crawl_id}});
    await job.crawl.save();
  }

  async optout(job, browser) {
    let optout_url = job.getParam('url') // listing.url points to optout page
    optout_url = optout_url.replace(/&resultUrl=.*$/, '')
    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    let email = await page.waitForSelector("#email", {timeout: 20000})

    if (email) {
      await page.fill('#email', job.getParam('email') || 'something@gmail.com');
      await page.click('input[name="check"]');
      if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
        try {await page.click('input[name="submit"]');} catch(e) {}
        try {await page.waitForSelector("h1", {timeout: 60000});} catch(e){}
        let h1 = await this.textContent(page, 'h1');
        if (h1 && h1.match(/This record has already requested to opt out|Confirm Opt-Out by Email/i)) {
          let confirmation_url = 'https://www.idtrue.com/optout/confirm.php?id=' + job.report_listing.unique_id;
          try{await page.goto(confirmation_url);} catch(e) {}
          let success = await this.textContent(page, 'h4');
          if (success && success.match(/Your Record Has Successfully Been Removed!/i)) {
            this.logger.debug("Id True: optout submission success");
            this.optout_success = true;
            return true;
          } else {
            this.logger.debug("Id True: success message not found", success);
            return false;
          }
        } else {
          this.logger.debug("Id True: email sent message not found");
          return false;
        }
      } else {
        this.logger.debug("Id True: captcha solve failed");
        return false;
      }
    } else {
      this.logger.debug("Id True: email field not found");
      return false;
    }
  }

  async verify_optout(job, browser) {
    let listing_url = job.report_listing.url;
    let base_url = listing_url.replace(/(?<=[a-z])\/.+$/i, '');
    let results_url = this.get_field_from_query_string(listing_url, 'resultUrl');
    listing_url = listing_url.replace(/&resultUrl=.*$/, '');

    const page = await browser.newPage(this.proxy);
    await page.goto(results_url, {timeout: 10000}).catch(() => {});
    let results = await page.$$("table tr")
    results.shift(); // remove table header

    let urls = await Promise.all(results.map(async (element) => {
      let url = await element.$eval('.btn-success', el => el.href);
      if (!url.match(/^http/)) {
        url = base_url + url;
      }
      return url;
    }));

    return !urls.includes(listing_url);
  }

}

module.exports = IdTrue;
