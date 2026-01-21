class CrawleeRateControl {
  constructor (maxCount) {
    this.maxCrawleeCount = maxCount;
    this.available = maxCount;
  }

  allocate () {
    if (this.available === 0) {
      return false;
    }

    this.available--;
    return true;
  }

  release() {
    if (this.available >= this.maxCrawleeCount) {
      return;
    }

    this.available++;
  }
}

module.exports = new CrawleeRateControl(10);