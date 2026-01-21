const FileManager = require("./lib/fileManager.js");
const AppConfigService = require("./services/app.config/appConfigService.js");
const AwsFactory = require("./services/app.config/awsFactory.js");
const SitePackageService = require("./services/package-services/sitePackageService.js");
const Operations = require("./enums/operations");
const { unzip } = require("./lib/tarUnzip.js");

(async function main() {
  const logger = require("./lib/logger");
  const aws = new AwsFactory({ region: process.env.AWS_REGION, logger });

  const configService = new AppConfigService({
    applicationId: process.env.APPCONFIG_APPLICATIONID,
    environmentId: process.env.APPCONFIG_ENVIRONMENTID,
    region: process.env.AWS_REGION,
    aws,
    fileManager: new FileManager(`${__dirname}/app.config`),
    logger,
  });

  await configService.init(__dirname);

  if (!configService.initialized) {
    logger.error(configService.status.error.message);
    return;
  }

  const fileManager = new FileManager(`${__dirname}/node_modules/@Abine`);
  fileManager.init();

  const packageService = new SitePackageService({
    configService,
    aws: new AwsFactory({ region: process.env.AWS_REGION, logger }),
    fileManager,
    unzip,
    logger,
  });

  for (let site of configService.sites) {
    const siteConfig = await configService.getSiteConfig(site);
    logger.debug(JSON.stringify(siteConfig));
    const { Scraper, Optouter, OptoutVerifier } =
      await packageService.getPackage({ name: site });
    const scraper = new Scraper({ logger });
    logger.debug(JSON.stringify(scraper));
    const config = await packageService.getOperationConfig({
      name: site,
      operation: Operations.Scrape,
    });
    logger.debug(JSON.stringify(config));
  }
})();
