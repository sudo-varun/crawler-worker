const { BadRequestException } = require("@aws-sdk/client-appconfigdata");
const { TextDecoder } = require("util");

class AppConfigService {
  #initialized = null;
  #dataClient = null;
  applicationProfile;
  siteProfiles = new Map();

  static CrawlerWorker = "crawler-worker";
  static SitePrefix = "abine-";
  static #mandatoryOptionsFields = ["aws", "fileManager"];
  static #instacesCount = 0;

  constructor(options) {
    for (let field of AppConfigService.#mandatoryOptionsFields) {
      if (!options[field]) {
        throw new Error(`${field} is required`);
      }
    }

    this.logger = options.logger ?? require("../../lib/logger");
    this.applicationId = options.applicationId;
    this.environmentId = options.environmentId;
    this.aws = options.aws;
    this.fileManager = options.fileManager;

    AppConfigService.#instacesCount++;
  }

  #getListConfigurationProfilesInput(nextToken) {
    return {
      ApplicationId: this.applicationId,
      MaxResults: 50,
      NextToken: nextToken ?? null,
    };
  }

  get sitePrefix() {
    return AppConfigService.SitePrefix;
  }

  async #loadConfigurationProfiles() {
    const client = await this.aws.createAppConfigClient();
    let nextToken;

    while (nextToken !== null) {
      const input = this.#getListConfigurationProfilesInput(nextToken);

      const command =
        await this.aws.createListConfigurationProfilesCommand(input);
      const response = await client.send(command);

      for (let item of response.Items) {
        if (item.Name.toLowerCase() === AppConfigService.CrawlerWorker) {
          this.applicationProfile = {
            applicationId: this.applicationId,
            name: item.Name,
            profileId: item.Id,
            environmentId: this.environmentId,
          };
          continue;
        }

        if (item.Name.toLowerCase().startsWith(AppConfigService.SitePrefix)) {
          const name = item.Name.toLowerCase().replace(
            AppConfigService.SitePrefix,
            "",
          );
          this.siteProfiles.set(name, {
            applicationId: this.applicationId,
            name: item.Name,
            profileId: item.Id,
            environmentId: this.environmentId,
          });
        }
      }

      nextToken = response.NextToken ?? null;
    }
  }

  async #getToken(config) {
    const command =
      await this.aws.createStartConfigurationSessionCommand(config);

    const response = await this.#dataClient.send(command);
    return response.InitialConfigurationToken || "";
  }

  async #downloadLastConfiguration(profile) {
    if (!profile) {
      return null;
    }

    if (!profile.token) {
      profile.token = await this.#getToken(profile);
    }

    try {
      const command = await this.aws.createGetLatestConfigurationCommand(
        profile.token,
      );
      const response = await this.#dataClient.send(command);
      if (response.Configuration) {
        profile.token = response.NextPollConfigurationToken;
        const data = new TextDecoder().decode(response.Configuration);
        return {
          success: true,
          updated: data.length > 0,
          data,
        };
      }

      return { success: false, data: null };
    } catch (e) {
      this.logger.debug(e);

      if (e instanceof BadRequestException) {
        profile.token = await this.#getToken(profile);
        return { success: false, data: null, retry: true };
      }
      throw e;
    }
  }

  async #downloadProfileConfiguration(profile) {
    const response = await this.#downloadLastConfiguration(profile);
    if (!response.success) {
      throw new Error(`Unable to download configuration for ${profile.name}`);
    }

    if (!response.updated) {
      return profile.config;
    }

    profile.config = await this.#parseJsConfig(profile.name, response.data);

    return profile.config;
  }

  get initialized() {
    return !!this.#initialized?.updated;
  }

  get status() {
    return { ...this.#initialized };
  }

  async init() {
    this.#initialized = {};
    this.applicationProfile = null;

    try {
      await this.#loadConfigurationProfiles();
      if (!this.applicationProfile) {
        this.#initialized.error = new Error(
          `No [${AppConfigService.CrawlerWorker}] profile found`,
        );
        this.#initialized.attempted = Date.now();

        return this.initialized;
      }

      this.#dataClient = await this.aws.createAppConfigDataClient();

      await this.#downloadProfileConfiguration(this.applicationProfile);

      for (let [name, profile] of this.siteProfiles) {
        await this.#downloadProfileConfiguration(profile);
      }

      this.#initialized.updated = Date.now();
    } catch (e) {
      this.#initialized.error = e;
      this.#initialized.attempted = Date.now();
    }

    return this.initialized;
  }

  async #getConfig(getter) {
    if (this.initialized) {
      return getter();
    }
    throw new Error("AppConfigService not initialized");
  }

  async getAppConfig() {
    return await this.#getConfig(() => this.applicationProfile?.config);
  }

  async getSiteConfig(site) {
    const name = site.toLowerCase();
    return await this.#getConfig(() => {
      const profile = this.siteProfiles.get(name);
      return profile?.config;
    });
  }

  get sites() {
    if (!this.initialized) {
      throw new Error("AppConfigService not initialized");
    }

    return Array.from(this.siteProfiles.keys());
  }

  async #parseJsConfig(name, data) {
    await this.fileManager.save(`${name}.mjs`, data);
    const { Config } = await this.fileManager.import(`${name}.mjs`);

    return Config ?? null;
  }
}

module.exports = AppConfigService;
