class LoggingService {
  constructor(logger, workerType) {
    this.logger = logger;
    this.workerType = workerType;
  }

  logException(prefix, e, logger = null) {
    logger = logger || this.logger;
    if (e.message) {
      logger.debug(prefix, e.message, e.stack);
    } else {
      logger.debug(prefix, e, e.stack);
    }
  }

  async logHtml(browser, job, logger) {
    logger = logger || this.logger;
    try {
      let html, url;
      try { html = await browser.html(); } catch (e) { }
      try { url = await browser.url(); } catch (e) { }
      // remove css/svg
      html = (html || '- no html -').replace(/(<style[^>]*>[\w\W]+?<\/style>)|(<script[^>]*>[\w\W]+?<\/script>)|(<svg[^>]*>[\w\W]+?<\/svg>)/gi, '').replace(/[\n]+/g, '')
      logger.debug("**", this.workerType, "Job: " + job.id + " Url: " + (url || '- no url -') + "\n " + html.substring(0, 250 * 100))
    } catch (e) {
      logger.debug("**", this.workerType, "Job: " + job.id + " error logging html")
    }
  }

  logCrawlQuery(job, comment) {
    const essential = {
      crawlQueryId: job.id,
      crawlId: job.crawl_id,
      status: job.status,
      url: job.url,
      next_page_url: job.next_page_url,
      retries: job.retries,
      num_results: job.num_results,
      comment: comment
    };

    this.logger.debug(JSON.stringify(essential));
  }
}

module.exports = LoggingService;