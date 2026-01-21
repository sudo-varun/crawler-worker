const {Model, QueryTypes} = require("sequelize");

/**
 * CaptchaMetrics model
 * @class CaptchaMetrics
 * @extends {Model}
 * @fields
 * id, date, provider, captcha_type, domain, num_success, num_failure
 */
class CaptchaMetrics extends Model {
}
module.exports = (sequelize, Sequelize) => {
  CaptchaMetrics.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    date: {
      type: Sequelize.DATE
    },
    provider: {
      type: Sequelize.STRING
    },
    captcha_type: {
      type: Sequelize.STRING
    },
    domain: {
      type: Sequelize.STRING
    },
    num_success: {
      type: Sequelize.INTEGER
    },
    num_failure: {
      type: Sequelize.INTEGER
    }
  }, {
    sequelize,
    modelName: 'captcha_metrics',
    tableName: 'captcha_metrics'
  });
  /**
   * Save captcha metrics
   * @param domain
   * @param provider
   * @param captcha_type
   * @param date
   * @returns {Promise<void>}
   */
  CaptchaMetrics.save_captcha_metrics = async (status, domain, provider, captcha_type) => {
    let updateFragment = '';
    if(status === 'success') {
      updateFragment = ' on duplicate key update num_success = num_success + 1';
    } else if(status === 'failure') {
      updateFragment = ' on duplicate key update num_failure = num_failure + 1';
    }

    await sequelize.query(
      "insert into captcha_metrics (`date`, `provider`, `captcha_type`, `domain`, `num_success`, `num_failure`) " +
      "values (:date, :provider, :captcha_type, :domain, :num_success, :num_failure)" + updateFragment,
      {
        replacements: {
          date: new Date(),
          provider: provider,
          captcha_type: captcha_type.toLowerCase(),
          domain: domain,
          num_success: status === 'success' ? 1 : 0,
          num_failure: status === 'failure' ? 1 : 0
        },
        type: QueryTypes.INSERT
      }
    )
  };

  return CaptchaMetrics;
}
