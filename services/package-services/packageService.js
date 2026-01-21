const path = require("path");
const slash = require("slash");

class PackageService {
  constructor(options) {
    this.logger = options?.logger;
    this.rootPath = options?.rootPath;
  }

  defaultRootPath = "@Abine";

  #getRootPath() {
    const result = this.rootPath
      ? slash(
          path.relative(
            __dirname,
            path.resolve(PackageService.root, this.rootPath),
          ),
        )
      : this.defaultRootPath;

    return result;
  }

  getPackageName(options) {
    const rootPath = this.#getRootPath();
    const packagePath = `${rootPath}/${options.name
      .toLowerCase()
      .replace(/\s/g, "")}`;
    return rootPath !== this.defaultRootPath
      ? `${packagePath}/index.js`
      : `${packagePath}`;
  }

  async getPackage(options) {
    const packagePath = this.getPackageName(options);

    try {
      return await import(packagePath);
    } catch (e) {
      this.logger.debug(`getPackage: [${e.message}]`);
      throw e;
    }
  }

  async getOperationConfig(options) {
    try {
      const { Config } = await this.getPackage(options);

      if (!Config || !Object.hasOwn(Config, options.operation)) {
        return null;
      }

      return Config[options.operation];
    } catch (e) {
      this.logger.debug(`getOperationConfig: [${e.message}]`);
      return null;
    }
  }

  async generateInput(site, job, operation) {
    const { inputMapping } = require("../input-generators");
    const config = await this.getOperationConfig({
      name: site.name,
      operation,
    });

    return await inputMapping.get(operation)(site, job, config);
  }

  async getRootPackageByName(name) {
    const rootPath = this.#getRootPath();
    return rootPath !== this.defaultRootPath
      ? await import(`${rootPath}/../shared/${name}/index.js`)
      : await import(`${rootPath}/${name}`);
  }
}

module.exports = PackageService;
