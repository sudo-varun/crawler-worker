const BaseSite = require("./base_site");
const { sleep } = require("../lib/utils");
const logger = require("../lib/logger");

class SpyDialer extends BaseSite {
  is_browser_required(operation, job = null) {
    if (operation == 'optout') {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return 'playwright';
  }

  async optout(job, browser) {
    const name = job.getParam('name').split(' ');
    const first_name = name[0];
    let last_name = name[1];
    if (!last_name) {
      last_name = first_name;
    }
    var phone_number = job.getParam('phones');
    var email = job.getParam('emails');
    var state = 'CA';

    let optout_url = this.site.optout_url;

    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    await page.locator('select[name="ctl00\\$ContentPlaceHolder1\\$StateFilterDropDownList"]').waitFor({ state: 'visible' });
    await page.locator('select[name="ctl00\\$ContentPlaceHolder1\\$StateFilterDropDownList"]').selectOption(state);

    if (await this.captchaSolver.solveRecaptchaV2Token(page, '.g-recaptcha')) {
      this.logger.debug("SpyDialer: captcha success, submitting");
      await page.locator('input:has-text("CONTINUE")').click();
    } else {
      this.logger.debug("SpyDialer: captcha solve failed");
      return false;
    }

    try{
      await page.locator('text=Removed').waitFor({ state: 'visible' });
      this.logger.debug("SpyDialer: Already removed");
      this.optout_success = true;
      return true;
    } catch(e) {}

    await page.locator('text=GOT IT, CONTINUE').click();

    await page.locator('text=ADD NAME').click();
    await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$FirstNameTextBox"]').click();
    await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$FirstNameTextBox"]').fill(first_name);
    await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$LastNameTextBox"]').click();
    await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$LastNameTextBox"]').fill(last_name);
    await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$SaveNameButton"]').click();    

    if (email) {
      await sleep(2)
      await page.locator('text=ADD EMAIL ADDRESS').click();
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$EmailTextBox"]').click();
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$EmailTextBox"]').fill(email);
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$SaveEmailButton"]').click();      
    }

    if (phone_number) {
      await sleep(2)
      await page.locator('text=ADD PHONE NUMBER').click();
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$PhoneTextBox"]').click();
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$PhoneTextBox"]').fill(phone_number);
      await page.locator('input[name="ctl00\\$ContentPlaceHolder1\\$SavePhoneButton"]').click();      
    }

    await sleep(2)
    try {
      await page.locator('text=KNOW MY DATA').click();
    } catch (e) {
    }

    try {
      await page.locator('text=Opt-out Success!').waitFor({ state: 'visible' });
      this.logger.debug("SpyDialer: Optout success");
      this.optout_success = true;
      return true;
    } catch (e) {}

    try {
      await page.locator('text=CONTINUE TO OPT-OUT').waitFor({ state: 'visible' });
      await page.locator('text=CONTINUE TO OPT-OUT').click();
    } catch (e) {}

    try {
      await page.locator('text=OPT-OUT MY INFO').waitFor({ state: 'visible' });
      await page.locator('text=OPT-OUT MY INFO').click();
    } catch (e) {}

    try {
      await page.locator('text=Opt-out Success!').waitFor({ state: 'visible' });
      this.logger.debug("SpyDialer: Optout success");
      this.optout_success = true;
      return true;
    } catch (e) {}

    try {
      await page.locator('text=Just use the buttons to delete the data you wish').waitFor({ state: 'visible' });
      await page.locator('a:has-text("DELETE ALL")').click();
      await sleep(2)
      await page.locator('text=Yes').click();
      await page.locator('text=ALL DATA HAS BEEN DELETED!').waitFor({ state: 'visible' });
      await page.locator('text=Opt-out Success!').waitFor({ state: 'visible' });
      await page.locator('text=CONTINUE TO OPT-OUT').waitFor({ state: 'visible' });
      await page.locator('text=CONTINUE TO OPT-OUT').click();
      await page.locator('text=OPT-OUT MY INFO').click();
      await page.locator('text=Opt-out Success!').waitFor({ state: 'visible' });
      this.logger.debug("SpyDialer: Optout success");
      this.optout_success = true;
      return true;  
    } catch(e) {}

    this.logger.debug("SpyDialer: Optout Failure");
    return false;
  }

}

module.exports = SpyDialer;
