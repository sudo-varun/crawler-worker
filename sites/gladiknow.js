const BaseSite = require("./base_site");
const {sleep} = require("../lib/utils");
const _ = require("lodash");
const BrowserPools = require("../enums/browser_pools");
const Operation = require("../enums/operations");


class Gladiknow extends BaseSite {
    is_browser_required(operation, job = null) {
        return true;
    }

    preferred_pool(operation) {
        return BrowserPools.BrightData;
    }

    async scrape(job, browser) {
        let idx = 1;
        let pageUrl = job.url.split('index-people').shift();

        const page = await browser.newPage(this.proxy);

        await page.goto("https://gladiknow.com/").catch(() => null)
        let parts = job.url.split('/').reverse();
        let name = parts[1].replace(/\%20|\+/g, ' ')
        let address = parts[0].replace('%20', ' ').replace(/^,*/, "")

        const serverError = await page.$eval('h1', element => element.textContent).catch(() => null)
        if (serverError && serverError.includes('Server Error')) {
            this.logger.debug('Server Error')
            return
        }
        await this.goToResultsPage(page, name, address)
        let results;
        let listings = [];
        try {
            await page.waitForSelector('div.pt-3.pt-lg-4', {timeout: 10000});
            results = await page.$$('div.pt-3.pt-lg-4');
        } catch (e) {
            results = []
        }
        if (results && results.length > 0) {
            this.logger.debug("Gladiknow listings found " + results.length)
            try {
                listings = await this.scrape_page(page, pageUrl, idx)
                idx += listings.length
            } finally {
                await this.db.crawl_listings.saveListings(job, listings);
            }
        } else {
            let form = await page.$('#form1');
            let premium_url;
            if (form) {
                premium_url = await page.evaluate(el => el.getAttribute('action'), form);
            }
            if (premium_url && premium_url.match('gladiknow.com/index-people/')) {
                this.logger.debug("premium listings found for " + pageUrl);
                try {
                    let age = '', aliases = '', address=[], past_address=[], relativesArray=[], phone, email;
                    const id = await premium_url.match(/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}/g)[0] ?? "";
                    const name = await this.textContent(page, ".card .col-12 h2.font-weight-900")
                    const first_list = (await this.textContent(page, '.card .row .col-12 .col-xl-8')).split("\n")
                    first_list.forEach(item => {
                        if (item.match(/current age/ig)) {
                            age = item.replace(/current age:/i, '').trim()
                        }
                        if (item.match(/also known as/ig)) {
                            aliases = item.replace(/also known as:/ig, '').trim().split(', ').join("\n")
                        }
                    })
                    let second_list = await page.$$('.card .row .col-lg-10 h3.text-body');
                    await Promise.all(second_list.map(async row => {
                        const text = await this.textContent(page, row);
                        if(!text) return;
                        if (text.match(/lives at/ig)) {
                            address = text.replace(/lives at:/ig, '').replace(/\n/g, '').trim()
                        }
                        if (text.match(/past addresses:/ig)) {
                            past_address = text.replace(/past addresses:|\n|\((.*?)\)/ig, '').trim()
                        }
                        if (text.match(/related to:/ig)) {
                            relativesArray = text.replace(/related to:|\n|\((.*?)\)/ig, '').trim().split(/ ?, /)
                        }
                        if (text.match(/\(\d{3}\) \d{3}-\d{4}/)) {
                            phone = text.match(/\(\d{3}\) \d{3}-\d{4}/)[0].replace(/[\D]/g, '')
                        }
                        if (text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g)) {
                            email = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g)[0]
                        }
                    }));
                    listings.push({
                        index: idx,
                        url: premium_url,
                        unique_id: id,
                        name: name,
                        address: address,
                        cities: past_address,
                        relatives: relativesArray.join("\n"),
                        aliases: aliases,
                        age: age,
                        phones: phone,
                        emails: email,
                        found_in_last_crawl: true
                    })
                    idx = idx + 1;
                } finally {
                    await this.db.crawl_listings.saveListings(job, listings);
                }
            } else {
                let error = await this.textContent(page, 'h3.font-weight-600');
                if (error && error.match(/0 records/i)) {
                    this.logger.debug("No listings found for " + pageUrl);
                } else {
                    error = await this.textContent(page, 'body');
                    if (error && error.match(/Max search limit hit/i)) {
                        throw "Max search limit hit";
                    } else {
                        error = await this.textContent(page, 'span.fa-stack .fa.fa-stack-1x.font-arial span');
                        if (error && error === "0") {
                            this.logger.debug("No listings found for " + pageUrl);
                        } else {
                            throw "unknown error";
                        }
                    }
                }
            }
        }
        job.num_results = idx - 1
        await job.save()
        job.crawl.num_results = await this.db.crawl_listings.count({where: {crawl_id: job.crawl_id}});
        await job.crawl.save();
    }

    async scrape_page(page, pageUrl, idx) {
        this.logger.debug("scraping normal listings page")
        let results = await page.$$('div.pt-3.pt-lg-4');
        let listings = [];
        let baseUrl = pageUrl.replace(/(?<=[a-z])\/.+$/i, '')

        await Promise.all(results.map(async (element) => {
            let anchor = await element.$('a.btn-animated-2');
            let url;
            if (anchor) {
                url = await page.evaluate(el => el.getAttribute('href'), anchor);
            }
            let id;
            try {
                id = await url.split('/').reverse()[1];
            } catch (e) {
            }
            if (!id) return;
            let name = await this.textContent(element, "h2.d-inline.mt-5");
            let age = await this.textContent(element, "h3.d-inline.ml-3 span.font-weight-900");
            let cities = [], relatives = [], aliases = [];

            let ul_list = await element.$$('ul.list-unstyled li');
            await Promise.all(ul_list.map(async (row) => {
                let text = await this.textContent(page, row);
                text = _.trim(text);
                if (!text) return;
                if (text.match(/Also known As/i)) {
                    aliases = _.trim(text.replace(/Also known As:/i, '')).split(', ');
                }
                if (text.match(/Lives at/i)) {
                    const cityText = text.replace(/lives at:|\n|\((.*?)\)/ig, '').trim();
                    cities.push(cityText);
                }
                if (text.match(/Past addresses/i)) {
                    const cityText = text.replace(/past addresses:|\n|\((.*?)\)/ig, '').trim();
                    cities.push(cityText);
                }
                if (text.match(/Related to/i)) {
                    relatives = text.replace(/related to:|\n|\((.*?)\)/ig, '').trim().split(/, /)
                }
            }));
            if (!url.match(/^http/)) {
                url = baseUrl + url;
            }
            relatives = [...new Set(relatives)]
            listings.push({
                index: idx,
                url: url,
                unique_id: id,
                name: name,
                address: cities.pop(),
                cities: cities.join("\n"),
                relatives: relatives.join("\n"),
                aliases: aliases.join("\n"),
                age: age,
                found_in_last_crawl: true
            });
            idx = idx + 1
        }));
        return listings;
    }

    async optout(job, browser) {
        let listing = job.report_listing
        let optout_url = listing.url
        const name = job.getParam('name')
        const address = job.getParam('address')
        const page = await browser.newPage(this.proxy);
        const response = await page.goto(optout_url).catch(() => {
        });
        const mainPage = await page.$eval('h1.main-title.mt-0', el => el.textContent).catch(() => null)
        if(mainPage && mainPage.match(/free people search/i)) {
          await this.goToResultsPage(page, name, address)
          this.logger.debug("going to detail page");
          await this.goToDetailPage(page, optout_url)
        }
        await sleep(10)

        let optout_link = await this.opt_out_info(page)

        if (optout_link) {
            await page.evaluate(() => {
                [...document.querySelectorAll('a')].find(element => element.textContent === 'OPT OUT/REMOVE MY DATA').click();
            });
            await sleep(5)
            let h1
            try {
                await page.waitForSelector(".pt-5 .container h2", {timeout: 300000})
                h1 = await this.textContent(page, ".pt-5 .container h2");
            } catch (e) {
                throw "error going to optout page: " + e;
            }

            if (h1 && h1.match('Remove My Info/Opt Out')) {
                let link = (await page.$$eval('a', a => a
                    .filter(a => a.textContent === 'REMOVE MY INFORMATION')
                ))
                if (link) {
                    let captcha = await page.$('.g-recaptcha');
                    if (captcha) {
                        if (await this.captchaSolver.solveRecaptchaV2Token(page)) {
                            await sleep(5);
                        } else throw "captcha solving failed";
                    }
                    await page.evaluate(() => {
                        [...document.querySelectorAll('a')].find(element => element.textContent === 'REMOVE MY INFORMATION').click();
                    });
                    await sleep(2);
                    const successLink = (await page.$$eval('a', a => a
                        .filter(a => a.textContent === 'YOUR DATA IS NOW REMOVED FROM GLAD I KNOW')
                    ))
                    if (successLink) {
                        this.optout_success = true;
                        return true;
                    } else {
                        this.logger.debug("Gladiknow: success message not found");
                        return false;
                    }
                }
            } else {
                let link = (await page.$$eval('a', a => a
                    .filter(a => a.textContent === 'YOUR DATA IS NOW REMOVED FROM GLAD I KNOW')
                ))
                if (link.length > 0) {
                    this.logger.debug("Gladiknow: success message found");
                    this.optout_success = true;
                    return true;
                } else {
                    this.logger.debug("Gladiknow: success message not found");
                    return false;
                }
            }
        } else {
            const pageText = await page.evaluate((selector) => document.querySelector(selector).textContent, '.page-title').catch(() => null)
            if(pageText && pageText.match(/page removed/ig)) {
                this.logger.debug('Page already removed')
                this.optout_success = true;
                return true;
            }
            this.logger.debug("Gladiknow: optout link not found");
            return false;
        }
    }

    async goToResultsPage(page, name, address) {
        const adBanner = await page.waitForSelector('#modal.show', {timeout: 300000}).catch(() => null);
        if(adBanner) {
            const closeBtn = await page.waitForSelector('.modal .close').catch(() => null);
            await closeBtn.click();
        }
        let name_field = await page.waitForSelector('#person-name')
        const sanitized_name = name.replace(/\.+/ig, '').trim()
        let location_field = await page.waitForSelector('#person-location')
        if (name_field && location_field) {
            await page.evaluate(() => {
                const name_field = document.querySelector('input#person-name');
                name_field.removeAttribute('autocomplete');
                name_field.removeAttribute('oldautocomplete');
            });
            await page.type('input#person-name', sanitized_name);

            await sleep(2);
            await page.waitForSelector('input#person-location');
            await page.evaluate(() => {
                const locationInput = document.querySelector('input#person-location');

                locationInput.removeAttribute('autocomplete');
                locationInput.removeAttribute('oldautocomplete');
            });
            await page.type('input#person-location', address);

            await sleep(2);

            const options = await page.$$('div.easy-autocomplete-container div.eac-item');
            const optionsCount = await options.length
            for (let i = 0; i < optionsCount; i++) {
                // Get text of nth value
                const text = await options[i].evaluate(node => node.textContent);
                // if text matches the expected value
                if (_.trim(text.toLowerCase().replace(/[^a-z]+/g, '')) === _.trim(address.toLowerCase().replace(/[^a-z]+/g, ''))) {
                    // click and break loop
                    await options[i].click()
                    break;
                }
            }
            // await page.evaluate(el => el.click(), el)
        }
        await sleep(10);
        try {
            const searchBtn = await page.waitForSelector('.search-span-btn', {timeout: 5000});
            await searchBtn.click();
            await sleep(20)
        } catch (e) {}
    }
    async goToDetailPage(page, listing_url) {
      const results = await page.$$('div.pt-3.pt-lg-4');
      let baseUrl = page.url().replace(/(?<=[a-z])\/.+$/i, '')
      baseUrl = baseUrl.replace(/\/$/, '')
        this.logger.debug("baseUrl: " + baseUrl);
      for(let i = 0; i < results.length; i++) {
        const result = results[i];
        let anchor = await result.$('a.btn-animated-2');
        const href = await page.evaluate(el => el.getAttribute('href'), anchor);
        this.logger.debug("href: " + href);
        const fullUrl = baseUrl + href;
        this.logger.debug("fullUrl: " + fullUrl);
        this.logger.debug("listing_url: " + listing_url);
        if(fullUrl === listing_url) {
          this.logger.debug("clicking anchor");
          await anchor.click();
          await sleep(10);
          break;
        }
      }
    }

    async opt_out_info(page) {
        let links = [];
        let link = null;
        links = await page.$$('.text-white a, p.text-right a');
        await Promise.all(links.map(async (obj) => {
            if (_.trim(await this.textContent(page, obj)).match("OPT OUT/REMOVE MY DATA")) {
                link = obj
            }
        }));
        return link
    }

    async verify_optout(job, browser) {
        const listing_url = job.report_listing.url;
        const page = await browser.newPage(this.proxy);
        await page.goto(listing_url).catch(() => {
        });
        await sleep(2);
        let optout_link = await this.opt_out_info(page)
        return !optout_link
    }
}

module.exports = Gladiknow;
