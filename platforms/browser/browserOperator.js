const AbstractOperator = require("../abstract/abstractOperator");
const BrowserOperatorHelper = require("./browserOperatorHelper");

class BrowserOperator extends AbstractOperator {
  constructor(site, services, logger, operation) {
    super(site, services, logger);
    this.operation = operation;
    this.helper = new BrowserOperatorHelper(site, services, logger, operation);
  }

  async init() {
    return await this.helper.init(this);
  }

  async process(job, message) {
    let response = { success: false };

    await this.handler.acquire(job, this.operation, async (browser) => {
      response = await this.operate(job, browser);
      if (response.exception) {
        response.html = await this.collectHtml(job, browser);
      }
    }).catch((e) => {
      this.logger.debug("acquire failed", e);
      throw e;
    });

    return response;
  }

  async collectHtml(job, browser) {
    try {
      let html, url;
      try { html = await browser.html(); } catch (e) { }
      try { url = await browser.url(); } catch (e) { }
      // remove css/svg
      html = (html || '- no html -').replace(/(<style[^>]*>[\w\W]+?<\/style>)|(<script[^>]*>[\w\W]+?<\/script>)|(<svg[^>]*>[\w\W]+?<\/svg>)/gi, '').replace(/[\n]+/g, '')
      return `**${this.operation} Job: ${job.id} Url: ${(url || '- no url -')}\n ${html.substring(0, 250 * 100)}`;
    } catch (e) {
      return `**${this.operation} Job: ${job.id} error logging html (${e.message})`;
    }
  }

  async operate(job, browser) {
    throw new NotImplementedException(`Method operate has to be implemented for ${this.constructor.name}`);
  }
}

module.exports = BrowserOperator;