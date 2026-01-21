class RateControlError extends Error {
  constructor(service) {
    super(`No more tokens left for ${service.rateId}`);
  }
}

module.exports = RateControlError;