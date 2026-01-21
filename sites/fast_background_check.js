const BaseSite = require("./base_site");
const {sleep} = require("../lib/utils");
const _ = require("lodash");

class FastBackgroundCheck extends BaseSite {
  preferred_pool(operation) {
    return 'playwright';
  }

  is_browser_required(operation, job = null) {
    if (operation == 'scrape') {
      // try unblocker for 1st 3 attempts
      if (job.retries >= 1 || job.retries <= 3) {
        return false;
      }
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  async scrape(job, browser) {
    let idx = 1;
    let maxResults = 100;
    let pageUrl = (job.next_page_url || job.url).replace(/http:/, 'https:').replace(/ /g, '-');
    if (job.next_page_url) {
      idx = job.num_results + 1
    }

    const page = await browser.newPage(this.proxy);

    let recaptchaSolved = false;

    while (pageUrl && idx <= maxResults) {
      try {
        await page.goto(pageUrl, {timeout: 30000});
      } catch (e) {}

      await this.wait_for_cloudflare(page);

      let listings = [];
      let results;
      try {
        await page.waitForSelector('.person-container', {timeout: 10000});
        results = await page.$$('.person-container');
      } catch (e) {
        results = []
      }
      if (results && results.length > 0) {
        this.logger.debug("** num results found " + results.length);
        try {
          listings = await this.scrape_page(page, pageUrl, idx)
          idx += listings.length
        } finally {
          await this.db.crawl_listings.saveListings(job, listings);
        }

        pageUrl = null;
        if (idx <= maxResults) {
          let pageLinks;

          try {
            pageLinks = await page.$$(".flex a.relative.inline-flex");
          } catch(e) {
            pageLinks = [];
          }

          for (let i = pageLinks.length-1; i >= 0; i--) {
            let txt = await this.textContent(page, pageLinks[i]);
            if (txt && txt.match(/next/i)) {
              let nextPageUrl = await page.evaluate(el => el.getAttribute('href'), pageLinks[i]);
              job.next_page_url = nextPageUrl;
              job.num_results = idx - 1;
              await job.save();
              throw 'delay';  // cannot process job in same browser.  let it go back to queue.
            }
          }
        }
        job.next_page_url = null;
        job.num_results = idx - 1
        await job.save()
      } else {
        let msg = await this.textContent(page, 'body');
        if (msg && msg.match(/search not found|We could not find/i)) {
          this.logger.debug("No listings found for " + pageUrl);
        } else {
          let captcha = await page.$('.g-recaptcha');
          if (captcha) {
            if (!recaptchaSolved && await this.captchaSolver.solveRecaptchaV2Token(page)) {
              recaptchaSolved = true;
              await page.click('#captcha-form button[type=submit]');
              await sleep(10);
              continue;
            }
            throw "recaptcha failed";
          } else {
            throw "unknown error";
          }
        }
        job.next_page_url = null;
        job.num_results = idx - 1
        await job.save()
        job.crawl.num_results = await this.db.crawl_listings.count({where: {crawl_id: job.crawl_id}});
        await job.crawl.save();

        return;
      }
    }
  }

  async optout(optout, browser) {
    const page = await browser.newPage(this.proxy);
    await this.switch_to_removal_mode(optout, page)
  }

  async switch_to_removal_mode(optout, page, retries = 5) {
    let url = optout.report_listing.url;
    let optout_url = this.site.optout_url
    try {await page.goto(optout_url, {timeout: 10000});} catch(e) {}
    await sleep(10);
    if (retries > 0) {
      let emailField;
      try {emailField = await page.waitForSelector('#email', {timeout: 5000});} catch (e) {}
      if (emailField) {
        await page.fill('#email', optout.getParam('email') || 'something@mailinator.com');
        let agree;
        try {agree = await page.$("#agreement-checkbox");} catch (e) {}
        if (agree) {
          try {await page.evaluate(() => document.querySelector('#agreement-checkbox').checked = true);} catch (e) {}
          if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
            await page.click('#removal button[type=submit]');
            await sleep(5);
            try {await page.waitForSelector('search-input-name', {timeout: 20000})} catch(e) {}
            return await this.remove_listing(page, url, optout, retries - 1);
          } else {
            throw "removal agreement captcha failed";
          }
        }
      } else {
        return await this.solve_captcha_for_optout(page, optout_url, optout, 'optout', retries - 1);
      }
      return await this.solve_captcha_for_optout(page, url, optout, 'optout', retries - 1)
    }
  }

  async solve_captcha_for_optout(page, url, optout, function_type, retries = 5) {
    try {await page.waitForSelector('h1, h2', {timeout: 10000});} catch (e) {}
    let h1 = await this.textContent(page, 'h1, h2');
    if (h1 && h1.match(/Please verify you are a human|Are you human/i)) {
      let captcha = await page.$('.g-recaptcha');
      if (captcha) {
        if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
          await page.click('#captcha-form button[type=submit]');
          await sleep(10);
          return await this.solve_captcha_for_optout(page, url, optout, function_type, retries-1);
        } else {
          this.logger.debug("Bot detection captcha failed");
          return false;
        }
      }
    } else {
      if (function_type === 'optout') {
        return await this.switch_to_removal_mode(optout, page, retries-1);
      } else {
        return await this.remove_listing(page, url, optout, retries-1);
      }
    }
  }

  async remove_listing(page, url, optout, retries = 5) {
    await page.goto(url);

    if (retries > 0) {
      let remove_button;
      try {remove_button = await page.waitForSelector('#record-removal-link', {timeout: 10000})} catch (e) {}
      if (remove_button) {
        try {
          await page.click('#record-removal-link');
        } catch(e) {
          if (e.message.match(/Node is either not clickable/i)) {
            this.logger.debug("Remove button not found, starting over again");
            return await this.switch_to_removal_mode(optout, page, retries - 1);
          }
        }
        await sleep(10);
        let h2;
        try {h2 = await page.waitForSelector('.flex-grow h1', {timeout: 10000})} catch (e) {}
        if (h2) {
          h2 = await this.textContent(page, h2);
          if (h2.match(/Email Verification/i)) {
            this.logger.debug("optout success, triggering email confirmation");

            (await this.db.email_confirmations.findAll({where: {report_listing_id: optout.report_listing_id}})).forEach(async (oldConfirm) => {
              oldConfirm.status = 'replaced';
              await oldConfirm.save();
            });

            let confirm = await this.db.email_confirmations.create({
              report_listing_id: optout.report_listing_id,
              people_search_site_id: optout.report_listing.people_search_site_id,
              email: optout.getParam('email'),
              subject: 'Opt out request for FastBackgroundCheck',
              link_pattern: '/opt-out/verified',
              success_pattern: 'Record Removal Complete|404 - Error',
              browser: true,
              status: 'pending',
              operator_id: optout.report_listing.operator_id,
              email_provider: job.getParam('email_provider')
            });

            await confirm.schedule_email_sqs_job()
            this.optout_success = true;
            return true;
          }
        } else {
          throw "Remove button found, but h2 missing";
        }
      } else {
        let h1 = await this.textContent(page, 'h1');
        if (h1 && h1.match(/search not found/i)) {
          this.logger.debug("already removed");
          this.optout_success = true;
          return true;
        }
        let captcha = await page.$('.g-recaptcha');
        if (captcha) {
          if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
            await page.click('#captcha-form button[type=submit]');
            await sleep(10);
            return await this.remove_listing(page, url, optout, retries-1);
          } else {
            throw "Bot detection captcha failed";
          }
        }
        this.logger.debug("Remove button not found, starting over again");
        return await this.switch_to_removal_mode(optout, page, retries - 1);
      }

      return await this.solve_captcha_for_optout(page, url, optout, 'remove_listing', retries - 1);
    }

    return false;
  }

  async verify_optout(job, browser) {
    const listing_url = job.report_listing.url;
    const page = await browser.newPage(this.proxy);
    try {await page.goto(listing_url, {timeout: 20000});} catch(e) {}

    await this.solve_captcha(page);

    try {await page.waitForSelector('h1', {timeout: 10000});} catch(e) {}

    let h1 = await this.textContent(page, 'h1');
    if (h1 && h1.match(/search not found|this is strange/i)) {
      return true;
    }
    if (!h1) {
      let captcha;
      try {captcha = await page.waitForSelector('.g-recaptcha', {timeout: 10000});} catch(e) {}
      if (captcha) {
        throw "captcha shown";
      }
    }
    this.logger.debug("listing found", h1);
    return false;
  }

  async visit_confirm_link(job, link, page) {
    this.logger.debug("Visiting link " + job.id + " " + link)
    try {await page.goto(link, {timeout: 20000});} catch(e) {}

    await this.solve_captcha(page);

    return await this.verify_success_message(job, link, page);
  }

  async solve_captcha(page) {
    let captcha;
    try {captcha = await page.waitForSelector('.g-recaptcha', {timeout: 10000});} catch(e) {}

    if (captcha) {
      await this.captchaSolver.solveRecaptchaV2Token(page);
      await page.click('#captcha-form button[type=submit]');
      await sleep(10);
      captcha = null;
    }
  }

  async scrape_page(page, pageUrl, idx) {
    await page.waitForSelector('.person-container', {timeout: 10000});
    let results = await page.$$('.person-container');
    let base_url = this.get_base_url(pageUrl);
    let listings = []
    await Promise.all(results.map(async (element) => {
      let name=null, age=null, url=null, urlElement=null;
      try {name = _.trim(await this.textContent(element, 'h2 .text-xl, h3 span.text-xl'));} catch(e) {}
      try {age = _.trim(await this.textContent(element, 'span.whitespace-nowrap strong'));} catch(e) {}
      try {urlElement = await element.$('h2 a.block.w-full.relative, h3 a.block.w-full.relative');} catch(e) {}
      if (!urlElement) return;

      url = await page.evaluate(el => el.getAttribute('href'), urlElement);
      let id = url.split('/').pop();
      if (!url.match(/^https/)) {
        url = base_url + url
      }

      let cities = [], relatives = [], aliases = [], phones = [], elements = [];

      try{elements = await element.$$('.w-full.flex');} catch(e) {}

      await Promise.all(elements.map(async (el) => {
        let mode = await this.textContent(el, 'p');
        let link_mode = [];
        try {link_mode = await el.$$('a');} catch(e) {}

        if (mode && mode.match(/AKA:/i)) {
          let txt = await this.textContent(page, el);
          _.trim(txt.replace(/AKA:/i, '')).split(/•/).forEach((name) => {
            aliases.push(_.trim(name));
          })
        } else if (mode && mode.match(/Relatives/i)) {
          await Promise.all((await el.$$('a')).map(async (link)=>{
            relatives.push(_.trim(await this.textContent(page, link)));
          }));
        }

        await Promise.all(link_mode.map(async (link) => {
          let value = await this.textContent(page, link);
          if (!value) return;
          value = _.trim(value);
          let url = await page.evaluate(el => el.getAttribute('href'), link);
          if (url.match(/phone/i)) {
            phones.push(value.replace(/[^0-9]+/g, ''));
          } else if (url.match(/address/i)) {
            value = value.replace(/( [A-Z][A-Z] [0-9]+)$/, ',$1');

            if (!cities.find((city) => city.includes(value))) {
              cities.push(value);
            }
          }
        }));
      }));

      aliases = _.uniq(aliases);
      relatives = _.uniq(relatives);
      cities = _.uniq(cities);

      if (age && age != 'Deceased') {
        age = age.replace(/[^0-9]+/g, '');
      }

      listings.push({
        index: idx,
        url: url,
        unique_id: id,
        name: name,
        age: age,
        phones: phones.join("\n"),
        aliases: aliases.join("\n"),
        relatives: relatives.join("\n"),
        address: cities.shift(),
        cities: cities.join("\n"),
        found_in_last_crawl: true
      });

      idx = idx + 1
    }));

    return listings;
  }

}

module.exports = FastBackgroundCheck;
