const {Model, QueryTypes} = require('sequelize');

class ProxyPerformance extends Model {
}

module.exports = (sequelize, Sequelize) => {
  ProxyPerformance.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    date: {
      type: Sequelize.DATE
    },
    domain: {
      type: Sequelize.STRING
    },
    proxy: {
      type: Sequelize.STRING
    },
    crawler: {
      type: Sequelize.STRING
    },
    type: {
      type: Sequelize.STRING
    },
    is_browser: {
      type: Sequelize.BOOLEAN
    },
    num_success: {
      type: Sequelize.INTEGER
    },
    num_failure: {
      type: Sequelize.INTEGER
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'proxy_performance',
    tableName: 'proxy_performances',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  ProxyPerformance.save_proxy_metrics = async (site_handler, browser, type, success) => {
    // last proxy will be fail or success but remaining all are success, reversing to get the last one first
    await Promise.all(browser.proxies.reverse().map(async (proxy) => {
      if (typeof proxy == 'string') {
        proxy = proxy.split('@').pop();
      } else {
        proxy = proxy.get_proxy_string(false);
      }

      if (proxy && proxy.match(/abine.com:(24000|25)/)) {
        // ignore random ports and log as 24000
        proxy = proxy.replace(/:[0-9]+/, ":24000");
      } else if (proxy && proxy.match(/abine.com:(24102|26)/)) {
        // ignore random ports and log as 24102
        proxy = proxy.replace(/:[0-9]+/, ":24102");
      }

      if (proxy) {
        proxy = proxy.replace(/http[s]?:\/\//, '');
      }

      let update_fragment, num_success = 0, num_failure = 0;
      if (success) {
        update_fragment = " on duplicate key update `num_success` = `num_success` + 1, updated_at = now()"
        num_success = 1;
      } else {
        update_fragment = " on duplicate key update `num_failure` = `num_failure` + 1, updated_at = now()"
        num_failure = 1;
      }
      // overwrite success status as other proxies were for successful requests
      success = true
      await sequelize.query(
        "insert into proxy_performances (`date`, `domain`, `proxy`, `is_browser`, `num_success`, `num_failure`, `type`, `crawler`, `created_at`, `updated_at`) " +
        "                        values (:date, :domain, :proxy, :is_browser, :num_success, :num_failure, :type, 'nodejs', now(), now()) " + update_fragment,
        {
          replacements: {
            date: new Date(),
            domain: site_handler.site.domain,
            proxy: proxy,
            is_browser: browser.is_real_browser ? 1 : 0,
            num_success: num_success,
            num_failure: num_failure,
            type: type
          },
          type: QueryTypes.INSERT
        });
    }));
  }

  return ProxyPerformance;
};
