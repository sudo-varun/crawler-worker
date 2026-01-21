const yaml = require('js-yaml');
const fs   = require('fs');

const env = process.env.NODE_ENV || 'development';

try {

  const config = yaml.load(fs.readFileSync(__dirname + '/application.yml', 'utf8'));
  const appConfig = config[env];

  appConfig.name = env;
  appConfig.isDevelopment = env === 'development' || env === 'local';
  appConfig.isTest = env === 'test';
  appConfig.isProduction = env === 'production';

  module.exports = appConfig;

} catch (e) {
  console.log(e);
}
