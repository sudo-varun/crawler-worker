const {StructuredBaseSite} = require('./structuredBaseSite');
const Google = require('./google');
const {eachSeries} = require('async');


class GoogleSearchSite extends StructuredBaseSite {
    async scrape(job, browser) {
        const {Operations} = await import("@Abine/common");
        const config = await this.packageService.getOperationConfig({ name: this.site.name, operation: Operations.Scrape });

        const input = await this.getScrapeInput(job);
        const options = this.getScrapingOptions(config);

        const scrapeUrl = job.next_page_url || ((config && config.getScrapeUrl) ? config.getScrapeUrl(input) : job.url);

        const context = {
            options,
            browser,
            input: await this.getScrapeInput(job),
            scraperClass: await this.getScraper()
        };

        try {
            this.logger.debug(`scraping ${scrapeUrl}`);
            const googleResults = await this.getGoogleSearchResults(scrapeUrl, options.resultUrlPattern)
            this.logger.debug(`got ${googleResults.length} results from google`);
            context.utilities = await this.getUtilities(Operations.Scrape, this.getUtilitiesOptions());
            this.storage = context.utilities.storage;
            if (googleResults.length === 0) {
                return {code: 200, message: 'No results found'}
            }

            await this.processUrls(googleResults, context, async (scraper) => await scraper.scrape());

        } catch (e) {
            this.logger.debug(e);
            throw e;
        }finally {
            await job.saveListings(this.db, this.storage.listings);
            const numResults = this.storage.listings.length;
            job.num_results += numResults;
            await job.save();
        }
    }

    async preparePage(page) {
    }

    async savePageInCache(input, googleResult) {
    }

    async getGoogleSearchResults(url, resultUrlPattern = null) {
        const googleSite = await this.db.people_search_sites.findOne({where: {domain: 'google.com'}});

        const google = new Google(googleSite, this.logger, this.services);

        let googleResults = await google.scrape_without_save({url});

        if (resultUrlPattern) {
            // exclude results that do not match desired url pattern
            googleResults = googleResults.filter((googleResult) => googleResult.url.match(resultUrlPattern));
        }

        return googleResults;
    }

    async processUrls(googleResults, context, execute) {
        const {scraperClass, input, browser, options} = context;
        let page, operator;
        const maxUses = options.restartBrowserAfter ?? null;
        let numOfUses = 0;
        const initialTimeout = options ? (options.initialTimeout ?? 60000) : 60000;

        await eachSeries(googleResults, async (googleResult) => {
            const dbListing = await this.alreadyProcessed(input, googleResult);
            if (dbListing) {
                this.logger.debug("listing/page already processed")
                return;
            }
            if (maxUses && numOfUses === maxUses) {
                await browser.close();
                this.logger.debug(`browser used max number of times ${maxUses}, restarting`)
                numOfUses = 0;
                page = null;
            }
            if (!page) {
                page = await browser.newPage(this.proxy);
                operator = new scraperClass(page, await this.getLogger(), context.utilities, input, options);
                await this.preparePage(page);
            }
            const response = await page.goto(googleResult.url, {timeout: initialTimeout});
            this.logger.debug(JSON.stringify({status: response.status()}));
            this.logger.debug(input.hasCloudFlareCaptcha ? "has cloudflare captcha, selector: " + input.success_selector : "no cloudflare captcha");

            if (input.hasCloudFlareCaptcha) await this.waitForCloudFlareCaptcha(page, input.success_selector);
            if (response.status() === 410) {
                this.logger.debug("Page not found");
                return;
            }
            await this.savePageInCache(input, googleResult);
            numOfUses++;
            return await execute(operator);
        });
    }

    async alreadyProcessed(input, googleResult) {
        return await this.db.crawl_listings.findOne({
            where: {
                crawl_id: input.crawl_id,
                people_search_site_id: input.people_search_site_id,
                found_in_last_crawl: 1,
                url: googleResult.url
            }
        });
    }

    async waitForCloudFlareCaptcha(page, selector) {
        const solved = await page.waitForSelector(selector, {timeout: 300000}).catch(() => false);
        if (!solved) {
            this.logger.debug("cloudflare captcha not solved");
            throw new Error("cloudflare captcha not solved");
        }
        this.logger.debug("cloudflare captcha solved");
        return solved;
    }
}

module.exports = {GoogleSearchSite};
