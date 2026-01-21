class SitePackageService {
  static #mandatoryOptionsFields = [
    "aws",
    "unzip",
    "fileManager",
    "configService",
  ];
  static #instacesCount = 0;

  constructor(options) {
    this.validateOptions(options, SitePackageService.#mandatoryOptionsFields);

    this.logger = options.logger ?? require("../../lib/logger");
    this.configService = options.configService;
    this.aws = options.aws;
    this.unzip = options.unzip;
    this.fileManager = options.fileManager;

    SitePackageService.#instacesCount++;
  }

  validateOptions(options, mandatoryFields) {
    for (let field of mandatoryFields) {
      if (!options[field]) {
        throw new Error(`${field} is required`);
      }
    }
  }

  parseUrl(url) {
    const [bucket, key] = url.replace("s3://", "").split("/");

    return { bucket, key };
  }

  async #downloadPackage(name) {
    try {
      const config = await this.configService.getSiteConfig(name);
      if (!config) {
        return false;
      }

      await this.fileManager.folderCleanup(name);
      await this.fileManager.folderCleanup("package");

      const { bucket, key } = this.parseUrl(config.package.url);
      const client = this.aws.createS3Client();
      const command = this.aws.createGetObjectCommand(bucket, key);

      const response = await client.send(command);
      await this.unzip(response.Body, this.fileManager.root, {
        packageName: name,
      });
      return true;
    } catch (e) {
      this.logger.debug(`downloadPackage: [${e.message}]`);
      return false;
    }
  }

  async getPackage(options) {
    this.validateOptions(options, ["name"]);

    try {
      const pathState = await this.fileManager.folderStatus(options.name);

      if (!pathState.exists || pathState.empty) {
        if (!(await this.#downloadPackage(options.name))) {
          return null;
        }
      }

      return await this.fileManager.import(`${options.name}/index.js`);
    } catch (e) {
      this.logger.debug(`getPackage: [${e.message}]`);
      throw e;
    }
  }

  async getOperationConfig(options) {
    this.validateOptions(options, ["name", "operation"]);

    try {
      const config = await this.configService.getSiteConfig(options.name);

      if (!config || !Object.hasOwn(config, options.operation)) {
        return null;
      }

      return config[options.operation];
    } catch (e) {
      this.logger.debug(`getOperationConfig: [${e.message}]`);
      return null;
    }
  }
}

module.exports = SitePackageService;
