const { expect, test, describe } = require("@jest/globals");
const AppConfigService = require("../../../services/app.config/appConfigService");
const { TextEncoder } = require("util");

describe(AppConfigService.constructor.name, () => {
  const applicationId = "applicationId";
  const environmentId = "environmentId";
  const prefix = AppConfigService.SitePrefix;
  const logger = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
  let root = "root";
  const AwsFactory = require("../../../services/app.config/awsFactory");
  jest.mock("../../../services/app.config/awsFactory");
  const FileManager = require("../../../lib/fileManager");
  jest.mock("../../../lib/fileManager");

  async function createTestContext(items) {
    const aws = new AwsFactory({ logger });
    const client = {};
    client.send = jest.fn(async (command) => {
      return { Items: items };
    });
    const dataClient = {
      send: jest.fn(async (command) => {
        return {
          InitialConfigurationToken: `token#${command.id}`,
          Configuration: new TextEncoder().encode(`{ id: ${command.id} }`),
        };
      }),
    };

    const command = {};
    aws.createAppConfigClient = jest.fn(async () => {
      return client;
    });
    aws.createListConfigurationProfilesCommand = jest.fn(async () => {
      return command;
    });
    aws.createAppConfigDataClient = jest.fn(async () => {
      return dataClient;
    });
    aws.createGetLatestConfigurationCommand = jest.fn(async (token) => {
      return { id: token.split("#")[1] };
    });
    aws.createStartConfigurationSessionCommand = jest.fn(async (config) => {
      return { id: config.profileId };
    });

    let fileManager = new FileManager(root);
    fileManager.import.mockImplementation(async (name) => {
      return { Config: { name } };
    });

    return { aws, fileManager };
  }

  describe("constructor", () => {
    test("When aws is not passed, throws exception", async () => {
      expect.assertions(1);
      const fileManager = new FileManager(root);
      try {
        new AppConfigService({ fileManager });
      } catch (e) {
        expect(e.message).toBe("aws is required");
      }
    });

    test("When fileManager is not passed, throws exception", async () => {
      expect.assertions(1);
      try {
        new AppConfigService({ aws: "aws" });
      } catch (e) {
        expect(e.message).toBe("fileManager is required");
      }
    });

    test("When all options are passed, creates and returns the new instance of AppConfigService", async () => {
      const fileManager = new FileManager(root);
      const aws = new AwsFactory({ logger });

      expect.assertions(3);

      const instance = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });

      expect(instance.applicationId).toEqual(applicationId);
      expect(instance.environmentId).toEqual(environmentId);
      expect(instance.aws).toEqual(aws);
    });
  });

  describe("init", () => {
    test("When exception is thrown, returns false", async () => {
      const fileManager = new FileManager(root);
      const aws = new AwsFactory({ logger });
      aws.createAppConfigClient = jest.fn(async () => {
        throw new Error("test");
      });

      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });
      expect.assertions(1);

      const result = await sut.init();
      expect(result).toBeFalsy();
    });

    test("When no crawler worker config found, status has an error", async () => {
      const fileManager = new FileManager(root);
      const aws = new AwsFactory({ logger });
      const items = [];
      const client = {
        send: jest.fn(async (command) => {
          return { Items: items };
        }),
      };
      const command = {};

      aws.createAppConfigClient = jest.fn(async () => {
        return client;
      });
      aws.createListConfigurationProfilesCommand = jest.fn(async () => {
        return command;
      });

      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });
      expect.assertions(2);

      const initialized = await sut.init();
      expect(initialized).toBeFalsy();
      expect(sut.status.error.message).toEqual(
        "No [crawler-worker] profile found",
      );
    });

    test("When site configs found, downloads all of them", async () => {
      const items = [{ Name: "crawler-worker", Id: 100 }];
      const siteCount = 3;
      for (let i = 0; i < siteCount; i++) {
        items.push({ Name: `${prefix}site${i}`, Id: i });
      }

      const { aws, fileManager } = await createTestContext(items);

      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });
      expect.assertions(2 + siteCount);

      const initialized = await sut.init();
      expect(initialized).toBeTruthy();
      expect(sut.applicationProfile).toMatchObject({
        applicationId,
        name: "crawler-worker",
        profileId: 100,
        environmentId,
      });
      for (let i = 0; i < siteCount; i++) {
        expect(sut.siteProfiles.get(`site${i}`)).toMatchObject({
          applicationId,
          name: `${prefix}site${i}`,
          profileId: i,
          environmentId,
        });
      }
    });
  });

  describe("getAppConfig", () => {
    test("When is not initialized, throws exception", async () => {
      const { aws, fileManager } = await createTestContext([]);
      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });

      expect.assertions(1);
      try {
        await sut.getAppConfig();
      } catch (e) {
        expect(e.message).toBe("AppConfigService not initialized");
      }
    });

    test("When initialized, does the initialization, and returns application config", async () => {
      const items = [{ Name: "crawler-worker", Id: 100 }];
      const { aws, fileManager } = await createTestContext(items);
      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });

      expect.assertions(1);

      await sut.init();
      const config = await sut.getAppConfig();
      expect(config).toMatchObject({ name: `${items[0].Name}.mjs` });
    });
  });

  describe("getSiteConfig", () => {
    test("When is not initialized, throws exception", async () => {
      const { aws, fileManager } = await createTestContext([]);
      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });

      expect.assertions(1);
      try {
        await sut.getSiteConfig("site");
      } catch (e) {
        expect(e.message).toBe("AppConfigService not initialized");
      }
    });

    test("When initialized, does the initialization, and returns site config", async () => {
      const siteName = "site-1";
      const items = [
        { Name: "crawler-worker", Id: 100 },
        { Name: `${prefix}${siteName}`, Id: 101 },
        { Name: `${prefix}${siteName}2`, Id: 102 },
      ];
      const { aws, fileManager } = await createTestContext(items);
      const sut = new AppConfigService({
        root,
        logger,
        applicationId,
        environmentId,
        aws,
        fileManager,
      });

      expect.assertions(1);

      await sut.init();
      const config = await sut.getSiteConfig(siteName);
      expect(config).toMatchObject({ name: `${prefix}${siteName}.mjs` });
    });
  });
});
