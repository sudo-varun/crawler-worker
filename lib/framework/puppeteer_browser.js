const { PROXY_BYPASS } = require("../../config/proxy");
const { setPuppteerPlugins, PuppeteerPlugins } = require('./setPuppeteerPlugins');

class PuppeteerBrowser {
  constructor(options = PuppeteerBrowser.defaultOptions) {
    this.browser = null;
    this.options = options;
  }

  static get defaultOptions() {
    const options = {};
    options[PuppeteerPlugins.AdBlocker] = true;
    options[PuppeteerPlugins.Stealth] = true;
    return options;
  }

  async init() {
    if (this.browser) return;

    // required sometimes to download desired local chromium.
    // -------------------------------------------------------
    // const browserFetcher = puppeteer.createBrowserFetcher();
    // let revisionInfo = await browserFetcher.download('818858');
    // console.log(revisionInfo);

    // --protocolTimeout--
    // default protocolTimeout is 60000. In cases when local timeout 
    // is set to a value more then 60000, puppeteer will throw this 
    // exception (source - Datanyze package):
    // - ProtocolError: Runtime.callFunctionOn timed out. Increase the 'protocolTimeout' 
    //   setting in launch/connect calls for a higher timeout if needed.
    // The workaround is to set protocolTimeout to 0
    // (https://github.com/puppeteer/puppeteer/issues/10144)

    const launchOptions = {
      protocolTimeout: 0,
      executablePath: process.env.CHROME_EXECUTABLE,
      ignoreHTTPSErrors: true,
      defaultViewport: {
        width: 1920,
        height: 1080
      },
      args: ['--window-size=1920,1080', '--disable-gpu',
        '--disable-features=IsolateOrigins,site-per-process',
        '-–disable-blink-features=AutomationControlled',
        '--blink-settings=imagesEnabled=true',
        '--enable-features=NetworkService',
        '--disable-dev-shm-usage',
        '--no-sandbox',
        '--disable-setuid-sandbox'
      ]
    };

    if (process.env.DISABLE_HEADLESS !== 'true') {
      launchOptions.headless = true;
      launchOptions.args.push('--headless=new');
    } else {
      launchOptions.headless = false;
    }


    const puppeteer = require('puppeteer-extra');
    setPuppteerPlugins(puppeteer, this.options);

    this.browser = await puppeteer.launch(launchOptions);
    this.guid = Math.floor(Math.random() * 1000000000);
  }

  async context(proxy) {
    await this.init();
    return await this.browser.createIncognitoBrowserContext({
      proxyServer: proxy,
      proxyBypassList: PROXY_BYPASS.split(",")
    });
  }

  async close() {
    if (!this.browser) return;
    await this.browser.close();
    this.browser = null;
  }
}

PuppeteerBrowser.instance = new PuppeteerBrowser();

module.exports = PuppeteerBrowser;
