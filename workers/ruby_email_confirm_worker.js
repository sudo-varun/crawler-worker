const { WorkerTypes } = require("../enums/worker_types");
const BaseWorker = require("./base_worker");

class RubyEmailConfirmWorker extends BaseWorker {
  constructor() {
    super({ main: 'email_confirm_queue' }, WorkerTypes.EmailConfirm);
  }
}

module.exports = RubyEmailConfirmWorker;
