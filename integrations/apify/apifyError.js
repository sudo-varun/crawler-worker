class ApifyError extends Error {
  constructor(site, operation, message) {
    super(`[${site}].[${operation}]: ${message}`);

    this.site = site;
    this.operation = operation;
  }
}

module.exports = ApifyError;