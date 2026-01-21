const Operations = require('../../../enums/operations');
const { getRequestHandler } = require('./requestHandler');

class RequestHandlerFactory {
  constructor(config, site, services, logger, utilities) {
    this.config = config;
    this.site = site;
    this.logger = logger;
    this.utilities = utilities;
    this.packageService = services.packageService;
  }

  async mapResultCodes(site, code) {
    const utilsResultCodes = (await this.packageService.getRootPackageByName('utils')).ResultCodes;
    const { InnerActorError } = await this.packageService.getRootPackageByName('common');

    if (Object.keys(utilsResultCodes).find(key => utilsResultCodes[key] === code)) {
      return code;
    }

    const { ResultCodes } = await this.packageService.getPackage({ name: site.name });

    if (!ResultCodes) {
      return code;
    }

    let codeName = Object.keys(ResultCodes).find(key => ResultCodes[key] === code);
    if (codeName === 'Done') {
      codeName = 'OK';
    }

    if (!codeName || !utilsResultCodes[codeName]) {
      throw new InnerActorError(`Failed to convert result code ${codeName}`, utilsResultCodes.SystemError);
    }

    return utilsResultCodes[codeName];
  }

  #factory = new Map([
    [Operations.Scrape, this.#getScrapeExecute.bind(this)],
    [Operations.Optout, this.#getOptoutExecute.bind(this)],
    [Operations.Verify, this.#getVerifyExecute.bind(this)],
  ]);

  async get(operation, input, options) {
    const { ResultCodes } = await this.packageService.getRootPackageByName('utils');

    const execute = await this.#factory.get(operation)(input, options);
    const mapResultCodes = this.mapResultCodes.bind(this);
    const site = this.site;
    const context = {
      site: site,
      logger: this.logger,
      utilities: this.utilities,
      input, options,
      mapResultCodes: async (code) => await mapResultCodes(site, code),
      packageService: this.packageService,
    };

    if (operation === Operations.Verify) {
      context.finalCodes = new Map([
        [ResultCodes.OK, true],
        [ResultCodes.Failed, true],
      ]);
    }

    context.execute = async (page, request) => {
      const result = await execute(page, request);
      return await mapResultCodes(context.site, result);
    };

    return getRequestHandler(context);
  }

  async #getPackage() {
    return await this.packageService.getPackage({ name: this.site.name });
  }

  async #getScrapeExecute(input, options) {
    const { Scraper } = await this.#getPackage();
    return async (page, request) => { return await (new Scraper(page, this.logger, this.utilities, input, options, request)).scrape() };
  }

  async #getOptoutExecute(input, options) {
    const { Optouter } = await this.#getPackage();
    return async (page, request) => { return await (new Optouter(page, this.logger, this.utilities, input, request)).optout() };
  }

  async #getVerifyExecute(input, options) {
    const { OptoutVerifier } = await this.#getPackage();
    return async (page, request) => { return await (new OptoutVerifier(page, this.logger, this.utilities, request)).verify() };
  }
}

module.exports = RequestHandlerFactory;