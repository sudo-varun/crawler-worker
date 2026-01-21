class DbError extends Error {
  constructor(table, message, error) {
    super(message, error);

    this.table = table;
  }
}

module.exports = DbError;