const JobStatuses = require("../../enums/job_statuses");
const Operations = require("../../enums/operations");
const { DelayedExecutionError } = require("../../exceptions/delayedExecutionError");
const RateControlError = require("../../exceptions/rateControlError");
const SiteHandlerError = require("../../exceptions/siteHandlerError");
const BrowserOperator = require("./browserOperator");

class BrowserScraper extends BrowserOperator {
  constructor(site, services, logger) {
    super(site, services, logger, Operations.Scrape);
  }

  async operate(job, browser) {
    const response = { success: false };

    const start = Date.now();
    try {
      try {
        const result = await this.handler.scrape(job, browser);
        await this.metricsService.succeeded({ browser });
        response.success = true;
        if (result && result.message) {
          response.message = result.message;
        }
      } catch (e) {
        if (e instanceof RateControlError) {
          response.rateControl = true;
          return response;
        }
        if (e instanceof DelayedExecutionError || e === 'delay') {
          // retry after a while
          // reduce retries as its not a failure
          response.delayed = true;
          return response;
        }

        await this.metricsService.failed({ browser });

        response.exception = e;

        if (e instanceof SiteHandlerError && e.unsolvable === true) {
          response.updateFailed = true;
          response.unsolvable = true;
          return response;
        }

        return response;
      }

      job = await this.getJob(job.id);
      if (job.status === JobStatuses.PendingRemove) {
        response.sendBackToRuby = true;
        return response;
      }

      this.logCrawlQuery(job, 'check for next_page_url');

      if (job.next_page_url) {
        // add a new job for next page and kill the current job
        response.hasNextPageUrl = true;
        return response;
      }

      response.updateStatus = true;
      response.sendBackToRuby = true;
    } finally {
      response.timeTaken = (Date.now() - start) / 1000;
      return response;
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

module.exports = BrowserScraper;