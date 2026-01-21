const AbstractOperator = require("../abstract/abstractOperator");
const ApifyOperatorHelper = require("./apifyOperatorHelper");

class ApifyOperator extends AbstractOperator {
  constructor(site, services, logger, operation) {
    super(site, services, logger);
    this.helper = new ApifyOperatorHelper(site, services, logger, operation);
    this.operation = operation;
  }

  async init() {
    return this.helper.init(this);
  }

  async process(job, message) {
    return await this.helper.process(job, message);
  }
}

module.exports = ApifyOperator;