const CrawlSiteWorker = require("./crawl_site_worker");

class PreCrawlSiteWorker extends CrawlSiteWorker {
  constructor() {
    super('node_pre_crawl_queue', 'pre_crawl_site_queue', 4);
  }
}

module.exports = PreCrawlSiteWorker;
