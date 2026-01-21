const { expect, test, describe } = require("@jest/globals");
const SitePackageService = require("../../../services/package-services/sitePackageService");

describe(SitePackageService.constructor.name, () => {
  const FileManager = require("../../../lib/fileManager");
  jest.mock("../../../lib/fileManager");
  const AppConfigService = require("../../../services/app.config/appConfigService");
  jest.mock("../../../services/app.config/appConfigService");

  describe("constructor", () => {
    test("When aws is not passed, throws exception", () => {
      expect.assertions(1);
      try {
        new SitePackageService({
          fileManager: "fileManager",
          unzip: "unzip",
          configService: "configService",
        });
      } catch (e) {
        expect(e.message).toBe("aws is required");
      }
    });

    test("When unzip is not passed, throws exception", () => {
      expect.assertions(1);
      try {
        new SitePackageService({
          aws: "aws",
          fileManager: "fileManager",
          configService: "configService",
        });
      } catch (e) {
        expect(e.message).toBe("unzip is required");
      }
    });

    test("When fileManager is not passed, throws exception", () => {
      expect.assertions(1);
      try {
        new SitePackageService({
          aws: "aws",
          unzip: "unzip",
          configService: "configService",
        });
      } catch (e) {
        expect(e.message).toBe("fileManager is required");
      }
    });

    test("When configService is not passed, throws exception", () => {
      expect.assertions(1);
      try {
        new SitePackageService({
          aws: "aws",
          unzip: "unzip",
          fileManager: "fileManager",
        });
      } catch (e) {
        expect(e.message).toBe("configService is required");
      }
    });

    test("When all options are passed, creates and returns the new instance of SitePackageService", () => {
      const fileManager = {};
      const aws = {};
      const unzip = jest.fn();
      const configService = { getSiteConfig: jest.fn() };

      expect.assertions(1);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });

      expect(sut).toBeInstanceOf(SitePackageService);
    });
  });

  describe("parseUrl", () => {
    test("When s3 url passed in correct format, returns bucket and key", async () => {
      const testBucket = "test.bucket";
      const testKey = "test.key";
      const testUrl = `s3://${testBucket}/${testKey}`;
      const fileManager = {};
      const aws = {};
      const unzip = jest.fn();
      const configService = {};

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const { bucket, key } = sut.parseUrl(testUrl);

      expect(bucket).toBe(testBucket);
      expect(key).toBe(testKey);
    });
  });

  describe("getPackage", () => {
    test("When name is not passed, throws exception", async () => {
      expect.assertions(1);
      const sut = new SitePackageService({
        fileManager: "fileManager",
        aws: "aws",
        unzip: "unzip",
        configService: "configService",
      });
      try {
        await sut.getPackage({});
      } catch (e) {
        expect(e.message).toBe("name is required");
      }
    });

    test("When site package folder exists, returns the package", async () => {
      const fileManager = new FileManager("c:/test");
      fileManager.folderStatus = jest.fn(async () => {
        return { exists: true, empty: false };
      });
      fileManager.import = jest.fn();
      const importSpy = jest.spyOn(fileManager, "import");

      const aws = {};
      const unzip = jest.fn();
      const configService = {};

      expect.assertions(1);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      await sut.getPackage({ name: "test" });

      expect(importSpy).toBeCalledWith("test/index.js");
    });

    test("When site package folder does not exists, downloads package", async () => {
      const fileManager = new FileManager("c:/test");
      fileManager.folderStatus = jest.fn(async () => {
        return { exists: false };
      });
      fileManager.import = jest.fn();
      const importSpy = jest.spyOn(fileManager, "import");
      const aws = {};
      aws.createS3Client = jest.fn(() => {
        return {
          send: jest.fn(async () => {
            return { Body: "test" };
          }),
        };
      });
      aws.createGetObjectCommand = jest.fn(() => {
        return {};
      });

      const configService = new AppConfigService();
      const testSiteConfig = { package: { url: "s3://test.bucket/test.key" } };
      configService.getSiteConfig = jest.fn(async () => {
        return testSiteConfig;
      });

      const unzip = jest.fn(async () => {});

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const unzipSpy = jest.spyOn(sut, "unzip");
      await sut.getPackage({ name: "test" });

      expect(importSpy).toBeCalledWith("test/index.js");
      expect(unzipSpy).toBeCalled();
    });

    test("When unzip faliled, return null", async () => {
      const fileManager = new FileManager("c:/test");
      fileManager.folderStatus = jest.fn(async () => {
        return { exists: false };
      });
      fileManager.import = jest.fn();
      const importSpy = jest.spyOn(fileManager, "import");
      const aws = {};
      aws.createS3Client = jest.fn(() => {
        return {
          send: jest.fn(async () => {
            return { Body: "test" };
          }),
        };
      });
      aws.createGetObjectCommand = jest.fn(() => {
        return {};
      });

      const configService = new AppConfigService();
      const testSiteConfig = { package: { url: "s3://test.bucket/test.key" } };
      configService.getSiteConfig = jest.fn(async () => {
        return testSiteConfig;
      });

      const unzip = jest.fn(async () => {
        throw new Error("failed to unzip");
      });

      expect.assertions(3);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const unzipSpy = jest.spyOn(sut, "unzip");
      const result = await sut.getPackage({ name: "test" });

      expect(result).toBeNull();
      expect(importSpy).not.toBeCalled();
      expect(unzipSpy).toBeCalled();
    });
  });

  describe("getOperationConfig", () => {
    test("When name is not passed, throws exception", async () => {
      expect.assertions(1);
      const sut = new SitePackageService({
        fileManager: "fileManager",
        unzip: "unzip",
        aws: "aws",
        configService: "configService",
      });
      try {
        await sut.getOperationConfig({ operation: "operation" });
      } catch (e) {
        expect(e.message).toBe("name is required");
      }
    });

    test("When operation is not passed, throws exception", async () => {
      expect.assertions(1);
      const sut = new SitePackageService({
        fileManager: "fileManager",
        unzip: "unzip",
        aws: "aws",
        configService: "configService",
      });
      try {
        await sut.getOperationConfig({ name: "name" });
      } catch (e) {
        expect(e.message).toBe("operation is required");
      }
    });

    test("When config is missing, returns null", async () => {
      const fileManager = new FileManager("c:/test");
      const aws = {};
      const unzip = jest.fn();
      const configService = new AppConfigService();
      configService.getSiteConfig = jest.fn(async () => {
        return null;
      });
      const getSiteConfigSpy = jest.spyOn(configService, "getSiteConfig");

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const config = await sut.getOperationConfig({
        name: "test",
        operation: "operation",
      });

      expect(getSiteConfigSpy).toBeCalledWith("test");
      expect(config).toBeNull();
    });

    test("When config is present, but a config for the operation is missing, returns null", async () => {
      const fileManager = new FileManager("c:/test");
      const aws = {};
      const unzip = jest.fn();
      const configService = new AppConfigService();
      configService.getSiteConfig = jest.fn(async () => {
        return {};
      });
      const getSiteConfigSpy = jest.spyOn(configService, "getSiteConfig");

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const config = await sut.getOperationConfig({
        name: "test",
        operation: "operation",
      });

      expect(getSiteConfigSpy).toBeCalledWith("test");
      expect(config).toBeNull();
    });

    test("When exception was thrown, returns null", async () => {
      const fileManager = new FileManager("c:/test");
      const aws = {};
      const unzip = jest.fn();
      const configService = new AppConfigService();
      configService.getSiteConfig = jest.fn(async () => {
        throw new Error("failed to get site config");
      });
      const getSiteConfigSpy = jest.spyOn(configService, "getSiteConfig");

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const config = await sut.getOperationConfig({
        name: "test",
        operation: "operation",
      });

      expect(getSiteConfigSpy).toBeCalledWith("test");
      expect(config).toBeNull();
    });

    test("When config is present, but a config for the operation is missing, returns null", async () => {
      const fileManager = new FileManager("c:/test");
      const aws = {};
      const unzip = jest.fn();
      const configService = new AppConfigService();
      const testOperationalConfig = { data: "data" };
      configService.getSiteConfig = jest.fn(async () => {
        return { operation: testOperationalConfig };
      });
      const getSiteConfigSpy = jest.spyOn(configService, "getSiteConfig");

      expect.assertions(2);

      const sut = new SitePackageService({
        fileManager,
        aws,
        unzip,
        configService,
      });
      const config = await sut.getOperationConfig({
        name: "test",
        operation: "operation",
      });

      expect(getSiteConfigSpy).toBeCalledWith("test");
      expect(config).toEqual(testOperationalConfig);
    });
  });
});
