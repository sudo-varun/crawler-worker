const BaseSite = require("./base_site");
const logger = require("../lib/logger");
const _ = require("lodash");
const BrowserPools = require("../enums/browser_pools");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");


class VoterRecords extends BaseSite {
    is_browser_required(operation, job = null) {
        return super.is_browser_required(operation, job);
    }

    preferred_pool(operation) {
        return BrowserPools.BrightData;
    }

    async optout(job, browser) {
        let listing = job.report_listing
        let optout_url = job.report_listing.url;

        const page = await browser.newPage(this.proxy);
        await page.goto(optout_url).catch(() => {
        });

        // look for removal link
        let remove_link = await page.waitForSelector('.list-inline li a[rel="nofollow"]', {timeout: 60000}).catch(() => null);
        if (remove_link) {
            await page.click('.list-inline li a[rel="nofollow"]');
            // nodejs uses separate browser for every optout
            let h3_confirm_msg = await this.textContent(page, '.well h3');
            if (h3_confirm_msg && h3_confirm_msg.match(/Opt-Out Successful/i)) {
                this.logger.debug("Voter Record: Optout submission success!");
                this.optout_success = true;
                return true;
            }
            // wait for the optout button to appear
            this.logger.debug("Voter Record: Waiting for optout button");
            let optout_button = await page.waitForSelector('input[type="submit"]', {timeout: 300000}).catch(() => null);

            // if there is no sucess msg, then go further and fill up the form
            if (optout_button) {

                await page.fill('#emailAddress', job.getParam('email') || 'something@mailinator.com');
                await page.fill('#confirmEmailAddress', job.getParam('email') || 'something@mailinator.com');
                await page.fill('#fullName', job.getParam('name'));
                await page.click('#aChk');

                if (await this.captchaSolver.solveHCaptchaToken(page, '.h-captcha', this.logger, 2)) {
                    // all pop3 email confirmations must be created before the optout is submitted
                    // otherwise we will lose emails sent to pop3 and email confirm will fail
                    let confirm = await this.create_email_confirmation(job, listing);
                    let success = false;
                    try {
                        const btn = await page.waitForSelector('input[type="submit"]', {timeout: 60000})
                        await btn.click();
                        let first_confirmation_msg = await page.waitForSelector('.row h1', {timeout: 20000}).catch(() => null);
                        if (first_confirmation_msg) {
                            logger.debug("optout success, triggering email confirmation");
                            success = true;
                            await new RubyEmailConfirmWorker().sendMessage(confirm.id, 0);
                            this.logger.debug("Voter Record: Optout submission success!");
                            this.optout_success = true;
                            return true;
                        } else {
                            throw "Voter Record: Confirmation msg not found";
                        }
                    } finally {
                        if (!success) {
                            await confirm.destroy();
                        }
                    }
                } else {
                    throw "Voter Record: Captcha fail";
                }
            } else {
                throw "Voter Record: Optout button not found";
            }
        } else {
            throw "Voter Record: Remove link not found";
        }
    }

    async create_email_confirmation(job, listing) {
        (await this.db.email_confirmations.findAll({where: {report_listing_id: job.report_listing_id}})).forEach(async (oldConfirm) => {
            oldConfirm.status = 'replaced';
            await oldConfirm.save();
        });
        let confirm = await this.db.email_confirmations.create({
            report_listing_id: job.report_listing_id,
            people_search_site_id: listing.people_search_site_id,
            email: job.getParam('email'),
            subject: 'Verify Opt-Out Request - VoterRecords.com',
            link_pattern: '/confirm/',
            success_pattern: 'Record Opt-Out Successful',
            browser: true,
            status: 'pending',
            operator_id: listing.operator_id,
            email_provider: job.getParam('email_provider')
        });
        return confirm;
    }
}

module.exports = VoterRecords;
