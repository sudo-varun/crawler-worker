const { WorkerTypes } = require("../enums/worker_types");
const BaseWorker = require("./base_worker");

class RubyOptoutVerificationWorker extends BaseWorker {
  constructor() {
    super({ main: 'optout_verification_queue' }, WorkerTypes,Verify);
  }
}

module.exports = RubyOptoutVerificationWorker;
