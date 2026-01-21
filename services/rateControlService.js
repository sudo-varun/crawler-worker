const DbError = require("../exceptions/dbError");

const TokensField = 'tokens';
class RateControlService {
  ResultCode = {
    Success: 0,
    NoTokensAvailable: 1,
    Error: 2,
  };

  constructor(db, logger, site, action, maxTokens) {
    this.db = db;
    this.logger = logger;
    this.rateId = `${site}-${action}`.toLowerCase();
    this.maxTokens = maxTokens;
  }

  async tryGetToken() {
    let result = false;
    await this.db.sequelize.transaction(async(transaction) => {
      const rates = await this.db.rate_controls.findAll({
        lock: true,
        transaction,
        where: {
          name: this.rateId
        }
      }, {transaction: transaction});

      this.#checkDuplicates(rates);

      if (rates.length > 0) {
        if (rates[0].tokens <= 0) {
          return;
        }

        this.db.rate_controls.decrement(TokensField, { by: 1, where: { name: this.rateId } });
      } else {
        await this.createRateControl(transaction, this.maxTokens - 1);        
      }
      result = true;
    });

    return result;
  }

  async createRateControl(transaction, tokens) {
    const rate = await this.db.rate_controls.create({ name: this.rateId, tokens: tokens }, 
      {transaction: transaction});

    return rate;
  }

  async releaseToken() {
    this.db.rate_controls.increment(TokensField, { by: 1, where: { name: this.rateId } });
  }

  #checkDuplicates(rates) {
    if (rates.length > 1) {
      throw new DbError(this.db.rate_controls.name, `Diplicated records with name = ${this.rateId}`);
    };
  }

  #checkRateControlExists(rates) {
    if (rates.length === 0) {
      throw new DbError(this.db.rate_controls.name, `No rate control were found with name = ${this.rateId}`);
    };
  }
}

module.exports = RateControlService;