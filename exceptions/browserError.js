class BrowserError extends Error {
  constructor(browser, message, error) {
    super(`${browser.getDescription()}: ${message}`, error);
    this.browser = browser.getDescription();
  }
}

module.exports = { BrowserError };