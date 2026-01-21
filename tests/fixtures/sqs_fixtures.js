function mockSqsClient(queueConfig) {
  return {
    name: 'MockSqSClient',
    sendMessage: async () => { return { MessageId: 'message-id' } },
    changeMessageVisibility: async () => jest.fn(),
  }
}

function getSendMessageParams(sut, job, options) {
  return {
    DelaySeconds: options.delay ?? 0,
    MessageBody: job.id.toString(),
    QueueUrl: options.queue === 'callback' ? sut.queueConfig.returnQueueUrl : sut.queueConfig.queueUrl,
  };
}

function getUpdateVisibilityTimeoutParams(sut, message, timeout) {
  return {
    QueueUrl: sut.queueConfig.queueUrl,
    ReceiptHandle: message.ReceiptHandle,
    VisibilityTimeout: timeout
  }
}

module.exports = { mockSqsClient, getSendMessageParams, getUpdateVisibilityTimeoutParams };
