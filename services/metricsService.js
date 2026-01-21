class MetricsService {
  constructor(db, handler, operation) {
    this.db = db;
    this.handler = handler;
    this.operation = operation;
  }

  async saveProxyMetrics(browser, success) {
    if (browser.proxy.ignored) {
      return;
    }

    await this.db.proxy_performances.save_proxy_metrics(this.handler, browser, this.operation, success);
  }

  async succeeded(data) {
    await this.saveProxyMetrics(data.browser, true);
  }

  async failed(data) {
    await this.saveProxyMetrics(data.browser, false);
  }
}

module.exports = MetricsService;
