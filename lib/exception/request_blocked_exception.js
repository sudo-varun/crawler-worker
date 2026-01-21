class RequestBlockedException extends Error {
  constructor(msg) {
    super(msg);
  }
}

module.exports = RequestBlockedException;
