class DelayedExecutionError extends Error {
  constructor(message) {
    super(message);
  }
}

module.exports = {DelayedExecutionError};