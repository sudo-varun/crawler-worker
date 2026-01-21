const {Model, Op} = require('sequelize');

class SiteProxySetting extends Model {

  get_proxy_string(credentials = true) {
    let proxy_string = this.proxy_host;
    if (this.proxy_port) {
      proxy_string = proxy_string + ":" + this.proxy_port;
    }
    if (this.proxy_username && credentials) {
      proxy_string = this.proxy_username + ":" + this.proxy_password + "@" + proxy_string;
    }
    // fix url
    if (proxy_string.match(/@https:\/\//)) {
      proxy_string = 'https://' + proxy_string.replace(/@https:\/\//, '@');
    } else if (proxy_string.match(/@http:\/\//)) {
      proxy_string = 'http://' + proxy_string.replace(/@http:\/\//, '@');
    } else if (!proxy_string.match(/^http/)) {
      proxy_string = 'http://' + proxy_string;
    }
    return proxy_string;
  }

  get_param(name, defaultValue = null) {
    if (!this._params) {
      this._params = {};
      if (this.params) {
        this._params = JSON.parse(this.params)
      }
    }
    return this._params[name] || defaultValue;
  }

  isValid() {
    return this.proxy;
  }
}

module.exports = (sequelize, Sequelize) => {
  SiteProxySetting.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    priority: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    operation: {
      type: Sequelize.STRING
    },
    min_attempt: {
      type: Sequelize.INTEGER
    },
    max_attempt: {
      type: Sequelize.INTEGER
    },
    data_center_proxy: {
      type: Sequelize.BOOLEAN
    },
    browser: {
      type: Sequelize.BOOLEAN
    },
    proxy_host: {
      type: Sequelize.VIRTUAL,
      get() {
        return this.proxy ? this.proxy.host : null;
      }
    },
    proxy_port: {
      type: Sequelize.VIRTUAL,
      get() {
        return this.proxy ? this.proxy.port : null;
      }
    },
    proxy_username: {
      type: Sequelize.VIRTUAL,
      get() {
        return this.proxy ? this.proxy.username : null;
      }
    },
    proxy_password: {
      type: Sequelize.VIRTUAL,
      get() {
        return this.proxy ? this.proxy.password : null;
      }
    },
    is_active: {
      type: Sequelize.BOOLEAN
    },
    params: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'site_proxy_setting',
    tableName: 'site_proxy_settings',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  SiteProxySetting.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});
  sequelize.models.proxy.hasMany(SiteProxySetting, {foreignKey: 'id'})

  SiteProxySetting.belongsTo(sequelize.models.proxy, {foreignKey: 'proxy_id'})
  SiteProxySetting.get_setting = async (site_id, operation, attempt, allow_data_center_proxy) => {
    async function _impl(site_id, exclude_data_center_proxy = false) {
      let where = {
        people_search_site_id: site_id, operation: operation,
        max_attempt: {[Op.gte]: attempt},
        min_attempt: {[Op.lte]: attempt},
        engine: 'nodejs',
        is_active: 1
      };
      if (exclude_data_center_proxy) {
        where['data_center_proxy'] = 0;
      }
      let settings = await SiteProxySetting.findOne({
        where: where,
        order: [['priority', 'desc'], ['min_attempt', 'desc']],
        include: sequelize.models.proxy
      });
      if (!settings) {
        where['engine'] = 'rails';
        settings = await SiteProxySetting.findOne({
          where: where,
          order: [['priority', 'desc'], ['min_attempt', 'desc']],
          include: sequelize.models.proxy
        });
      }
      return settings;
    }

    let setting = await _impl(site_id);
    if (!setting) {
      if (allow_data_center_proxy) {
        setting = await _impl(-1);
      } else {
        setting = await _impl(-1, true);
      }
    }
    if (setting) {
      if (setting.proxy_host && process.env[setting.proxy_host]) {
        setting.proxy_host = process.env[setting.proxy_host];
      }
      if (setting.proxy_port && process.env[setting.proxy_port]) {
        setting.proxy_port = process.env[setting.proxy_port];
      }
      if (setting.proxy_username && process.env[setting.proxy_username]) {
        setting.proxy_username = process.env[setting.proxy_username];
      }
      if (setting.proxy_password && process.env[setting.proxy_password]) {
        setting.proxy_password = process.env[setting.proxy_password];
      }
    }
    return setting;
  }


  return SiteProxySetting;
};
