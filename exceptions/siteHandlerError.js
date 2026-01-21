class SiteHandlerError extends Error {
  constructor(siteName, action, message, error, unsolvable=false) {
    super(`${siteName}.${action}: ${message}`, error);
  
    this.siteName = siteName;
    this.action = action;
    this.unsolvable = unsolvable;
  }
}
  
module.exports = SiteHandlerError;