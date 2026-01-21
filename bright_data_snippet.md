## This code examples can be provided to BD for debugging purposes

### Scrape
```javascript
const logger = console;
logger.level = 'debug';

async function initBrowser() {
  const puppeteer = require("puppeteer-extra");
  puppeteer.use(require('puppeteer-extra-plugin-stealth')());
  puppeteer.use(require('puppeteer-extra-plugin-adblocker')({ blockTrackers: true }));
  const auth = process.env.BRIGHT_DATA_BROWSER_CREDENTIALS;
  const browser = await puppeteer.connect({
    browserWSEndpoint: `wss://${auth}@zproxy.lum-superproxy.io:9222`,
  });
  return browser;
}

async function createCDPSession(page, logger) {
  const client = await page.target().createCDPSession();
  client.on('Captcha.solveFinished', event => logger.debug('Captcha.solveFinished', event));
  client.on('Captcha.solveFailed', event => logger.debug('Captcha.solveFailed', event));
  client.on("Captcha.detected", event => logger.debug('Captcha.detected', event));
  return client;
}

(async function (){
  let browser;
  try {
  
    const packageName = 'revealname';

    const packagePath = `${process.env.NPM_PACKAGES_PATH}/${packageName}/index.js`

    const { Scraper, Config } = await import(packagePath);

    const input = {
      url: "https://www.revealname.com/415-940-0893"
    }

    browser = await initBrowser();
    const page = await browser.newPage();
    await createCDPSession(page, logger);
    
    const utilities = {
      sleep: async (seconds) => {
        return new Promise((resolve) => {
          setTimeout(resolve, seconds * 1000);
        });
      },
      saveScreenshot: async (page, path) => {
        try {
          await page.screenshot({
            path: `./brightdata/${path}`,
            type: "png",
          });
        } catch (e) {
          logger.error("screenshot failed", e);
        }
      },
      pushData: async (listings) => {
        logger.debug("pushData", listings);
      },
    }

    const options = Config.scrape?.options || {};

    const scraper = new Scraper(page, logger, utilities, input, options);

    const url = Config && Config.scrape.getScrapeUrl ? Config.scrape.getScrapeUrl(input) : input.url;

    if (url) {
      await page.goto(url);
    }

    await scraper.scrape();

  } catch (e) {
    logger.error("run failed", e);
  } finally {
    await browser?.close();
    logger.debug("browser released");
  }
})();

```

### Optout 

```javascript 
const logger = console;
logger.level = 'debug';

async function initBrowser() {
  const puppeteer = require("puppeteer-extra");
  puppeteer.use(require('puppeteer-extra-plugin-stealth')());
  puppeteer.use(require('puppeteer-extra-plugin-adblocker')({ blockTrackers: true }));
  const auth = process.env.BRIGHT_DATA_BROWSER_CREDENTIALS;
  const browser = await puppeteer.connect({
    browserWSEndpoint: `wss://${auth}@zproxy.lum-superproxy.io:9222`,
  });
  return browser;
}

async function createCDPSession(page, logger) {
  const client = await page.target().createCDPSession();
  client.on('Captcha.solveFinished', event => logger.debug('Captcha.solveFinished', event));
  client.on('Captcha.solveFailed', event => logger.debug('Captcha.solveFailed', event));
  client.on("Captcha.detected", event => logger.debug('Captcha.detected', event));
  return client;
}

(async function (){
  let browser;
  try {
  
    const packageName = 'peoplesearchnow';

    const packagePath = `${process.env.NPM_PACKAGES_PATH}/${packageName}/index.js`

    const { Optouter, Config } = await import(packagePath);

    const input = {
			site_optout_url: "https://www.peoplesearchnow.com/opt-out",
			label: "peoplesearchnow.com",                            
			listingUrl: "https://www.peoplesearchnow.com/name/john-smith/UcDMxcDM4QTM4YDNxEjMwIzNy0yR",
			name: "John Smith",                                      
			unique_id: "UcDMxcDM4QTM4YDNxEjMwIzNy0yR",               
			id: "UcDMxcDM4QTM4YDNxEjMwIzNy0yR",                      
			address: "*** * **** **, Temple, TX *****-****",         
			cities: "**** * **** **, Temple, TX *****-****\n***** ******* **, *** ****, Houston, TX *****-****",
			age: "51",                                         
			blur_user_id: 4251042,                             
			email_provider: "gmail",                           
			email: "removalspraveen100+johnsmith_30626002@gmail.com"
    }

    browser = await initBrowser();
		logger.debug("browser initialized");
    const page = await browser.newPage();
		logger.debug("page created");
		page.fill = page.type;
    await createCDPSession(page, logger);
		logger.debug("cdp session created");
    
    const utilities = {
      sleep: async (miliseconds) => {
        return new Promise((resolve) => {
          setTimeout(resolve, miliseconds);
        });
      },
      saveScreenshot: async (page, path) => {
        try {
          await page.screenshot({
            path: path,
            type: "png",
          });
        } catch (e) {
          logger.error("screenshot failed", e);
        }
      }
    }

    const optouter = new Optouter(page, logger, utilities, input);

		const optoutUrl = Config.optout.getOptoutUrl ? Config.optout.getOptoutUrl(input) : input.url;
		logger.debug("optoutUrl", optoutUrl);

    if (optoutUrl) {
      await page.goto(optoutUrl, { waitUntil: 'domcontentloaded' });
    }

		logger.debug("page loaded");

    await optouter.optout();

  } catch (e) {
    logger.error("run failed", e);
  } finally {
    await browser?.close();
    logger.debug("browser released");
  }
})();
```