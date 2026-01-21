const NotImplementedException = require('../lib/exception/not_implemented');
const LoggingService = require('../services/loggingService');
const PlatformOperationFactory = require('../platforms/platformOperationFactory');
const JobStatuses = require('../enums/job_statuses');
const ServiceProvider = require("../services/serviceProvider");

var context = require('cls-hooked').getNamespace('context');

class BaseWorker {

  static getLogger = () => {
    return require("../lib/logger");
  };

  static getConfig = () => {
    return require("../config/config");
  }

  static getSqsClient = (queueConfig) => {
    const { SQS } = require('@aws-sdk/client-sqs');

    return new SQS({ apiVersion: '2012-11-05', endpoint: queueConfig.baseUrl });
  }

  static getDbClient = () => {
    return ServiceProvider.getDatabase();
  }

  static getSiteManager = () => {
    return require("../sites/site_manager");
  }

  static getPlatformOperationFactory = (services, logger, siteManager) => {
    return new PlatformOperationFactory(services, logger, siteManager);
  }

  static getQueueConfig = (queues) => {
    const config = BaseWorker.getConfig();
    const result = { baseUrl: config['queue_base_url'] };

    if (queues.main && config[queues.main]) {
      result.queueName = config[queues.main];
      result.queueUrl = `${result.baseUrl}/${config['aws_account_id']}/${result.queueName}`;
    }

    if (queues.callback && config[queues.callback]) {
      result.returnQueueName = config[queues.callback];
      result.returnQueueUrl = `${result.baseUrl}/${config['aws_account_id']}/${result.returnQueueName}`;
    }

    return result;
  }

  constructor(queues, type, max_simultaneous_jobs = 1) {
    this.queueConfig = BaseWorker.getQueueConfig(queues);
    this.sqs = BaseWorker.getSqsClient(this.queueConfig);
    this.started = false;
    this.workerType = type;
    this.active_jobs = 0;
    this.max_simultaneous_jobs = max_simultaneous_jobs;
    this.pid = (Math.random() + 1).toString(36).substring(7);
    const logger = BaseWorker.getLogger();
    this.default_logger = this.logger = logger.getNewLogger(this.pid + ' ' + type);
    this.db = BaseWorker.getDbClient();
    this.apiService = ServiceProvider.getApiService(this.logger);

    this.loggingService = new LoggingService(this.logger, this.workerType);
    const services = {
      db: this.db,
      getJob: this.getJob,
      packageService: ServiceProvider.getPackageService(this.logger),
    };

    this.platformOperationFactory = BaseWorker.getPlatformOperationFactory(services, this.logger, BaseWorker.getSiteManager());
  }

  start() {
    if (this.started) return;
    this.started = true;
    for (let i = 0; i < this.max_simultaneous_jobs; i++) {
      setTimeout(() => this.pollMessage(), 0);
    }
  }

  pollMessage() {
    if (this.started) {
      const params = {
        QueueUrl: this.queueConfig.queueUrl,
        MaxNumberOfMessages: 1,
        VisibilityTimeout: 60,
        WaitTimeSeconds: 10
      };

      this.sqs.receiveMessage(params, async (err, data) => {
        await context.run(async () => {
          this.active_jobs++;
          let pollStarted = false, jobId = null, fallbackTimer = null, autoVisibilityTimeout = null;
          try {
            if (err) {
              this.logger.debug(err, err.stack);
            } else {
              if (data.Messages) {
                let message = data.Messages[0];
                // without this, same message will be handled by multiple workers if it takes more than 60 seconds
                this.logger.debug("Got message", this.queueConfig.queueName, message.Body);
                jobId = parseInt(message.Body);
                try {
                  const job = await this.getJob(jobId);

                  if (!job) {
                    this.logger.debug("job not found -- deleting unknown job", this.queueConfig.queueName, message.Body)
                    await this.deleteMessage(message);
                    return;
                  }

                  let logger = this.initLogger(message, job);
                  autoVisibilityTimeout = setInterval(async () => { 
                    await this.updateVisibilityTimeout(message, 60);
                    logger.debug("** updated visibility timeout", this.queueConfig.queueName, jobId); 
                  }, 50000);
  
                  if (job.status === JobStatuses.Failed) {
                    logger.debug("** removing failed job", job.id);
                    await this.deleteMessage(message);
                    return;
                  }
                  fallbackTimer = setTimeout(() => {
                    logger.debug("** restoring polling as the previous message processing died without any error", this.queueConfig.queueName, jobId);
                    if (!pollStarted) {
                      pollStarted = true;
                      this.pollMessage();
                    }
                  }, this.maxTimeForJob());

                  logger.debug("** processing job", job.id, this.active_jobs);

                  try {
                    this.addFacadeToJob(job, message);
                    let status = await this.processMessage(job, message, logger);
                    if (status) {
                      logger.debug("successful")
                      await this.deleteMessage(message);
                    } else {
                      clearInterval(autoVisibilityTimeout);
                      await this.updateVisibilityTimeout(message, this.calculateNextAttemptInterval(job));
                    }

                  } catch (e) {
                    logger.debug("error while processing message", e);
                    clearInterval(autoVisibilityTimeout);
                    await this.updateVisibilityTimeout(message, 60);
                  }

                } finally {
                  this.resetLogger();
                }
              }
            }
          } catch (e) {
            this.logger.debug("ignoring error while processing message", e)
          } finally {
            this.active_jobs--;
            clearInterval(autoVisibilityTimeout);
            clearTimeout(fallbackTimer);
            // setTimeout to reduce stack size, always poll for next message.
            setTimeout(() => {
              if (!pollStarted) {
                pollStarted = true;
                this.pollMessage();
              }
            }, 0);
          }
        });
      });
    }
  }

  addFacadeToJob(job, message) {
    job.getCorrelationId = () => message.MessageId;
    job.getJobType = () => job.constructor.name;

    return job;
  }

  maxTimeForJob() {
    return 8 * 60 * 1000;
  }

  async sendMessage(message, delay) {
    await this.#sendMessage(message, delay, this.queueConfig.queueUrl);
  }

  async sendBackToRuby(job) {
    await this.#sendMessage(job.id, 0, this.queueConfig.returnQueueUrl);
  }

  async #sendMessage(message, delay, queueUrl) {
    this.logger.debug(`Sending message ${JSON.stringify(message)} to queue [${queueUrl}]}`);
    try {
      var params = {
        DelaySeconds: delay,
        MessageBody: message.toString(),
        QueueUrl: queueUrl
      };
      const result = await this.sqs.sendMessage(params);
      this.logger.debug(`Sent message ${JSON.stringify(message)} to queue [${queueUrl}]} with result ${JSON.stringify(result)}`);
    } catch (e) {
      this.logger.debug("Error sending message to ", queueUrl, message.toString());
    }
  }

  stop() {
    if (!this.started) return;
    this.started = false;
    this.logger.debug("stopping " + this.queueConfig.queueName);
  }

  // implemented in child class to return DB job object
  async getJob(jobId) {
    throw new NotImplementedException(`method getJob not implemented for ${this.constructor.name}`);
  }

  // implemented in child class to process the job
  async processMessage(job, sqsMessage, logger) {
    for (let validation of this.validations) {
      const { result, invalid, message } = await validation.call(this, job, sqsMessage);
      if (invalid) {
        logger.debug(message);
        return result;
      }
    }

    const site = job.getSite();

    const { success, error, operator } = await this.platformOperationFactory.get(site, this.operation, logger);

    if (!success) {
      logger.debug(`No site handler found for ${site.name} [${error}]`);
      return true;
    }

    // execute the job
    return await this.processJob(job, sqsMessage, site, logger, operator);
  }

  async prepareJob(job, message, site, logger) {
    return true;
  }

  async processJob(job, message, site, logger, operator) {
    if (!operator) {
      logger.debug(`Operator is not defined for ${site.name}`);
      return false;
    }

    if (!await this.canBeRetried(job)) {
      logger.debug("retries exceeded " + site.name, job.id, job.retries);
      return true;
    }

    // pre-processing (if implemented)
    const prepared = await this.prepareJob(job, message, site, logger);
    if (!prepared) {
      return false;
    }

    const result = await operator.process(job, message);

    logger.debug(`Job[${job.id}, ${job.status}, ${job.retries}, ${job.last_error}] -> result: [${JSON.stringify(result)}]`);

    if (result.success) {
      await this.processSuccessfulResult(result, job);

      return true;
    }

    return await this.processUnsuccessfulResult(result, job, message, logger);
  }

  // override in child to change timeout based on attempts
  calculateNextAttemptInterval(job) {
    return 60;
  }

  async deleteMessage(message) {
    try {
      const deleteParams = {
        QueueUrl: this.queueConfig.queueUrl,
        ReceiptHandle: message.ReceiptHandle
      };
      await this.sqs.deleteMessage(deleteParams);
    } catch (e) {
      this.logger.debug('error deleting message', message.MessageId);
    }
  }

  async updateVisibilityTimeout(message, timeout = 20) {
    try {
      var visibilityParams = {
        QueueUrl: this.queueConfig.queueUrl,
        ReceiptHandle: message.ReceiptHandle,
        VisibilityTimeout: timeout
      }
      await this.sqs.changeMessageVisibility(visibilityParams);
    } catch (e) {
      this.logger.error("ignoring error while updating visibility timeout", message.MessageId, e.message);
    }
  }

  initLogger(message, job) {
    let site = job.getSite();
    let str = this.pid + ' ' + this.workerType + '/' + (site ? site.name.replace(/\s+/g, '') : 'unknown');
    if (job) {
      str += '/' + job.id;
    }
    str += '/' + message.MessageId;

    const logger = BaseWorker.getLogger();
    let _logger = logger.getNewLogger(str);
    context.set('logger', _logger);
    return _logger;
  }

  resetLogger() {
    try {
      context.set('logger', undefined);
    } catch (e) {
      BaseWorker.getLogger().error("ignoring error while resetting logger context", e);
    }
  }

  async returnToQueue(job, message, timeout = 0) {
    job.retries = job.retries - 1;

    await job.save();

    if (timeout && timeout > 0) {
      await this.updateVisibilityTimeout(message, timeout);
    }
  }

  async processUnexpectedException(result, job, message, logger) {
    this.loggingService.logException(`Exception while processing ${job.getJobType()} `, result.exception, logger);

    if (result.html) {
      logger.debug(result.html);
    }

    if (result.exception.message && result.exception.message.includes('net::ERR_FAILED')) {
      job.last_error = 'net::ERR_FAILED';
    } else if (result.exception.message) {
      job.last_error = result.exception.message.substr(0, 250);
    } else {
      job.last_error = 'unknown error'
    }

    if (result.timeTaken && (job.time_taken || job.time_taken === 0)) {
      job.time_taken += result.timeTaken;
    }

    await job.save();
    throw result.exception;
  }

  async validateJob(job, message) {
    return { invalid: false };
  }

  async validateSite(job, message) {
    return { invalid: false, site: job.getSite() };
  }

  get validations() {
    return [
      this.validateJob,
      this.validateSite
    ];
  }
}

module.exports = BaseWorker;
