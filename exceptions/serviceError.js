const Reasons = Object.freeze({
  Postpone: "Postpone",
});

class ServiceError extends Error {
  #reason = null;

  constructor(reason) {
    super(`Service error for a reason [${reason}]`);
    this.#reason = reason;
  }

  get reason() {
    return this.#reason;
  }
}

module.exports = { Reasons, ServiceError };