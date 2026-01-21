const AzCaptchaSolver = require("./az_captcha_solver");
const CaptchasIoSolver = require("./captchas_io_solver");
const CapmonsterSolver = require("./capmonster_solver");
const url = require("url");
const { sleep } = require("../utils");
const logger = require("../logger");
const CaptchaMetricsService = require("../../services/captchaMetricsService");

class CaptchaSolver {
  constructor() {
    this.solvers = [new CaptchasIoSolver(), new AzCaptchaSolver()];
    this.hcaptcha_solvers = [new CaptchasIoSolver(), new AzCaptchaSolver(), new CapmonsterSolver()];
    this.cloudflare_solvers = [new CaptchasIoSolver(), new CapmonsterSolver()];
    this.current_solver = 0;
    this.last_failed = false;
    this.current_hc_solver = 0;
    this.last_hc_failed = false;
  }

  CaptchaTypes = {
    ReCaptcha: "recaptcha",
    HCaptcha: "hcaptcha",
    DataDome: "new_geetest_captcha",
    Turnstile: "turnstile",
    CloudFlare: "cloudflare",
  };

  enableMetrics(db) {
    this.captchaMetricsService = new CaptchaMetricsService(db);
  }

  async getRecaptchaV2Token(url, site_key) {
    let retries = 0;
    while (retries < 1) {
      this.rotateSolver();
      let token = await this.solvers[this.current_solver].getRecaptchaV2Token(site_key, url);
      if (token) {
        return token;
      }
      retries = retries + 1;
      await sleep(1);
    }
    return null;
  }

  async solveRecaptchaV2Token(page, css_selector = ".g-recaptcha", _logger = logger, preferred_solver = null) {
    let retries = 0,
      wait_for_element = 5;
    while (retries < 1) {
      await sleep(1);
      let captcha_element = await page.$(css_selector);

      if (captcha_element) {
        let callback = await page.evaluate((el) => el.getAttribute("data-callback"), captcha_element);
        let site_key = await page.evaluate((el) => el.getAttribute("data-sitekey"), captcha_element);
        if (!site_key) {
          // fetch site key using iframe url
          let iframeSrc = await page.$eval(css_selector + " iframe", (el) => el.src);
          if (!iframeSrc) {
            _logger.debug("recaptcha iframe not found");
            return false;
          }
          let params = url.parse(iframeSrc, true).query;
          site_key = params["k"];
        }

        this.rotateSolver();
        let page_url = await page.url();
        if (preferred_solver) {
          this.current_solver = preferred_solver;
        }

        const data = {
          domain: this.getDomain(page_url),
          provider: this.solvers[this.current_solver].constructor.name,
          captcha_type: this.CaptchaTypes.ReCaptcha,
        };
        let token = await this.solvers[this.current_solver].getRecaptchaV2Token(site_key, page_url, _logger);
        if (token) {
          try {
            await page.evaluate((token) => {
              document.querySelectorAll("[name=g-recaptcha-response]").forEach((el) => (el.value = token));
            }, token);
          } catch (e) {
            _logger.debug("************** recaptcha set response error\n", e);
          }
          try {
            // required for vue/angular based forms which expect a success callback from recaptcha.
            await page.evaluate((token) => {
              function invoke_callback(obj, token) {
                try {
                  if (obj["sitekey"]) {
                    if (typeof obj.callback == "string") {
                      window[obj.callback](token);
                    } else if (obj.callback) {
                      obj.callback(token);
                    }
                    return true;
                  }
                  for (var i in obj) {
                    try {
                      var str = JSON.stringify(obj[i]);
                    } catch (e) {
                      str = null;
                    }
                    if (str && str.indexOf("sitekey") != -1) {
                      return invoke_callback(obj[i], token);
                    }
                  }
                } catch (e) {}
              }
              return invoke_callback(window.___grecaptcha_cfg?.clients[0], token);
            }, token);
          } catch (e) {}

          if (callback) {
            try {
              await page.evaluate((callback, token) => window[callback](token), callback, token);
            } catch (e) {}
          }
          await this.captchaMetricsService.captureSuccess(data);
          return true;
        } else {
          await this.captchaFailed(data);
        }
      } else {
        _logger.debug("captcha element not found, waiting.");
        wait_for_element--;
        if (wait_for_element > 0) {
          retries -= 1;
        }
      }
      retries = retries + 1;
      await sleep(2);
    }
    return null;
  }

  async solveCloudflareTurnstileToken(page, site_key, _logger = logger, prefered_solver = null) {
    let retries = 0,
      wait_for_element = 5;
    let page_url = await page.url();
    const data = {
      domain: this.getDomain(page_url),
      provider: this.cloudflare_solvers[prefered_solver ? prefered_solver : 0].constructor.name,
      captcha_type: this.CaptchaTypes.Turnstile,
    };
    while (retries < 1) {
      await sleep(1);

      let token = await this.cloudflare_solvers[prefered_solver ? prefered_solver : 0].getCloudflareTurnstileToken(
        site_key,
        page_url,
        _logger,
      );

      if (token) {
        try {
          await page.evaluate((token) => {
            if (document.querySelector('textarea[name="g-recaptcha-response"], #g-recaptcha-response')) {
              document.querySelector('textarea[name="g-recaptcha-response"], #g-recaptcha-response').value = token;
            }
          }, token);
        } catch (e) {
          _logger.debug("error g-recaptcha-response");
        }
        try {
          await page.evaluate((token) => {
            if (document.querySelector('[name="cf-turnstile-response"]')) {
              document.querySelector('[name="cf-turnstile-response"]').value = token;
            }
          }, token);
        } catch (e) {
          _logger.debug("error g-turnstile-response");
        }

        await sleep(3);
        await page.evaluate(() => document.querySelector("form").submit());
        await this.captchaMetricsService.captureSuccess(data);
        return true;
      }
      retries = retries + 1;
      await sleep(2);
    }
    await this.captchaMetricsService.captureFailed(data);
    return false;
  }

  async solveCloudflareHCaptchaToken(page, css_selector = ".hcaptcha-box", _logger = logger) {
    let retries = 0,
      wait_for_element = 5;
    while (retries < 5) {
      try {
        await sleep(1);
        let captcha_element = await page.$(css_selector);

        if (captcha_element) {
          let callback = await page.evaluate((el) => el.getAttribute("data-callback"), captcha_element);
          let site_key = await page.evaluate((el) => el.getAttribute("data-sitekey"), captcha_element);
          if (!site_key) {
            // fetch site key using iframe url
            let iframeSrc = await page.$eval(css_selector + " iframe", (el) => el.src);
            if (!iframeSrc) {
              _logger.debug("recaptcha iframe not found");
              return false;
            }
            let params = url.parse(iframeSrc, true).query;
            if (Object.keys(params).length === 0) {
              const hash_params = url.parse(iframeSrc, true);
              var query_params = new URLSearchParams(hash_params.hash.substr(1));
              site_key = query_params.get("sitekey");
            } else {
              site_key = params["k"] || params["sitekey"];
            }
          }

          const solver = new CapmonsterSolver();
          let page_url = await page.url();
          const data = {
            domain: this.getDomain(page_url),
            provider: solver.constructor.name,
            captcha_type: this.CaptchaTypes.HCaptcha,
          };
          let token = await solver.getHCaptchaToken(site_key, page_url, _logger);
          if (token) {
            await page.evaluate((token) => {
              if (document.querySelector("head > captcha-widgets")) {
                const captchaElement = document.querySelector("textarea[name=h-captcha-response]");
                const captchaParentNode = captchaElement.parentNode;
                if (captchaParentNode) {
                  try {
                    [...captchaParentNode.querySelectorAll("textarea")].forEach((textarea) => (textarea.value = token));
                    const iframe = captchaParentNode.querySelector("iframe");
                    iframe.setAttribute("data-hcaptcha-response", token);
                    const form = captchaParentNode.querySelector("form");
                    console.log(window.hcaptchaCallback);
                    window.hcaptchaCallback(token);
                    form?.submit();
                  } catch (e) {
                    console.log(e);
                  }
                }
              }
            }, token);
            return token;
          } else {
            await this.captchaHcaptchaFailed(data);
          }
        } else {
          _logger.debug("hcaptcha element not found, waiting.");
          wait_for_element--;
          if (wait_for_element > 0) {
            retries -= 1;
          }
        }
      } catch (e) {
        retries = retries + 1;
        await sleep(1000);
      }
    }
    return null;
  }

  async solveHCaptchaToken(page, css_selector = ".h-captcha", _logger = logger, preferred_solver = null) {
    let retries = 0,
      wait_for_element = 5;
    while (retries < 1) {
      await sleep(1);
      let captcha_element = await page.$(css_selector);

      if (captcha_element) {
        let callback = await page.evaluate((el) => el.getAttribute("data-callback"), captcha_element);
        let site_key = await page.evaluate((el) => el.getAttribute("data-sitekey"), captcha_element);
        if (!site_key) {
          // fetch site key using iframe url
          let iframeSrc = await page.$eval(css_selector + " iframe", (el) => el.src);
          if (!iframeSrc) {
            _logger.debug("recaptcha iframe not found");
            return false;
          }
          let params = url.parse(iframeSrc, true).query;
          if (Object.keys(params).length === 0) {
            const hash_params = url.parse(iframeSrc, true);
            var query_params = new URLSearchParams(hash_params.hash.substr(1));
            site_key = query_params.get("sitekey");
          } else {
            site_key = params["k"] || params["sitekey"];
          }
        }

        _logger.debug(`hcaptcha sitekey ${site_key}`);

        this.rotateHcaptchaSolver();
        let page_url = await page.url();

        if (preferred_solver) {
          this.current_hc_solver = preferred_solver;
        }
        const data = {
          domain: this.getDomain(page_url),
          provider: this.hcaptcha_solvers[this.current_hc_solver].constructor.name,
          captcha_type: this.CaptchaTypes.ReCaptcha,
        };
        const token = await this.hcaptcha_solvers[this.current_hc_solver].getHCaptchaToken(site_key, page_url, _logger);

        if (token) {
          try {
            await page.evaluate((token) => {
              if (document.querySelector('textarea[name="g-recaptcha-response"], #g-recaptcha-response')) {
                document.querySelector('textarea[name="g-recaptcha-response"], #g-recaptcha-response').value = token;
              }
            }, token);
          } catch (e) {}
          try {
            await page.evaluate((token) => {
              if (document.querySelector('textarea[name="h-captcha-response"], #h-recaptcha-response')) {
                document.querySelector('textarea[name="h-captcha-response"], #h-recaptcha-response').value = token;
              }
            }, token);
          } catch (e) {}

          if (callback) {
            try {
              await page.evaluate((callback, token) => window[callback](token), callback, token);
            } catch (e) {
              _logger.debug("error while calling callback", callback, e);
            }
          }
          await this.captchaMetricsService.captureSuccess(data);
          return true;
        } else {
          await this.captchaHcaptchaFailed(data);
        }
      } else {
        _logger.debug("hcaptcha element not found, waiting.");
        wait_for_element--;
        if (wait_for_element > 0) {
          retries -= 1;
        }
      }
      retries = retries + 1;
      await sleep(2);
    }
    return null;
  }

  rotateSolver() {
    if (this.last_failed) {
      this.current_solver += 1;
      if (this.current_solver >= this.solvers.length) {
        this.current_solver = 0;
      }
      this.last_failed = false;
    }
  }

  async captchaFailed(data) {
    this.last_failed = true;
    await this.captchaMetricsService?.captureFailed(data);
  }

  rotateHcaptchaSolver() {
    if (this.last_hc_failed) {
      this.current_hc_solver += 1;
      if (this.current_hc_solver >= this.hcaptcha_solvers.length) {
        this.current_hc_solver = 0;
      }
      this.last_hc_failed = false;
    }
  }

  async captchaHcaptchaFailed(data) {
    await this.captchaMetricsService.captureFailed(data);
    this.last_hc_failed = true;
  }

  /**
   * Get the domain from a URL
   * @param page_url
   * @returns {string}
   */
  getDomain(page_url) {
    const url = new URL(page_url);
    // Extract the domain (hostname)
    return url.hostname;
  }
}

module.exports = new CaptchaSolver();
