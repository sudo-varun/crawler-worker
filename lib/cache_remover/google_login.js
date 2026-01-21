const { sleep } = require("../utils");
const ServiceProvider = require("../../services/serviceProvider");
const logger = require("../logger");

const GOOGLE_LOGIN_URL = "https://accounts.google.com/";

// helper to handle google login
class GoogleLogin {
  /**
   * @description selectors for google login page
   */
  Selectors = {
    Email: 'input[type="email"]',
    SubmitEmail: 'div[id="identifierNext"] button',
    Captcha: "#i1",
    SubmitCaptcha: 'button span:text("Next")',
    VerifyItsYou: '[aria-label="Continue"]',
    Password: 'input[type="password"]',
    SubmitPassword: 'div[id="passwordNext"] button',
    NotNow: 'button span:text("Not now")',
    PersonalInfo: "a[href=personal-info]",
    PhoneNumber: "#phoneNumberId",
  };

  /**
   * @description error strings
   */
  ErrorStrings = {
    CaptchaNotSolved: "captcha not solved",
    VerifyItsYou: "login rejected, verify it's you page shown",
    PasswordNotFound: "password field not found",
    InvalidPassword: "invalid password",
    PhoneNumberShown: "phone number shown",
    UnknownError: "unknown error while login",
    CouldNotFindElement: "could not find element: ",
  };

  /**
   * @description constructor
   */
  constructor() {
    this.db = require("../../models");
    this.utilitiesBuilderService = ServiceProvider.getUtilitiesBuilderService({ name: "google.com" }, logger);
  }

  /**
   * @description login to google account
   * @param page
   * @param logger
   * @return {Promise<void>}
   */

  async login(page, logger) {
    if (this.logged_in) return;

    await page.goto(GOOGLE_LOGIN_URL);

    logger.debug("Filling email", this.account.email);
    await page.waitForSelector(this.Selectors.Email, { timeout: 20000 });
    await page.type(this.Selectors.Email, this.account.email);
    await page.click(this.Selectors.SubmitEmail);

    const captchaShown = await page.waitForSelector(this.Selectors.Captcha, { timeout: 60000 }).catch((e) => false);
    if (captchaShown) {
      logger.debug("Captcha shown");
      const utilities = await this.utilitiesBuilderService.build();
      const captchaService = utilities.getCaptchaSolver(page, logger);
      const solved = await captchaService.solveRecaptchaV2Token({ cssSelector: this.Selectors.Captcha });
      if (!solved) {
        await this.loginFailed(null, this.ErrorStrings.CaptchaNotSolved, logger);
      }
      await page.click(this.Selectors.SubmitCaptcha);
    }
    const verifyItsYou = await page
      .waitForSelector(this.Selectors.VerifyItsYou, { timeout: 20000 })
      .catch((e) => false);
    if (verifyItsYou) {
      await this.loginFailed(null, this.ErrorStrings.VerifyItsYou, logger);
    }
    try {
      await page.waitForSelector(this.Selectors.Password, { timeout: 20000 });
    } catch (e) {
      await this.loginFailed(e, this.ErrorStrings.PasswordNotFound, logger);
    }

    logger.debug("Filling password");
    try {
      await page.type(this.Selectors.Password, this.account.password);
      await page.click(this.Selectors.SubmitPassword);

      await sleep(5);
      const verifyItsYou = await page
        .waitForSelector(this.Selectors.VerifyItsYou, { timeout: 20000 })
        .catch((e) => false);
      if (verifyItsYou) {
        await this.loginFailed(null, this.ErrorStrings.VerifyItsYou, logger);
      }
      const captchaShown = await page.waitForSelector(this.Selectors.Captcha, { timeout: 60000 }).catch((e) => false);
      if (captchaShown) {
        logger.debug("Captcha shown");
        const utilities = await this.utilitiesBuilderService.build();
        const captchaService = utilities.getCaptchaSolver(page, logger);
        const solved = await captchaService.solveRecaptchaV2Token({
          cssSelector: this.Selectors.Captcha,
          solver: "CapmonsterSolver",
        });
        if (!solved) {
          await this.loginFailed(null, this.ErrorStrings.CaptchaNotSolved, logger);
        }
        await page.click(this.Selectors.SubmitCaptcha);
      }
      await this.waitForSelector(
        page,
        `${this.Selectors.PersonalInfo}, ${this.Selectors.PhoneNumber}, ${this.Selectors.NotNow}`,
        20000,
      );
    } catch (e) {
      await this.loginFailed(e, this.ErrorStrings.InvalidPassword, logger);
    }

    if (await page.$(this.Selectors.PhoneNumber)) {
      await this.loginFailed(null, this.ErrorStrings.PhoneNumberShown, logger);
    }

    if (await page.$(this.Selectors.NotNow)) {
      await page.click(this.Selectors.NotNow);

      try {
        await this.waitForSelector(page, this.Selectors.PersonalInfo, 20000);
      } catch (e) {
        await this.loginFailed(e, this.ErrorStrings.UnknownError, logger);
      }
    }

    logger.debug("Login success");

    this.logged_in = true;
    this.account.last_success_at = new Date();
    this.account.last_failure_at = null;
    this.account.num_success++;
    await this.account.save();
  }

  // for some reason standard waitForSelector doesn't work with post login page of google.
  async waitForSelector(page, selector, timeout) {
    while (timeout > 0) {
      let el = await page.$(selector);
      if (el) {
        return;
      } else {
        await sleep(1);
        timeout -= 1000;
      }
    }
    throw this.ErrorStrings.CouldNotFindElement + selector;
  }

  async loginFailed(e, msg, logger) {
    if (e) {
      if (e.message) {
        logger.debug("Login failed", e.message.split(/\n/).shift().substring(0, 50));
      } else {
        logger.debug("Login failed", e);
      }
    }
    this.account.last_error = msg;
    this.account.last_failure_at = new Date();
    this.account.num_failures++;
    await this.account.save();
    await this.switchLoginAccount(true);
    throw msg;
  }

  async switchLoginAccount(id = null) {
    if (id && id !== true) {
      this.logged_in = false;
      this.account = await this.db.third_party_accounts.findOne({
        where: { id: id },
        include: { model: this.db.users, include: [this.db.regions] },
      });
    } else if (!this.account || id === true) {
      this.logged_in = false;
      this.account = await this.db.third_party_accounts.findOne({
        where: { active: true, type: "google" },
        order: [
          ["last_failure_at", "asc"],
          ["updated_at", "asc"],
        ],
        include: { model: this.db.users, include: [this.db.regions] },
      });
    }
  }
}

module.exports = GoogleLogin;
