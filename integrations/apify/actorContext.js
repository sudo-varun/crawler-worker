const { StatusCodes } = require("http-status-codes");

class ActorContext {
  static createFromResponse(actorId, response) {
    const context = new ActorContext();

    if (response.status != StatusCodes.CREATED) {
      context.status = response.status;
      context.error = { message: response.statusText };

      return context;
    }

    const data = response.data.data;

    context.status = data.status;
    context.runId = data.id;
    context.actorId = actorId;
    context.datasetId = data.defaultDatasetId;
    context.defaultKeyValueStoreId = data.defaultKeyValueStoreId;
    context.started = new Date();

    return context;
  }

  static createFromError(error) {
    const context = new ActorContext();
    context.error = error;

    return context;
  }

  updateFromResponse(response) {
    if (response.status != StatusCodes.OK) {
      this.status = response.status;
      this.error = { message: response.statusText };

      return this;
    }

    this.status = response.data.data.status;

    return this;
  }

  updateFromError(error) {
    this.error = error;

    return this;
  }
}

module.exports = ActorContext;