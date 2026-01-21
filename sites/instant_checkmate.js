const BaseSite = require("./base_site");
const {sleep, USER_AGENTS} = require("../lib/utils");
const logger = require("../lib/logger");
const _ = require("lodash");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");
const crypto = require('crypto')

class InstantCheckmate extends BaseSite {
  is_browser_required(operation, job = null) {
    if (operation == 'scrape') {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return 'playwright';
  }

  async scrape(job, browser) {
    let idx = 1;
    let pageUrl = job.url.replace(/http:/i, 'https')

    const page = await browser.newPage(this.proxy);

    try {
      await page.goto(pageUrl);
    } catch (e) {
      // let it try to check dom
    }

    await this.wait_for_cloudflare(page);

    let results;
    let listings = [];
    try {
      await page.waitForSelector('#people div.person', {timeout: 10000});
      results = await page.$$('#people div.person');
    } catch (e) {
      results = []
    }
    if (results && results.length > 0) {
      this.logger.debug("instant checkmate listings found " + results.length)
      try {
        listings = await this.scrape_page(page, pageUrl, idx)
        idx += listings.length
      } finally {
        await this.db.crawl_listings.saveListings(job, listings);
      }
    } else {
      let error = await this.textContent(page, '#no-results-header');
      if (error) {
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

  async scrape_page(page, pageUrl, idx) {
    let results = await page.$$('#people .person');
    let listings = []

    await Promise.all(results.map(async (element) => {
      try {
        let pid = await page.evaluate(el => el.getAttribute('data-person-id'), element)
        let transaction = await page.evaluate(el => el.getAttribute('data-transaction-id'), element)
        let index = await page.evaluate(el => el.getAttribute('data-lexis-order'), element)
        let name = await page.evaluate(el => el.getAttribute('data-name'), element)
        if (name) {
          name = name.replace(/\./g, '')
        }
        let age = await page.evaluate(el => el.getAttribute('data-age'), element)
        let url = pageUrl.replace(/results/, 'submit')
        url += '&pid=' + encodeURIComponent(pid) + '&transaction_id=' + encodeURIComponent(transaction) + '&index=' + index;


        if (age == '999' || !age || age == '0') {
          age = null
        }
        let aliases = []
        let cities = []
        let relatives = []

        aliases = (await this.textContent(element, '.aliases'))
        if (aliases) {
          aliases = aliases.replace(/aka:/, '').replace(/\./g, '').trim().split(/,[\s]*/);
        }
        aliases = _.uniq([name].concat(aliases))
        let cities_obj = await element.$$('.location ul li');
        cities = _.uniq(await Promise.all(cities_obj.map(async (el) => {
          return (await page.evaluate(el => el.innerText, el)).trim();
        })));
        let relatives_obj = await element.$$('.relatives ul li');
        relatives = _.uniq(await Promise.all(relatives_obj.map(async (el) => {
          return (await page.evaluate(el => el.innerText, el)).trim();
        })));
        cities = cities.sort();
        aliases = _.uniq(aliases).sort();
        relatives = relatives.sort();

        let hashStr = (age || '') + cities.join('') + aliases.join('') + relatives.join('');
        if (cities.length == 1 && relatives.length == 0 && aliases.length == 0) {
          // no relatives, aliases or past locations.  so add listing index to hash to capture duplicate listings in results.
          hashStr += index;
        }
        const id = crypto.createHash('sha1').update(hashStr.replace(/[\s]+/g, '').toLowerCase()).digest('hex')

        aliases.shift();

        listings.push({
          index: idx,
          url: url,
          unique_id: id,
          name: name,
          age: age,
          aliases: aliases.join("\n"),
          address: cities.shift(),
          cities: cities.join("\n"),
          relatives: _.uniq(relatives).join("\n"),
          found_in_last_crawl: true
        });
        idx = idx + 1
      } catch (e) {
        throw e;
      }
    }));
    return listings;
  }

  async optout(job, browser) {
    let listing = job.report_listing
    let optout_url = job.report_listing.url;

    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    await this.wait_for_cloudflare(page);

    let email_field = await page.waitForSelector("input[name=email]", {timeout: 20000})

    if (email_field) {
      let email = job.getParam('email')
      await page.fill('input[name=email]', email || 'something@mailinator.com');

      if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
        let btn = await page.waitForSelector("#search-form-wrapper button.button-green", {timeout: 20000})
        if (btn) {
          await page.click('#search-form-wrapper button.button-green');
          await page.waitForSelector("span.email-sent", {timeout: 30000})
          if (listing.operator_id) {
            let metadata = await this.db.operator_metadata.getOrCreate(listing.operator_id);
            if (metadata.removals_password && email.replace(/\+[^@]+/, '') == metadata.removals_email) {
              this.logger.debug("optout success, triggering email confirmation");
              (await this.db.email_confirmations.findAll({where: {report_listing_id: job.report_listing_id}})).forEach(async (oldConfirm) => {
                oldConfirm.status = 'replaced';
                await oldConfirm.save();
              });

              let confirm = await this.db.email_confirmations.create({
                report_listing_id: job.report_listing_id,
                people_search_site_id: listing.people_search_site_id,
                email: job.getParam('email'),
                subject: 'CONFIRMATION REQUIRED: Please Complete Your InstantCheckmate Opt Out Request',
                link_pattern: 'instantcheckmate.com/c/',
                success_pattern: 'Complete!|Your request has been received',
                browser: true,
                status: 'pending',
                operator_id: listing.operator_id,
                email_provider: job.getParam('email_provider')
              });
              await new RubyEmailConfirmWorker().sendMessage(confirm.id, 0);
              this.logger.debug("Instant Checkmate: optout submission success");
              this.optout_success = true;
              return true;
            }
          }
        } else {
          this.logger.debug("Instant Checkmate: Submit button not found");
          return false;
        }
      } else {
        this.logger.debug("Instant Checkmate:: captcha solve failed");
        return false;
      }
    } else {
      this.logger.debug("Instant Checkmate:: email field not found");
      return false;
    }
  }

  async verify_optout(job, browser) {
    let listing_url = job.report_listing.url;
    let results_url = listing_url.replace(/results/, 'submit')

    const page = await browser.newPage(this.proxy);
    await page.goto(results_url, {timeout: 10000});
    let results;
    let listings = [];
    let idx = 1;
    try {
      await page.waitForSelector('#people div.person', {timeout: 10000});
      results = await page.$$('#people div.person');
    } catch (e) {
      results = []
    }

    if (results && results.length > 0) {
      listings = await this.scrape_page(page, results_url, idx)
      if (listings) {
        let found = listings && listings.find((listing) => {
          return listing.unique_id == job.report_listing.unique_id
        });
        return !found
      } else {
        return true
      }
    } else {
      return true;
    }
  }

}

module.exports = InstantCheckmate;
