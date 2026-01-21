class AwsFactory {
  constructor(options) {
    this.logger = options.logger ?? require("../../lib/logger");
    this.region = options.region;
  }

  createAppConfigClient() {
    const { AppConfigClient } = require('@aws-sdk/client-appconfig');
    return new AppConfigClient({ region: this.region });
  }

  createListConfigurationProfilesCommand(input) {
    const { ListConfigurationProfilesCommand } = require("@aws-sdk/client-appconfig");
    return new ListConfigurationProfilesCommand(input);
  }

  createS3Client() {
    const { S3Client } = require("@aws-sdk/client-s3");
    return new S3Client({ region: this.region });
  }

  createGetObjectCommand(bucket, key) {
    const { GetObjectCommand } = require("@aws-sdk/client-s3");
    return new GetObjectCommand({
      Bucket: bucket,
      Key: key
    });
  }

  createAppConfigDataClient() {
    const { AppConfigDataClient } = require("@aws-sdk/client-appconfigdata");
    return new AppConfigDataClient({ region: this.region });
  }

  createGetLatestConfigurationCommand(token) {
    const { GetLatestConfigurationCommand } = require("@aws-sdk/client-appconfigdata");
    return new GetLatestConfigurationCommand({ ConfigurationToken: token });
  }

  createStartConfigurationSessionCommand(config) {
    const { StartConfigurationSessionCommand } = require("@aws-sdk/client-appconfigdata");

    return new StartConfigurationSessionCommand({
      ApplicationIdentifier: config.applicationId,
      ConfigurationProfileIdentifier: config.profileId,
      EnvironmentIdentifier: config.environmentId,
    });
  }
}

module.exports = AwsFactory;