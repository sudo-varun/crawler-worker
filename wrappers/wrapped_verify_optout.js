const JobStatuses = require("../enums/job_statuses");

class WrappedVerifyOptout {
  #verifyOptout = null;
  #url = null;
  #id = null;

  constructor(verifyOptout, log) {
    this.#verifyOptout = verifyOptout;
    this.#url = verifyOptout.report_listing.url;
    this.#id = verifyOptout.id;
    this.log = log ? log : (message) => console.log(message);
  }

  save = async () => {
    if (this.log) { this.log(`[${this.save.name}]` + JSON.stringify(this));}
    await this.#verifyOptout.save();
  }

  update = async (data = {}) => {
    if (data && data.status) {
      this.#verifyOptout.status = data.status;
    }

    await this.save();

    if (data.status) {
      if (this.#verifyOptout.listing_optout && this.#verifyOptout.listing_optout.report_listing) {
        this.#verifyOptout.listing_optout.report_listing.status = data.status;
        await this.#verifyOptout.listing_optout.report_listing.save();
      }
    }
  }

  get verifyOptout() {
    return this.#verifyOptout;
  }

  get url() {
    return this.#url;
  }

  set url(value) {
    this.#url = value;
  }

  get id() {
    return this.#id;
  }

  get retries() {
    return this.#verifyOptout.retries;
  }

  set retries(value) {
    this.#verifyOptout.retries = value;
  }

  get status() {
    return this.#verifyOptout.status;
  }

  set status(value) {
    this.#verifyOptout.status = value;
  }

  get listing_optout() {
    return this.#verifyOptout.listing_optout;
  }

  get optoutUndone() {
    const optout = this.#verifyOptout.listing_optout;

    return !optout || !optout.report_listing;
  }

  getSite = () => {
    return this.#verifyOptout.getSite();
  }

  get optoutId() {
    return this.#verifyOptout.listing_optout.getParam('id');
  }
}

module.exports = WrappedVerifyOptout;